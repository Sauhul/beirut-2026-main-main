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
  transaction: string;
  sandbox: boolean;
};

const storefront = "https://delikatessenbeirut.com";
const noReplyNotice = "Este correo es automático. Por favor, no respondas a este mensaje.";
const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});
const date = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "America/Bogota" });

function escape(value: string | number) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOrderConfirmation(order: ConfirmationDetails) {
  const heading = order.sandbox
    ? "Confirmación de pedido de prueba"
    : "Tu pedido ha sido recibido correctamente";
  const subject = `${order.sandbox ? "[Prueba] " : ""}Recibo y confirmación del pedido #${order.number} · Beirut`;
  const greeting = `Hola, ${order.name}.`;
  const intro = order.sandbox
    ? "Wompi aprobó esta simulación. No hubo cobro real y el pedido no se despachará."
    : "Recibimos tu pedido y Wompi confirmó el pago. A continuación encontrarás tu recibo de compra con el detalle de tu pedido.";
  const delivery = order.delivery === "domicilio" ? "Domicilio" : "Recogida en tienda";
  const place =
    order.delivery === "domicilio"
      ? [order.address, order.city].filter(Boolean).join(", ")
      : "Cra. 43 #84-26, Barranquilla, Atlántico";
  const details = [
    ["Cliente", order.name],
    ["Fecha", date.format(new Date(order.date))],
    ["Estado del pago", order.sandbox ? "Prueba aprobada" : "Pagado"],
    ["Entrega", delivery],
    ["Dirección", place],
    ["Teléfono de contacto", order.phone],
    ["Correo del pedido", order.email],
    ["Referencia de Wompi", order.transaction],
    ...(order.notes ? [["Notas del pedido", order.notes]] : []),
  ];
  const rows = order.items
    .map(
      (item) => `
    <tr>
      <td style="padding:14px 10px 14px 0;border-bottom:1px solid #e5e7eb;font-size:14px;line-height:1.5;color:#202724">
        <strong>${escape(item.name)}</strong><br>
        <span style="font-size:12px;color:#515c56">${escape(cop.format(item.unitPrice))} por unidad</span>
      </td>
      <td align="center" style="padding:14px 4px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#202724">${item.quantity}</td>
      <td align="right" style="padding:14px 0 14px 8px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#202724;white-space:nowrap">${escape(cop.format(item.total))}</td>
    </tr>`,
    )
    .join("");
  const detailsHtml = details
    .map(
      ([label, value]) => `
    <tr>
      <td style="width:36%;padding:8px 12px 8px 0;vertical-align:top;color:#515c56;border-bottom:1px solid #e5e7eb">${escape(label)}</td>
      <td style="padding:8px 0;color:#202724;overflow-wrap:anywhere;white-space:pre-wrap;border-bottom:1px solid #e5e7eb">${escape(value)}</td>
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
    `${order.sandbox ? "Total de prueba" : "Total pagado"} ${cop.format(order.total)} COP`,
    "",
    ...details.map(([label, value]) => `${label} — ${value}`),
    "",
    noReplyNotice,
    `Para consultas, menciona tu número de pedido. ${storefront}/contacto`,
  ].join("\n");
  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;background-color:#f4f5f4;color:#202724;font-family:Arial,Helvetica,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(intro)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f4f5f4"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:620px;border:1px solid #e5e7eb">
    <tr><td style="padding:24px 24px 20px;border-top:3px solid #164638;border-bottom:1px solid #e5e7eb">
      <p style="margin:0;color:#164638;font-size:21px;line-height:1.3;font-weight:bold">Beirut</p>
      <p style="margin:3px 0 0;color:#515c56;font-size:12px;line-height:1.4">Delikatessen Beyrouth</p>
    </td></tr>
    <tr><td style="padding:26px 24px 6px">
      <h1 style="margin:0 0 8px;font-size:26px;line-height:1.2;color:#202724">${heading}</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#164638;font-weight:bold">Pedido #${order.number}</p>
      <p style="margin:0 0 6px;font-size:14px;line-height:1.6">${escape(greeting)}</p>
      <p style="margin:0;color:#515c56;font-size:14px;line-height:1.6">${escape(intro)}</p>
    </td></tr>
    <tr><td style="padding:22px 24px 0">
      <h2 style="margin:0 0 10px;font-size:16px;line-height:1.4">Recibo de compra</h2>
      <table width="100%" cellspacing="0" cellpadding="0">
        <thead><tr bgcolor="#f4f5f4">
          <th scope="col" align="left" style="padding:10px 6px;font-size:12px">Producto</th>
          <th scope="col" align="center" style="padding:10px 4px;font-size:12px">Cant.</th>
          <th scope="col" align="right" style="padding:10px 6px;font-size:12px">Importe</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
        <td style="padding:14px 8px 14px 0;font-size:14px;font-weight:bold">${order.sandbox ? "Total de prueba" : "Total pagado"}</td>
        <td align="right" style="padding:14px 0;font-size:18px;font-weight:bold;color:#164638;white-space:nowrap">${escape(cop.format(order.total))} <span style="font-size:12px">COP</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:14px 24px 24px">
      <h2 style="margin:0 0 6px;font-size:16px;line-height:1.4">Datos de facturación y entrega</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;line-height:1.5">${detailsHtml}</table>
    </td></tr>
    <tr><td bgcolor="#f4f5f4" style="padding:16px 24px;border-top:1px solid #e5e7eb;color:#515c56;font-size:12px;line-height:1.65">
      <p style="margin:0 0 4px">${noReplyNotice}</p>
      <p style="margin:0">Para consultas, indica el número de pedido al <a href="${storefront}/contacto" style="color:#164638;text-decoration:underline">contactar a Beirut</a>.</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  return { subject, text, html };
}
