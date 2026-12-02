import type { APIRoute } from "astro";
import { Resend } from "resend";
import { renderTicketEmail, type Tema } from "../../lib/ticket-email";

export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TEMAS: Tema[] = ["morado", "rosado", "verde"];
// Sin caracteres ambiguos (0/O, 1/I/L) para dictarlo en la puerta.
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

// process.env en Vercel; import.meta.env cubre el .env en desarrollo local.
const nodeEnv = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const env = (key: string): string | undefined => nodeEnv[key] || (import.meta.env[key] as string | undefined) || undefined;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

function generarCodigo() {
  let s = "";
  const buf = new Uint8Array(1);
  while (s.length < 4) {
    crypto.getRandomValues(buf);
    // Rechazo para evitar sesgo de módulo (248 = 8 × 31).
    if (buf[0] < 248) s += ALFABETO[buf[0] % ALFABETO.length];
  }
  return `M420-${s}`;
}

export const POST: APIRoute = async ({ request }) => {
  let data: Record<string, unknown>;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: "Solicitud inválida." }, 400);
  }

  // Honeypot: los bots rellenan el campo oculto. Respondemos "ok" sin hacer nada.
  if (typeof data.empresa === "string" && data.empresa.trim() !== "") {
    return json({ ok: true, code: generarCodigo(), simulated: true });
  }

  const nombre = typeof data.nombre === "string" ? data.nombre.trim().replace(/\s+/g, " ") : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const tema: Tema = TEMAS.includes(data.tema as Tema) ? (data.tema as Tema) : "morado";

  const errors: Record<string, string> = {};
  if (nombre.length < 2) errors.nombre = "Escribe tu nombre.";
  else if (nombre.length > 80) errors.nombre = "Máximo 80 caracteres.";
  if (!EMAIL_RE.test(email) || email.length > 254) errors.email = "Revisa tu email.";
  if (Object.keys(errors).length) return json({ ok: false, errors }, 422);

  const code = generarCodigo();
  const apiKey = env("RESEND_API_KEY");

  if (!apiKey) {
    // Fallback local: sin API key simulamos un envío exitoso.
    console.info(`[registro] (simulado) ${code} → ${nombre} <${email}>`);
    return json({ ok: true, code, simulated: true });
  }

  const resend = new Resend(apiKey);
  const from = env("RESEND_FROM") ?? "Market 420 <entradas@market420.cl>";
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
    return json({ ok: false, error: "No pudimos enviar tu entrada. Intenta de nuevo en un momento." }, 502);
  }

  // Captura del email como contacto (opcional, no bloquea la entrada).
  const segmentId = env("RESEND_SEGMENT_ID");
  if (segmentId) {
    const res = await resend.contacts
      .create({ email, firstName: nombre, segments: [{ id: segmentId }] })
      .catch((e: unknown) => ({ error: e }));
    if (res.error) console.warn("[registro] No se pudo guardar el contacto:", res.error);
  }

  return json({ ok: true, code, simulated: false });
};

export const ALL: APIRoute = () => json({ ok: false, error: "Método no permitido." }, 405);
