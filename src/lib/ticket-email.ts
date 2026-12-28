export type Tema = "green" | "paper" | string;

/**
 * Correo de confirmación al dejar el email en la portada.
 * Mantiene la firma de siempre (la usa /api/registro), pero ya no es una entrada:
 * confirma que la persona quedó en la lista para la próxima edición.
 */
export function renderTicketEmail({
  nombre,
}: {
  nombre: string;
  code: string;
  tema?: Tema;
}) {
  const site = "https://www.market420.cl";
  const logo = `${site}/gif-web/logo-market-chico-negro.png`;
  const saludo = nombre ? `Hola ${nombre},` : "Hola,";

  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:32px 16px;background:#ffffff;color:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;">
    <tr>
      <td style="padding:0 0 28px;">
        <img src="${logo}" alt="Market420" width="72" height="72" style="display:block;border:0;width:72px;height:72px;" />
      </td>
    </tr>
    <tr>
      <td style="font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.3px;padding:0 0 16px;">
        Estás en la lista.
      </td>
    </tr>
    <tr>
      <td style="font-size:15px;line-height:1.6;color:#3d3d3d;padding:0 0 14px;">
        ${saludo} gracias por dejarnos tu correo. Cuando anunciemos la próxima edición de Market420, la invitación te llegará directo aquí.
      </td>
    </tr>
    <tr>
      <td style="font-size:15px;line-height:1.6;color:#3d3d3d;padding:0 0 28px;">
        Instagram no es un lugar muy seguro para nosotros; el correo es lo único que nadie nos puede quitar. Para que no se pierda, agréganos a tus contactos.
      </td>
    </tr>
    <tr>
      <td style="border-top:1px solid #e6e6e6;padding:18px 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b6b6b;">
        Market420 · Santiago · <a href="${site}" style="color:#6b6b6b;">market420.cl</a>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Estás en la lista.

${saludo} gracias por dejarnos tu correo. Cuando anunciemos la próxima edición de Market420, la invitación te llegará directo aquí.

Instagram no es un lugar muy seguro para nosotros; el correo es lo único que nadie nos puede quitar. Para que no se pierda, agréganos a tus contactos.

Market420 · Santiago
${site}`;

  return { html, text };
}
