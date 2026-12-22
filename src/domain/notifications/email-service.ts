import { SITE } from "@config/site";

export type StatusUpdateEmailInput = {
  orderNumber: number;
  customerEmail: string;
  customerName: string;
  newStatus: string;
};

const STATUS_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  preparando: "En Preparación",
  despachado: "Despachado / En Camino",
  cancelado: "Cancelado",
};

const STATUS_COLORS: Record<string, string> = {
  pendiente: "#f59e0b",
  preparando: "#3b82f6",
  despachado: "#8b5cf6",
  cancelado: "#ef4444",
};

function generateStatusUpdateEmailHtml(input: StatusUpdateEmailInput): string {
  const label = STATUS_LABELS[input.newStatus] || input.newStatus;
  const color = STATUS_COLORS[input.newStatus] || "#d4af37";

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Actualización de Pedido #${input.orderNumber} - Almacén Beirut</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0d0c0b; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #f5f0eb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0d0c0b; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #171614; border: 1px solid #d4af37; border-radius: 8px; overflow: hidden; max-width: 600px; width: 100%;">
          <tr>
            <td align="center" style="padding: 30px; background-color: #11100e; border-bottom: 2px solid #d4af37;">
              <h1 style="margin: 0; color: #d4af37; font-size: 28px; font-weight: 800; letter-spacing: 3px; text-transform: uppercase;">BEIRUT</h1>
              <p style="margin: 5px 0 0 0; color: #c4b5a5; font-size: 12px; letter-spacing: 2px; text-transform: uppercase;">Delikatessen Beyrouth</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px; text-align: center;">
              <h2 style="margin: 0 0 10px 0; color: #f5f0eb; font-size: 20px;">Hola ${input.customerName},</h2>
              <p style="margin: 0 0 20px 0; color: #a39688; font-size: 15px; line-height: 1.6;">
                El estado de tu pedido <strong style="color: #d4af37;">#${input.orderNumber}</strong> ha cambiado.
              </p>
              <table cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                <tr>
                  <td style="background-color: ${color}; color: #ffffff; font-size: 16px; font-weight: 800; padding: 14px 32px; border-radius: 6px; letter-spacing: 1px; text-transform: uppercase;">
                    ${label}
                  </td>
                </tr>
              </table>
              <p style="margin: 25px 0 0 0; color: #a39688; font-size: 14px; line-height: 1.6;">
                ${input.newStatus === "pendiente"
                  ? "Estamos verificando tu pedido. Te mantendremos informado."
                  : input.newStatus === "preparando"
                  ? "¡Buenas noticias! Tu pedido ya se está preparando con cuidado."
                  : input.newStatus === "despachado"
                  ? "Tu pedido sale de camino. ¡Pronto lo tendrás en tus manos!"
                  : "Lamentamos informarte que tu pedido ha sido cancelado. Si tienes dudas, contáctanos."}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px; background-color: #11100e; border-top: 1px solid #2a2826; text-align: center; color: #7a7065; font-size: 12px;">
              <p style="margin: 0 0 5px 0;">Almacén Beirut · Cra. 43 #84-26, Barranquilla</p>
              <p style="margin: 0 0 5px 0;">Si tienes dudas, escríbenos a ${SITE.email}</p>
              <p style="margin: 10px 0 0 0; color: #524b43; font-size: 11px;">Mensaje enviado desde beirutmarket.co</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/** Envía un correo usando nuestra API route (Vercel serverless). */
async function resendFetch(subject: string, html: string, to: string): Promise<boolean> {
  try {
    const res = await fetch("/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, subject, html }),
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    const result = isJson ? await res.json() : null;

    if (res.ok && result?.success === true) {
      console.log(`[Email] Correo enviado a ${to}`);
      return true;
    }
    console.warn("[Email API Error]", res.status);
  } catch (err) {
    console.error("[Email API exception]", err);
  }
  return false;
}

/** Envía correo de actualización de estado al cliente. */
export async function sendStatusUpdateEmail(input: StatusUpdateEmailInput): Promise<boolean> {
  if (!input.customerEmail) return false;
  const label = STATUS_LABELS[input.newStatus] || input.newStatus;
  const subject = `Pedido #${input.orderNumber} — Estado: ${label} | Almacén Beirut`;
  const html = generateStatusUpdateEmailHtml(input);
  return resendFetch(subject, html, input.customerEmail);
}
