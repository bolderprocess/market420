import type { APIRoute } from "astro";

export const prerender = false;

const env = (key: string): string | undefined =>
  process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

function extractCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      const q = u.searchParams.get("code") ?? u.searchParams.get("CODE");
      if (q) return q.trim().toUpperCase();
    }
  } catch {}
  const match = trimmed.toUpperCase().match(/M420-[A-Z0-9]{4,8}/);
  return match ? match[0] : trimmed.toUpperCase();
}

async function getStats(supabaseUrl: string, supabaseKey: string) {
  const res = await fetch(`${supabaseUrl}/rest/v1/tickets?select=status`, {
    headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
  });
  if (!res.ok) return null;
  const rows = await res.json();
  if (!Array.isArray(rows)) return null;
  const total = rows.length;
  const used = rows.filter((r) => r.status === "used").length;
  return { total, used, pending: total - used };
}

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => ({}));
  const pin = String(body.pin ?? "").trim();
  const cleanCode = extractCode(String(body.code ?? ""));
  const action = String(body.action ?? "checkin");

  const staffPin = env("STAFF_PIN");
  const supabaseUrl = env("SUPABASE_URL");
  const supabaseKey = env("SUPABASE_SECRET_KEY");

  if (!staffPin || pin !== staffPin) {
    return json({ ok: false, error: "PIN de staff incorrecto." }, 401);
  }

  if (!supabaseUrl || !supabaseKey) {
    return json({ ok: false, error: "Falta configurar Supabase." }, 500);
  }

  if (action === "auth" || action === "stats") {
    const stats = await getStats(supabaseUrl, supabaseKey);
    return json({ ok: true, stats });
  }

  if (!cleanCode) {
    return json({ ok: false, error: "Ingresa o escanea un código." }, 400);
  }

  const res = await fetch(
    `${supabaseUrl}/rest/v1/tickets?code=eq.${encodeURIComponent(cleanCode)}&select=*&limit=1`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    }
  );

  if (!res.ok) {
    return json({ ok: false, error: "Error consultando la base de datos." }, 500);
  }

  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    const stats = await getStats(supabaseUrl, supabaseKey);
    return json({ ok: false, state: "invalid", error: `Código ${cleanCode} no existe.`, stats }, 404);
  }

  const ticket = rows[0];
  if (ticket.status === "used") {
    const stats = await getStats(supabaseUrl, supabaseKey);
    return json({
      ok: false,
      state: "used",
      ticket,
      stats,
      error: `YA FUE USADA (${ticket.email})`,
    });
  }

  const now = new Date().toISOString();
  const patchRes = await fetch(
    `${supabaseUrl}/rest/v1/tickets?id=eq.${encodeURIComponent(ticket.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        status: "used",
        checked_in_at: now,
      }),
    }
  );

  if (!patchRes.ok) {
    return json({ ok: false, error: "No se pudo marcar como usada." }, 500);
  }

  const updated = await patchRes.json();
  const stats = await getStats(supabaseUrl, supabaseKey);
  return json({
    ok: true,
    state: "valid",
    ticket: updated[0] ?? { ...ticket, status: "used", checked_in_at: now },
    stats,
  });
};
