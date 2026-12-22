type ConfirmationDetails = {
  number: number;
  name: string;
  email: string;
  phone: string;
  date: string;
  delivery: string;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
  items: { name: string; quantity: number; unitPrice: number; total: number }[];
  total: number;
};

const storefront = "https://delikatessenbeirut.com";
const logoUrl = `${storefront}/beirut-cedro-dorado.png`;
const noReplyNotice = "Este correo es automático. Por favor, no respondas a este mensaje.";
const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});
const date = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "America/Bogota" });

const brandGreen = "#3d452d";
const textDark = "#1f231b";
const textMuted = "#73766d";
const hairline = "#e7e7e3";

function escape(value: string | number) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOrderConfirmation(order: ConfirmationDetails) {
  const heading = "Tu pedido ha sido confirmado";
  const subject = `Tu pedido #${order.number} está confirmado · Beirut`;
  const greeting = `Hola, ${order.name}.`;
  const intro =
    "Gracias por tu compra. Recibimos tu pago y ya estamos preparando tu pedido.";
  const delivery = order.delivery === "domicilio" ? "Domicilio" : "Recogida en tienda";
  const placeLabel = order.delivery === "domicilio" ? "Dirección" : "Lugar de recogida";
  const place =
    order.delivery === "domicilio"
      ? [order.address, order.city].filter(Boolean).join(", ")
      : "Cra. 43 #84-26, Barranquilla, Atlántico";
  const details: [string, string][] = [
    ["Fecha", date.format(new Date(order.date))],
    ["Entrega", delivery],
    [placeLabel, place],
    ["Cliente", order.name],
    ["Teléfono", order.phone],
    ...(order.notes ? [["Notas", order.notes] as [string, string]] : []),
  ];
  const rows = order.items
    .map(
      (item) => `
    <tr>
      <td style="padding:12px 12px 12px 0;border-bottom:1px solid ${hairline};font-size:14px;line-height:1.45;color:${textDark}">
        <strong style="font-weight:600">${escape(item.name)}</strong><br>
        <span style="font-size:12px;color:${textMuted}">${item.quantity} × ${escape(cop.format(item.unitPrice))}</span>
      </td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid ${hairline};font-size:14px;line-height:1.45;color:${textDark};white-space:nowrap">${escape(cop.format(item.total))}</td>
    </tr>`,
    )
    .join("");
  const detailsHtml = details
    .map(
      ([label, value]) => `
    <tr>
      <td style="width:34%;padding:7px 12px 7px 0;vertical-align:top;color:${textMuted};font-size:13px;line-height:1.5">${escape(label)}</td>
      <td style="padding:7px 0;color:${textDark};font-size:13px;line-height:1.5;overflow-wrap:anywhere;white-space:pre-wrap">${escape(value)}</td>
    </tr>`,
    )
    .join("");
  const text = [
    heading,
    `Pedido #${order.number}`,
    "",
    greeting,
    intro,
    "",
    "Resumen del pedido",
    ...order.items.map(
      (item) =>
        `${item.quantity} × ${item.name} · ${cop.format(item.unitPrice)} c/u · ${cop.format(item.total)}`,
    ),
    `Total pagado: ${cop.format(order.total)} COP`,
    "",
    ...details.map(([label, value]) => `${label}: ${value}`),
    "",
    noReplyNotice,
    `¿Tienes preguntas? Escríbenos en ${storefront}/contacto`,
    "Beirut · Delikatessen Beyrouth · Cra. 43 #84-26, Barranquilla",
  ].join("\n");
  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#f3f3f0;color:${textDark};font-family:Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%">
<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(intro)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f3f3f0"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:580px;border:1px solid #e3e3de">
    <tr><td style="padding:26px 32px 20px;border-bottom:1px solid ${hairline}">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
        <td align="left" valign="middle">
          <img src="${logoUrl}" width="32" height="32" alt="Beirut" style="display:inline-block;vertical-align:middle;border:0;margin-right:10px">
          <span style="display:inline-block;vertical-align:middle;color:${brandGreen};font-size:17px;line-height:1.2;font-weight:700;letter-spacing:2.5px">BEIRUT</span>
        </td>
        <td align="right" valign="middle" style="color:${textMuted};font-size:12px;line-height:1.4;white-space:nowrap">Pedido #${order.number}</td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:32px 32px 0">
      <h1 style="margin:0 0 10px;color:${textDark};font-size:25px;line-height:1.25;font-weight:600;letter-spacing:-0.2px">${heading}</h1>
      <p style="margin:22px 0 5px;font-size:14px;line-height:1.6;color:${textDark}">${escape(greeting)}</p>
      <p style="margin:0;font-size:14px;line-height:1.65;color:${textMuted}">${escape(intro)}</p>
    </td></tr>
    <tr><td style="padding:30px 32px 0">
      <h2 style="margin:0 0 8px;color:${textDark};font-size:15px;line-height:1.4;font-weight:600">Resumen del pedido</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows}
        <tr>
          <td style="padding:15px 12px 0 0;font-size:14px;line-height:1.4;font-weight:600;color:${textDark}">Total pagado</td>
          <td align="right" style="padding:15px 0 0;font-size:17px;line-height:1.4;font-weight:700;color:${brandGreen};white-space:nowrap">${escape(cop.format(order.total))} <span style="font-size:11px;font-weight:600;letter-spacing:0.5px">COP</span></td>
        </tr>
      </table>
    </td></tr>
    <tr><td style="padding:28px 32px 0">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid ${hairline}"><tr><td style="padding-top:18px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${detailsHtml}</table>
      </td></tr></table>
    </td></tr>
    <tr><td style="padding:26px 32px 28px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid ${hairline}"><tr><td style="padding-top:18px;color:#8a8d84;font-size:11.5px;line-height:1.7">
        <p style="margin:0 0 3px">${noReplyNotice}</p>
        <p style="margin:0 0 3px">¿Tienes preguntas? Escríbenos en <a href="${storefront}/contacto" style="color:${brandGreen};text-decoration:underline">delikatessenbeirut.com/contacto</a>.</p>
        <p style="margin:0">Beirut · Delikatessen Beyrouth · Cra. 43 #84-26, Barranquilla</p>
      </td></tr></table>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  return { subject, text, html };
}
