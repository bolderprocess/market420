import type { APIRoute } from "astro";

export const prerender = false;

const env = (key: string): string | undefined =>
  process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => ({}));
  const pin = String(body.pin ?? "").trim();
  const rawCode = String(body.code ?? "").trim().toUpperCase();
  const action = String(body.action ?? "checkin");

  const staffPin = env("STAFF_PIN");
  const supabaseUrl = env("SUPABASE_URL");
  const supabaseKey = env("SUPABASE_SECRET_KEY");

  if (!staffPin || pin !== staffPin) {
    return json({ ok: false, error: "PIN de staff incorrecto." }, 401);
  }

  if (action === "auth") {
    return json({ ok: true });
  }

  if (!rawCode) {
    return json({ ok: false, error: "Ingresa o escanea un código." }, 400);
  }

  if (!supabaseUrl || !supabaseKey) {
    return json({ ok: false, error: "Falta configurar Supabase." }, 500);
  }

  const res = await fetch(
    `${supabaseUrl}/rest/v1/tickets?code=eq.${encodeURIComponent(rawCode)}&select=*&limit=1`,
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
    return json({ ok: false, state: "invalid", error: `Código ${rawCode} no existe.` }, 404);
  }

  const ticket = rows[0];
  if (ticket.status === "used") {
    return json({
      ok: false,
      state: "used",
      ticket,
      error: `YA FUE USADA (${ticket.checked_in_at ?? "previamente"}).`,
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
  return json({
    ok: true,
    state: "valid",
    ticket: updated[0] ?? { ...ticket, status: "used", checked_in_at: now },
  });
};
