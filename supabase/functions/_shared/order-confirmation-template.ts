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
const brandGreenDark = "#24281c";
const brandGold = "#b08a3e";
const textDark = "#23271e";
const textMuted = "#6b6a62";
const borderSoft = "#e4dfd4";

function escape(value: string | number) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOrderConfirmation(order: ConfirmationDetails) {
  const heading = "Tu pedido ha sido recibido";
  const subject = `Recibo y confirmación del pedido #${order.number} · Beirut`;
  const greeting = `Hola, ${order.name}.`;
  const intro =
    "Recibimos tu pedido y confirmamos tu pago. Gracias por comprar en Beirut; a continuación encontrarás el recibo con el detalle de tu compra.";
  const delivery = order.delivery === "domicilio" ? "Domicilio" : "Recogida en tienda";
  const placeLabel = order.delivery === "domicilio" ? "Dirección de entrega" : "Lugar de recogida";
  const place =
    order.delivery === "domicilio"
      ? [order.address, order.city].filter(Boolean).join(", ")
      : "Cra. 43 #84-26, Barranquilla, Atlántico";
  const details: [string, string][] = [
    ["Cliente", order.name],
    ["Fecha", date.format(new Date(order.date))],
    ["Estado del pago", "Pagado"],
    ["Entrega", delivery],
    [placeLabel, place],
    ["Teléfono", order.phone],
    ["Correo", order.email],
    ...(order.notes ? [["Notas del pedido", order.notes] as [string, string]] : []),
  ];
  const rows = order.items
    .map(
      (item) => `
    <tr>
      <td style="padding:14px 12px 14px 0;border-bottom:1px solid ${borderSoft};font-size:14px;line-height:1.5;color:${textDark}">
        <strong style="font-weight:bold">${escape(item.name)}</strong><br>
        <span style="font-size:12px;color:${textMuted}">${escape(cop.format(item.unitPrice))} por unidad</span>
      </td>
      <td align="center" style="padding:14px 6px;border-bottom:1px solid ${borderSoft};font-size:14px;color:${textDark}">${item.quantity}</td>
      <td align="right" style="padding:14px 0 14px 8px;border-bottom:1px solid ${borderSoft};font-size:14px;color:${textDark};white-space:nowrap">${escape(cop.format(item.total))}</td>
    </tr>`,
    )
    .join("");
  const detailsHtml = details
    .map(
      ([label, value]) => `
    <tr>
      <td style="width:38%;padding:9px 12px 9px 0;vertical-align:top;color:${textMuted};font-size:13px;border-bottom:1px solid ${borderSoft}">${escape(label)}</td>
      <td style="padding:9px 0;color:${textDark};font-size:13px;overflow-wrap:anywhere;white-space:pre-wrap;border-bottom:1px solid ${borderSoft}">${escape(value)}</td>
    </tr>`,
    )
    .join("");
  const text = [
    heading,
    `Pedido #${order.number}`,
    greeting,
    intro,
    "",
    ...order.items.map(
      (item) =>
        `${item.quantity} × ${item.name} · ${cop.format(item.unitPrice)} por unidad · ${cop.format(item.total)}`,
    ),
    `Total pagado ${cop.format(order.total)} COP`,
    "",
    ...details.map(([label, value]) => `${label} — ${value}`),
    "",
    noReplyNotice,
    `Para consultas, menciona tu número de pedido. ${storefront}/contacto`,
  ].join("\n");
  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#e9e6df;color:${textDark};font-family:Arial,Helvetica,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(intro)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#e9e6df"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px;border:1px solid #d6d1c5">
    <tr><td align="center" bgcolor="${brandGreen}" style="padding:26px 24px 22px">
      <img src="${logoUrl}" width="44" height="44" alt="Beirut" style="display:block;border:0;background-color:#ffffff;padding:6px;border-radius:2px">
      <p style="margin:14px 0 0;color:#f5eedf;font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.2;letter-spacing:5px;font-weight:normal">BEIRUT</p>
      <p style="margin:5px 0 0;color:#c8a45c;font-size:10px;line-height:1.4;letter-spacing:2.5px">DELIKATESSEN BEYROUTH</p>
    </td></tr>
    <tr><td style="padding:32px 32px 8px">
      <p style="margin:0;color:${brandGold};font-size:11px;line-height:1.4;letter-spacing:2px;font-weight:bold">CONFIRMACIÓN DE PEDIDO</p>
      <h1 style="margin:8px 0 6px;color:${textDark};font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.25;font-weight:normal">${heading}</h1>
      <p style="margin:0;color:${brandGreen};font-size:13px;line-height:1.5;font-weight:bold">Pedido #${order.number}</p>
      <p style="margin:22px 0 6px;font-size:15px;line-height:1.6;color:${textDark}">${escape(greeting)}</p>
      <p style="margin:0;font-size:14px;line-height:1.65;color:${textMuted}">${escape(intro)}</p>
    </td></tr>
    <tr><td style="padding:26px 32px 0">
      <h2 style="margin:0 0 12px;color:${brandGreen};font-size:11px;line-height:1.4;letter-spacing:1.8px;text-transform:uppercase">Resumen del pedido</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <thead><tr>
          <th scope="col" align="left" style="padding:0 12px 9px 0;border-bottom:2px solid ${brandGreen};font-size:11px;line-height:1.4;letter-spacing:1px;text-transform:uppercase;color:${textMuted};font-weight:bold">Producto</th>
          <th scope="col" align="center" style="padding:0 6px 9px;border-bottom:2px solid ${brandGreen};font-size:11px;line-height:1.4;letter-spacing:1px;text-transform:uppercase;color:${textMuted};font-weight:bold">Cant.</th>
          <th scope="col" align="right" style="padding:0 0 9px 8px;border-bottom:2px solid ${brandGreen};font-size:11px;line-height:1.4;letter-spacing:1px;text-transform:uppercase;color:${textMuted};font-weight:bold">Importe</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
        <td style="padding:16px 8px 16px 0;border-bottom:2px solid ${brandGreen};font-size:13px;line-height:1.4;letter-spacing:1px;text-transform:uppercase;color:${textMuted};font-weight:bold">Total pagado</td>
        <td align="right" style="padding:16px 0;border-bottom:2px solid ${brandGreen};font-family:Georgia,'Times New Roman',serif;font-size:23px;line-height:1.2;font-weight:bold;color:${brandGreen};white-space:nowrap">${escape(cop.format(order.total))} <span style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1px">COP</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:26px 32px 30px">
      <h2 style="margin:0 0 12px;color:${brandGreen};font-size:11px;line-height:1.4;letter-spacing:1.8px;text-transform:uppercase">Entrega y facturación</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${detailsHtml}</table>
    </td></tr>
    <tr><td bgcolor="${brandGreenDark}" style="padding:20px 32px;color:#c9c5b8;font-size:11px;line-height:1.7">
      <p style="margin:0 0 4px">${noReplyNotice}</p>
      <p style="margin:0">Para consultas, indica tu número de pedido al <a href="${storefront}/contacto" style="color:#d9b56a;text-decoration:underline">contactar con Beirut</a>.</p>
      <p style="margin:10px 0 0;color:#8f8c80">Beirut · Delikatessen Beyrouth · Cra. 43 #84-26, Barranquilla</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  return { subject, text, html };
}
