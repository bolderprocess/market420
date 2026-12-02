export type Tema = "morado" | "rosado" | "verde";

const PALETAS: Record<Tema, { paper: string; block: string; text: string; onBlock: string }> = {
  morado: { paper: "#7e67ff", block: "#4c38a3", text: "#140a33", onBlock: "#f1eeff" },
  rosado: { paper: "#ffd8f9", block: "#ff83aa", text: "#8a1546", onBlock: "#4a0824" },
  verde: { paper: "#beff00", block: "#26b581", text: "#0b3d25", onBlock: "#052116" },
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderTicketEmail({ nombre, code, tema }: { nombre: string; code: string; tema: Tema }) {
  const p = PALETAS[tema];
  const n = esc(nombre);
  const site = "https://www.market420.cl";

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tu entrada · Market 420</title></head>
<body style="margin:0;padding:0;background:${p.paper};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${p.paper};padding:32px 12px;font-family:Arial,Helvetica,sans-serif;">
<tr><td align="center">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">
    <tr><td style="background:${p.block};color:${p.onBlock};padding:18px 24px;font-weight:700;letter-spacing:2px;font-size:13px;text-transform:uppercase;">
      Feria de Oficios y Emprendimientos · C4NN4 &amp; Friends
    </td></tr>
    <tr><td style="background:#ffffff;padding:32px 24px;border:3px solid ${p.text};border-top:0;">
      <p style="margin:0 0 6px;color:${p.text};font-size:14px;letter-spacing:2px;text-transform:uppercase;">Entrada liberada</p>
      <h1 style="margin:0 0 18px;color:${p.text};font-size:40px;line-height:1;font-weight:900;">MARKET 420</h1>
      <p style="margin:0 0 22px;color:${p.text};font-size:16px;line-height:1.5;">Hola <strong>${n}</strong>, tu inscripción quedó validada. Muestra este código en la entrada:</p>
      <div style="background:${p.paper};border:3px dashed ${p.text};padding:18px;text-align:center;margin:0 0 24px;">
        <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:6px;color:${p.text};">${code}</span>
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="color:${p.text};font-size:15px;line-height:1.6;">
        <tr><td style="padding:4px 0;"><strong>Cuándo:</strong> Domingo 06 de diciembre · 12:00 a 20:00 hrs.</td></tr>
        <tr><td style="padding:4px 0;"><strong>Dónde:</strong> Espacio Eleva</td></tr>
        <tr><td style="padding:4px 0;"><strong>Qué habrá:</strong> Productos, accesorios, arte, pizza y refrescos.</td></tr>
      </table>
    </td></tr>
    <tr><td style="background:${p.block};color:${p.onBlock};padding:14px 24px;font-size:12px;letter-spacing:1px;text-transform:uppercase;">
      Curan y organizan: Director Kush / Romi.Migrante / BLDRPRCSS · <a href="${site}" style="color:${p.onBlock};">market420.cl</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = `MARKET 420 · ENTRADA LIBERADA

Hola ${nombre}, tu inscripción quedó validada.
Código de acceso: ${code}

Domingo 06 de diciembre · 12:00 a 20:00 hrs.
Espacio Eleva
Productos, accesorios, arte, pizza y refrescos.

Curan y organizan: Director Kush / Romi.Migrante / BLDRPRCSS
${site}`;

  return { html, text };
}
