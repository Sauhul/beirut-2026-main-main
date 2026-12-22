# Configurar notificaciones de pedidos (Resend + WhatsApp)

Las notificaciones se envían desde la Edge Function `wompi-checkout` cuando Wompi confirma un pago `APPROVED`.

## 1. Secretos en Supabase

Ir a **Supabase → proyecto `unjojlgwgbcxyxqqkjbe` → Edge Functions → Secrets** y agregar:

### Correo (Resend)

| Secreto | Valor |
| --- | --- |
| `RESEND_API_KEY` | API Key de Resend (`re_...`) — obligatorio |
| `EMAIL_FROM` | Opcional. Por defecto: `Beirut <pedidos@delikatessenbeirut.com>` |
| `WOMPI_SANDBOX_EMAIL_TO` | Opcional. Si se define, en sandbox solo envía al correo indicado (debe coincidir con el del pedido). Si no se define, envía al correo del pedido. |

### WhatsApp (Meta Cloud API)

Solo se necesitan **3 secretos** para activar WhatsApp:

| Secreto | Valor |
| --- | --- |
| `WHATSAPP_BUSINESS_TOKEN` | Token de acceso de la app de Meta |
| `WHATSAPP_BUSINESS_PHONE_ID` | Phone Number ID de WhatsApp Business (solo números) |
| `WHATSAPP_BUSINESS_RECIPIENT` | Número del dueño que recibe el aviso (indicativo + número, solo dígitos, sin `+`) |
| `WHATSAPP_BUSINESS_TEMPLATE` | Opcional. Por defecto `pedido_pagado` (minúsculas y guiones bajos) |
| `WHATSAPP_BUSINESS_LANGUAGE` | Opcional. Por defecto `es`. Ej: `es_CO` |
| `WHATSAPP_BUSINESS_SANDBOX_ENABLED` | Opcional. Por defecto sigue activo en sandbox; poner `false` para desactivarlo en sandbox |

## 2. Plantilla de WhatsApp en Meta

Crear en **Meta Business Suite → WhatsApp Manager → Plantillas de mensajes** una plantilla:

- Categoría: **Utilidad**
- Idioma: español (`es` o `es_CO`, el mismo que se ponga en `WHATSAPP_BUSINESS_LANGUAGE`)
- Nombre: `pedido_pagado` (o el que se ponga en `WHATSAPP_BUSINESS_TEMPLATE`)
- Cuerpo con exactamente **10 variables** en este orden:

```text
Nuevo pedido pagado {{1}}

Cliente: {{2}}
Teléfono: {{3}}
Correo: {{4}}
Entrega: {{5}}
Dirección: {{6}}
Ciudad: {{7}}
Notas: {{8}}
Productos: {{9}}
Total: {{10}}
```

La plantilla debe estar en estado **Aprobada** para poder usarse.

## 3. Verificar configuración

Hacer `GET` a:

```text
https://unjojlgwgbcxyxqqkjbe.supabase.co/functions/v1/wompi-checkout
```

La respuesta incluye `notifications` con el estado de cada secreto (nunca muestra tokens ni claves):

```json
{
  "ready": true,
  "sandbox": true,
  "notifications": {
    "email": {
      "resendKey": true,
      "from": "Beirut <pedidos@delikatessenbeirut.com>",
      "sandboxRecipient": true,
      "resendDomain": {
        "domain": "delikatessenbeirut.com",
        "matched": true,
        "status": "verified"
      }
    },
    "whatsapp": {
      "recipient": true,
      "token": true,
      "phoneId": true,
      "template": "pedido_pagado",
      "language": "es",
      "sandboxEnabled": true,
      "configured": true
    }
  }
}
```

`notifications.email.resendDomain` consulta a Resend con la clave configurada: debe mostrar `"matched": true` y `"status": "verified"`. Si muestra `"matched": false` o `"status": "not_found"`, la `RESEND_API_KEY` pertenece a otra cuenta/equipo de Resend que no tiene verificado el dominio del remitente; reemplázala por una clave de la cuenta donde está verificado el dominio.

`notifications.whatsapp.configured` en `true` significa que ya están los 3 secretos obligatorios.

## 4. Probar de extremo a extremo

1. En sandbox, crear un pedido en la tienda con el correo del cliente (si `WOMPI_SANDBOX_EMAIL_TO` está configurado, debe coincidir con ese correo).
2. Pagar con tarjeta de prueba aprobada de Wompi.
3. Revisar en `orders`:
   - `confirmation_email_sent_at` con fecha → correo enviado.
   - `whatsapp_notification_message_id` con valor → WhatsApp enviado.
4. Si falla WhatsApp, revisar **Supabase → Edge Functions → Logs**; allí aparece el detalle del rechazo de Meta (plantilla inexistente, idioma incorrecto, número no permitido, token vencido, etc.). Si Meta falla, la reserva `whatsapp_notification_claimed_at` se libera para permitir reintentos.
