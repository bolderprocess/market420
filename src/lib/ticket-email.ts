export type Tema = "green" | "paper" | string;

export function renderTicketEmail({
  nombre,
  code,
  tema = "green",
}: {
  nombre: string;
  code: string;
  tema?: Tema;
}) {
  const site = "https://www.market420.cl";
  const venue = "Club Eleva — Madrid 1141, Santiago";
  const qrPayload = `${site}/staff?code=${encodeURIComponent(code)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(qrPayload)}`;

  // Edición Navidad: lana carbón con hilo rosa y verde (afiche).
  const p = {
    bg: "#1c1b1a",
    card: "#262524",
    border: "#3d3a37",
    text: "#f5efe4",
    muted: "#cdc5b7",
    accent: "#ff7b8c",
    block: "#16672d",
    onBlock: "#f5efe4",
  };

  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:${p.bg};color:${p.text};font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:${p.card};border:2px solid ${p.border};border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:${p.block};color:${p.accent};padding:18px 24px;font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;border-bottom:1px solid ${p.border};">
        MARKET 420 · EDICIÓN NAVIDAD · ENTRADA LIBERADA
      </td>
    </tr>
    <tr>
      <td style="padding:26px 24px;">
        <p style="margin:0 0 12px;font-size:16px;color:${p.text};">Hola <strong>${nombre || "amigx"}</strong>, tu inscripción quedó confirmada.</p>
        <p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:${p.muted};">
          Presenta este código QR o el código alfanumérico en la puerta. <strong>Saca un pantallazo ahora</strong> por si hay mala señal de internet al llegar.
        </p>

        <div style="background:#ffffff;padding:14px;border-radius:10px;text-align:center;margin:0 auto 18px;max-width:220px;">
          <img src="${qrUrl}" alt="QR Entrada ${code}" width="192" height="192" style="display:block;margin:0 auto;border:0;" />
        </div>

        <div style="background:${p.block};border:1px dashed ${p.accent};border-radius:8px;padding:14px;text-align:center;margin-bottom:22px;">
          <div style="font-size:11px;letter-spacing:2px;color:${p.muted};text-transform:uppercase;margin-bottom:4px;">Código de acceso</div>
          <div style="font-size:26px;font-weight:800;letter-spacing:4px;color:${p.accent};">${code}</div>
        </div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;line-height:1.6;color:${p.text};border-top:1px solid ${p.border};padding-top:16px;">
          <tr><td style="padding:4px 0;"><strong>Fecha:</strong> Domingo 20 de diciembre de 2026</td></tr>
          <tr><td style="padding:4px 0;"><strong>Horario:</strong> 12:00 a 20:00 hrs.</td></tr>
          <tr><td style="padding:4px 0;"><strong>Lugar:</strong> ${venue}</td></tr>
          <tr><td style="padding:4px 0;color:${p.muted};">Pizza, refrescos, productos y accesorios. Charlas, música y amigos.</td></tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background:${p.block};color:${p.onBlock};padding:14px 24px;font-size:12px;letter-spacing:1px;text-transform:uppercase;">
        Invitan: Romi.Dime / Dir.Kush / Bolder · <a href="${site}" style="color:${p.accent};">market420.cl</a>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `MARKET 420 · EDICIÓN NAVIDAD · ENTRADA LIBERADA

Hola ${nombre || "amigx"}, tu inscripción quedó validada.
Código de acceso: ${code}
QR: ${qrUrl}

IMPORTANTE: Saca un pantallazo a este correo por si hay mala señal en la puerta.

Domingo 20 de diciembre de 2026 · 12:00 a 20:00 hrs.
${venue}
Pizza, refrescos, productos y accesorios. Charlas, música y amigos.

Invitan: Romi.Dime / Dir.Kush / Bolder
${site}`;

  return { html, text };
}
