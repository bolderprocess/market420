import type { APIRoute } from "astro";
import { Resend } from "resend";
import { renderTicketEmail, type Tema } from "../../lib/ticket-email";

export const prerender = false;

const env = (key: string): string | undefined =>
  process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "M420-";
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const nombre = String(body.nombre ?? body.name ?? "").trim();
    const tema = (body.tema ?? "green") as Tema;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, error: "Ingresa un correo válido." }, 400);
    }

    const supabaseUrl = env("SUPABASE_URL");
    const supabaseKey = env("SUPABASE_SECRET_KEY");
    const apiKey = env("RESEND_API_KEY");
    const notifyEmail = env("EVENT_NOTIFY_EMAIL") ?? "holamarket420@gmail.com";
    const from = env("RESEND_FROM") ?? "Market 420 <entradas@market420.cl>";

    if (!supabaseUrl || !supabaseKey) {
      return json({ ok: false, error: "Falta configurar Supabase en el servidor." }, 500);
    }

    // Reutiliza ticket existente si ese correo ya se inscribió
    const checkRes = await fetch(
      `${supabaseUrl}/rest/v1/tickets?email=eq.${encodeURIComponent(email)}&select=code,status&limit=1`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      }
    );

    let code = "";
    let isExisting = false;

    if (checkRes.ok) {
      const existing = await checkRes.json();
      if (Array.isArray(existing) && existing.length > 0 && existing[0].code) {
        code = existing[0].code;
        isExisting = true;
      }
    }

    if (!code) {
      code = generateCode();
      const insertRes = await fetch(`${supabaseUrl}/rest/v1/tickets`, {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          email,
          code,
          status: "unused",
        }),
      });

      if (!insertRes.ok) {
        const errTxt = await insertRes.text();
        console.error("[registro] Supabase insert error:", errTxt);
        return json({ ok: false, error: "No pudimos guardar tu inscripción." }, 500);
      }
    }

    if (!apiKey) {
      return json({ ok: false, error: "Falta RESEND_API_KEY en el servidor." }, 500);
    }

    const resend = new Resend(apiKey);
    const { html, text } = renderTicketEmail({ nombre, code, tema });

    const { error } = await resend.emails.send({
      from,
      to: email,
      subject: `Tu entrada liberada · ${code} · Market 420`,
      html,
      text,
      tags: [{ name: "evento", value: "market420" }],
    });

    if (error) {
      console.error("[registro] Resend error:", error);
      return json({ ok: false, error: "No pudimos enviar tu entrada. Intenta de nuevo." }, 502);
    }

    // Aviso interno a holamarket420@gmail.com (solo registros nuevos)
    if (!isExisting && notifyEmail) {
      await resend.emails
        .send({
          from,
          to: notifyEmail,
          subject: `Nuevo registro Market 420 · ${code}`,
          text: `Nuevo asistente registrado:\nCorreo: ${email}\nNombre: ${nombre || "-"}\nCódigo: ${code}`,
        })
        .catch((e: unknown) => console.warn("[registro] Notify warning:", e));
    }

    return json({ ok: true, code, existing: isExisting });
  } catch (err) {
    console.error("[registro] Unexpected error:", err);
    return json({ ok: false, error: "Error inesperado al procesar tu entrada." }, 500);
  }
};

export const ALL: APIRoute = () => json({ ok: false, error: "Método no permitido." }, 405);
