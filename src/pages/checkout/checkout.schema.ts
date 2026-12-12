import { z } from "zod";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/**
 * Teléfonos colombianos: móvil de 10 dígitos (3XX XXX XXXX) o fijo de 10
 * dígitos (60X XXX XXXX), con o sin el indicativo +57.
 */
const colombianPhone = /^(?:57)?(?:3\d{9}|60\d{8})$/;

/** Esquema de validación del checkout (React Hook Form + Zod). */
export const checkoutSchema = z
  .object({
    customer_name: z
      .string()
      .trim()
      .min(2, "Ingresa tu nombre")
      .max(80, "Ingresa un nombre de hasta 80 caracteres")
      .regex(/^[\p{L}\s'.-]{2,}$/u, "Nombre inválido"),
    customer_phone: z
      .string()
      .trim()
      .min(1, "Ingresa tu teléfono")
      .max(20, "Ingresa un teléfono válido")
      .refine((value) => colombianPhone.test(onlyDigits(value)), {
        message: "Ingresa un teléfono colombiano válido de 10 dígitos (ej. 300 123 4567)",
      }),
    customer_email: z
      .string()
      .trim()
      .min(1, "Ingresa tu correo")
      .max(150, "Ingresa un correo de hasta 150 caracteres")
      .email("Ingresa un correo válido (ej. nombre@correo.com)"),
    delivery_method: z.enum(["domicilio", "recogida"]),
    address: z.string().trim().max(200).optional(),
    city: z.string().trim().max(80, "Ingresa una ciudad de hasta 80 caracteres").optional(),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine((data) => data.delivery_method !== "domicilio" || (data.address?.length ?? 0) > 0, {
    message: "Ingresa la dirección de entrega",
    path: ["address"],
  })
  .refine((data) => data.delivery_method !== "domicilio" || (data.city?.length ?? 0) > 0, {
    message: "Selecciona tu ciudad",
    path: ["city"],
  });

export type CheckoutForm = z.infer<typeof checkoutSchema>;
