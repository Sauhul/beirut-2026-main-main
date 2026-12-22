import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

function whatsappText(value: string | null | undefined, fallback: string) {
  return value?.replace(/\s+/g, " ").trim() || fallback;
}

export async function sendOrderWhatsApp(db: SupabaseClient, orderId: string, sandbox: boolean) {
  if (sandbox && Deno.env.get("WHATSAPP_BUSINESS_SANDBOX_ENABLED") === "false") return;

  const recipient = Deno.env.get("WHATSAPP_BUSINESS_RECIPIENT")?.trim().replace(/^\+/, "");
  const token = Deno.env.get("WHATSAPP_BUSINESS_TOKEN")?.trim();
  const phoneId = Deno.env.get("WHATSAPP_BUSINESS_PHONE_ID")?.trim();
  const template = Deno.env.get("WHATSAPP_BUSINESS_TEMPLATE")?.trim() || "pedido_pagado";
  const language = Deno.env.get("WHATSAPP_BUSINESS_LANGUAGE")?.trim() || "es";
  if (!recipient && !token && !phoneId) {
    console.warn("WhatsApp no configurado; se omite la notificación del pedido");
    return;
  }
  if (
    !recipient ||
    !/^[1-9]\d{7,14}$/.test(recipient) ||
    !token ||
    !phoneId ||
    !/^\d+$/.test(phoneId) ||
    !template ||
    !/^[a-z0-9_]+$/.test(template) ||
    !/^[a-z]{2}(?:_[A-Z]{2})?$/.test(language)
  ) {
    throw new Error("Configuración de WhatsApp incompleta");
  }

  const paidStatus = sandbox ? "prueba_aprobada" : "pagado";
  const { data: order, error } = await db
    .from("orders")
    .select(
      "order_number,total,customer_name,customer_phone,customer_email,delivery_method,address,city,notes,order_items(product_name,quantity,line_total)",
    )
    .eq("id", orderId)
    .eq("payment_status", paidStatus)
    .is("whatsapp_notification_claimed_at", null)
    .maybeSingle();
  if (error) throw new Error("No se pudo consultar el pedido para WhatsApp");
  if (!order) return;

  const { data: claim, error: claimError } = await db
    .from("orders")
    .update({ whatsapp_notification_claimed_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("payment_status", paidStatus)
    .is("whatsapp_notification_claimed_at", null)
    .select("id")
    .maybeSingle();
  if (claimError) throw new Error("No se pudo reservar la notificación de WhatsApp");
  if (!claim) return;

  const items = order.order_items
    .map(
      (item) =>
        `${item.quantity} × ${whatsappText(item.product_name, "Producto")} (${cop.format(item.line_total)})`,
    )
    .join("; ");
  const homeDelivery = order.delivery_method === "domicilio";
  const parameters = [
    sandbox ? `#${order.order_number} (prueba)` : `#${order.order_number}`,
    whatsappText(order.customer_name, "Sin nombre"),
    whatsappText(order.customer_phone, "Sin teléfono"),
    whatsappText(order.customer_email, "Sin correo"),
    homeDelivery ? "Domicilio" : "Recogida en tienda",
    homeDelivery ? whatsappText(order.address, "Sin dirección") : "No aplica",
    homeDelivery ? whatsappText(order.city, "Sin ciudad") : "No aplica",
    whatsappText(order.notes, "Sin notas"),
    items || "Ver detalle en el panel",
    cop.format(order.total),
  ].map((text) => ({ type: "text", text }));

  try {
    const response = await fetch(`https://graph.facebook.com/v27.0/${phoneId}/messages`, {
      method: "POST",
      redirect: "error",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: {
          name: template,
          language: { code: language },
          components: [{ type: "body", parameters }],
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        "Meta rechazó la notificación de WhatsApp:",
        response.status,
        detail.slice(0, 1000),
      );
      throw new Error(`Meta rechazó la notificación de WhatsApp (${response.status})`);
    }
    const messageId = (await response.json())?.messages?.[0]?.id;
    if (typeof messageId !== "string" || !messageId) {
      throw new Error("Meta no devolvió el identificador de WhatsApp");
    }

    const { error: saveError } = await db
      .from("orders")
      .update({ whatsapp_notification_message_id: messageId })
      .eq("id", orderId);
    if (saveError) throw new Error("No se pudo registrar el mensaje de WhatsApp");
  } catch (error) {
    // Si Meta falla, libera la reserva para permitir reintentos posteriores.
    await db
      .from("orders")
      .update({ whatsapp_notification_claimed_at: null })
      .eq("id", orderId)
      .is("whatsapp_notification_message_id", null);
    throw error;
  }
}
