import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Truck, ShieldCheck } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { toast } from "sonner";
import { supabase } from "@data/supabase/client";
import { COLOMBIA_CITIES } from "@data/colombia-cities";
import { useCart } from "@domain/cart/use-cart";
import { formatCOP, titleCase } from "@shared/utils/format";
import { formatPresentation } from "@shared/utils/product-format";
import {
  getWompiConfig,
  openWompiCheckout,
  prepareWompiOrder,
  type WompiCheckout,
} from "@domain/payments/wompi";
import { inputClass } from "@shared/utils/input-class";
import { checkoutSchema, type CheckoutForm } from "./checkout.schema";
import { usePageTitle } from "@hooks/usePageTitle";
import { getMotionQuality } from "@hooks/useAnimationQuality";
import { useCheckoutCrossSell } from "@hooks/useCheckoutCrossSell";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const isBarranquilla = (city?: string) => city?.trim().toLowerCase() === "barranquilla";

export function CheckoutPage() {
  usePageTitle("Finalizar compra · Beirut");
  const { items, subtotal } = useCart();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<CheckoutForm | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [cityIndex, setCityIndex] = useState(0);
  const paymentInFlight = useRef(false);
  const { requestCrossSell, crossSellDialog } = useCheckoutCrossSell();
  const latestCart = useRef({ items, subtotal });
  latestCart.current = { items, subtotal };
  const savedOrder = useRef<{ input: string; order: WompiCheckout } | null>(null);
  const { data: wompi, isPending: checkingWompi } = useQuery({
    queryKey: ["wompi-config"],
    queryFn: getWompiConfig,
    enabled: Boolean(supabase && items.length),
    retry: false,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      delivery_method: "domicilio",
      address: "",
      city: "Barranquilla",
      customer_name: "",
      customer_phone: "",
      customer_email: "",
      notes: "",
    },
  });

  const delivery = watch("delivery_method");
  const cityField = register("city");

  const cityResults = useMemo(() => {
    const query = cityQuery.trim().toLocaleLowerCase("es");
    return query
      ? COLOMBIA_CITIES.filter((city) => city.toLocaleLowerCase("es").includes(query))
      : COLOMBIA_CITIES;
  }, [cityQuery]);

  function chooseCity(city: string) {
    setValue("city", city, { shouldDirty: true, shouldValidate: true });
    setCityQuery(city);
    setCityOpen(false);
  }

  useGSAP(
    () => {
      const motion = getMotionQuality();
      gsap.set(".checkout-motion", { autoAlpha: 1 });
      if (motion === "minimal") return;

      gsap
        .timeline({ defaults: { ease: "expo.out" } })
        .from(".checkout-title", { y: 36, autoAlpha: 0, duration: 0.78 })
        .from(
          ".checkout-fieldset",
          { y: 26, autoAlpha: 0, stagger: 0.06, duration: 0.52 },
          "-=0.42",
        )
        .from(".checkout-summary", { x: 36, autoAlpha: 0, scale: 0.96, duration: 0.78 }, "-=0.32");
    },
    { scope: containerRef, dependencies: [items.length], revertOnUpdate: true },
  );

  if (items.length === 0) {
    return (
      <div className="route-page mx-auto max-w-xl px-5 py-28 text-center">
        <p className="font-display text-4xl text-sand">Tu carrito está vacío</p>
        <Link to="/tienda" className="btn-gold mx-auto mt-8 max-w-max">
          Ver productos
        </Link>
      </div>
    );
  }

  async function onSubmit(data: CheckoutForm) {
    if (data.delivery_method === "domicilio" && !isBarranquilla(data.city)) {
      setPendingOrder(data);
      return;
    }
    await submitOrder(data);
  }

  async function submitOrder(data: CheckoutForm) {
    if (paymentInFlight.current || items.length === 0) return;
    paymentInFlight.current = true;
    setSubmitting(true);

    try {
      if (!wompi?.ready) {
        toast.error("El pago con Wompi no está disponible en este momento.");
        return;
      }
      if (!(await requestCrossSell())) return;
      // Read after the offer: additions must be included in the server order and payment total.
      const { items: paymentItems, subtotal: paymentSubtotal } = latestCart.current;
      if (!paymentItems.length) return;
      const input = {
        ...data,
        address: data.delivery_method === "domicilio" ? data.address : undefined,
        city: data.delivery_method === "domicilio" ? data.city : undefined,
        items: paymentItems.map(({ id, quantity }) => ({ product_id: id, quantity })),
      };
      const serialized = JSON.stringify(input);
      const cached = savedOrder.current;
      const order =
        cached?.input === serialized && Date.parse(cached.order.expirationTime) > Date.now()
          ? cached.order
          : await prepareWompiOrder(input);
      savedOrder.current = { input: serialized, order };
      if (order.amountInCents !== paymentSubtotal * 100) {
        toast.error("El total del catálogo cambió. Revisa el carrito actualizado antes de pagar.");
        return;
      }
      sessionStorage.setItem("beirut-pending-wompi", order.orderId);
      const result = await openWompiCheckout({
        ...order,
        customerEmail: data.customer_email,
        customerName: data.customer_name,
        customerPhone: data.customer_phone,
      });
      if (result.transactionId) {
        navigate(
          `/pedido-confirmado?${new URLSearchParams({ pedido: order.orderId, id: result.transactionId })}`,
        );
        return;
      }
      if (result.status !== "CLOSED") {
        toast.error("El pago no se completó. Puedes volver a abrir Wompi.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No pudimos procesar el pedido.");
    } finally {
      paymentInFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="route-page mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 md:px-10"
    >
      <div className="checkout-title checkout-motion border-b border-border pb-6 mb-6">
        <h1 className="font-display text-4xl text-sand sm:text-5xl">Finalizar compra</h1>
        <div className="mt-4 flex items-start gap-3">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <div>
            <h2 className="font-semibold text-sand">Pago con Wompi</h2>
            <p role="status" className="mt-1 text-sm text-muted-foreground">
              {!supabase
                ? "El registro de pedidos no está disponible en este momento."
                : checkingWompi
                  ? "Comprobando disponibilidad…"
                  : wompi?.ready
                    ? wompi.sandbox
                      ? "Completa tus datos para abrir Wompi. Estás en modo de prueba y no habrá cobro real."
                      : "Completa tus datos para abrir la ventana segura de Wompi."
                    : "El pago con Wompi no está disponible en este momento."}
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit, (errors) => {
          const firstError = Object.values(errors)[0];
          if (firstError?.message) {
            toast.error(firstError.message as string);
          } else {
            toast.error("REVISA LOS CAMPOS MARCADOS EN ROJO");
          }
        })}
        noValidate
        className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"
      >
        <div className="min-w-0 space-y-6">
          <fieldset className="checkout-fieldset checkout-motion card-onyx min-w-0 p-4 sm:p-6">
            <legend className="px-2 eyebrow">Tus datos</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold tracking-normal text-muted-foreground w-full">
                Nombre completo *
                <input
                  {...register("customer_name")}
                  autoComplete="name"
                  maxLength={80}
                  className={`${inputClass} mt-1`}
                />
                {errors.customer_name && (
                  <span className="mt-1 block text-xs text-destructive">
                    {errors.customer_name.message}
                  </span>
                )}
              </label>
              <label className="block text-sm font-semibold tracking-normal text-muted-foreground w-full">
                Teléfono / WhatsApp *
                <input
                  {...register("customer_phone")}
                  type="tel"
                  autoComplete="tel"
                  maxLength={15}
                  className={`${inputClass} mt-1`}
                />
                {errors.customer_phone && (
                  <span className="mt-1 block text-xs text-destructive">
                    {errors.customer_phone.message}
                  </span>
                )}
              </label>
              <label className="block text-sm font-semibold tracking-normal text-muted-foreground sm:col-span-2 w-full">
                Correo electrónico *
                <input
                  {...register("customer_email")}
                  type="email"
                  autoComplete="email"
                  maxLength={150}
                  className={`${inputClass} mt-1`}
                />
                {errors.customer_email && (
                  <span className="mt-1 block text-xs text-destructive">
                    {errors.customer_email.message}
                  </span>
                )}
              </label>
            </div>
          </fieldset>

          <fieldset className="checkout-fieldset checkout-motion card-onyx relative z-20 min-w-0 p-4 sm:p-6">
            <legend className="px-2 eyebrow">Entrega</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <div className="flex flex-wrap gap-3">
                  <label className="flex cursor-pointer items-center gap-2 border border-input px-5 py-3 min-h-11 text-sm font-semibold tracking-normal transition has-[:checked]:border-gold has-[:checked]:bg-gold/10 hover:border-gold">
                    <input
                      type="radio"
                      {...register("delivery_method")}
                      value="domicilio"
                      className="sr-only"
                    />
                    <Truck className="h-4 w-4 text-gold" /> A domicilio
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 border border-input px-5 py-3 min-h-11 text-sm font-semibold tracking-normal transition has-[:checked]:border-gold has-[:checked]:bg-gold/10 hover:border-gold">
                    <input
                      type="radio"
                      {...register("delivery_method")}
                      value="recogida"
                      className="sr-only"
                    />
                    <Truck className="h-4 w-4 text-gold" /> Recoger en tienda
                  </label>
                </div>
              </div>
              {delivery === "domicilio" && (
                <>
                  <label className="motion-dialog block text-sm font-semibold tracking-normal text-muted-foreground sm:col-span-2">
                    Dirección *
                    <input
                      {...register("address")}
                      autoComplete="street-address"
                      maxLength={200}
                      className={inputClass}
                    />
                    {errors.address && (
                      <span className="mt-1 block text-xs text-destructive">
                        {errors.address.message}
                      </span>
                    )}
                  </label>
                  <div className="motion-dialog block text-sm font-semibold tracking-normal text-muted-foreground">
                    <label htmlFor="checkout-city">Ciudad *</label>
                    <div className="relative">
                      <input
                        id="checkout-city"
                        {...cityField}
                        role="combobox"
                        aria-expanded={cityOpen}
                        aria-controls="checkout-city-options"
                        aria-autocomplete="list"
                        aria-activedescendant={
                          cityOpen && cityResults[cityIndex]
                            ? `checkout-city-option-${cityIndex}`
                            : undefined
                        }
                        autoComplete="off"
                        maxLength={80}
                        placeholder="Escribe o selecciona tu ciudad"
                        className={inputClass}
                        onFocus={() => {
                          setCityQuery("");
                          setCityIndex(0);
                          setCityOpen(true);
                        }}
                        onClick={() => {
                          setCityQuery("");
                          setCityIndex(0);
                          setCityOpen(true);
                        }}
                        onChange={(event) => {
                          cityField.onChange(event);
                          setCityQuery(event.target.value);
                          setCityIndex(0);
                          setCityOpen(true);
                        }}
                        onBlur={() => window.setTimeout(() => setCityOpen(false), 200)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setCityOpen(false);
                            return;
                          }
                          if (!cityOpen) return;
                          if (event.key === "ArrowDown") {
                            event.preventDefault();
                            setCityIndex((index) => Math.min(index + 1, cityResults.length - 1));
                          } else if (event.key === "ArrowUp") {
                            event.preventDefault();
                            setCityIndex((index) => Math.max(index - 1, 0));
                          } else if (event.key === "Enter" && cityResults[cityIndex]) {
                            event.preventDefault();
                            chooseCity(cityResults[cityIndex]);
                          }
                        }}
                      />
                      {cityOpen && (
                        <ul
                          id="checkout-city-options"
                          role="listbox"
                          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto border border-border bg-card shadow-[var(--shadow-lift)]"
                        >
                          {cityResults.length ? (
                            cityResults.map((city, index) => (
                              <li key={city} role="presentation">
                                <button
                                  type="button"
                                  id={`checkout-city-option-${index}`}
                                  role="option"
                                  aria-selected={index === cityIndex}
                                  tabIndex={-1}
                                  onMouseDown={(event) => event.preventDefault()}
                                  onMouseEnter={() => setCityIndex(index)}
                                  onClick={() => chooseCity(city)}
                                  className={`block w-full px-4 py-2.5 text-left text-sm transition-colors ${
                                    index === cityIndex
                                      ? "bg-gold/15 text-sand"
                                      : "text-muted-foreground hover:bg-muted"
                                  }`}
                                >
                                  {city}
                                </button>
                              </li>
                            ))
                          ) : (
                            <li className="px-4 py-3 text-sm font-normal text-muted-foreground">
                              Sin resultados. Puedes escribir tu ciudad.
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                    {errors.city && (
                      <span className="mt-1 block text-xs text-destructive">
                        {errors.city.message}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </fieldset>

          <fieldset className="checkout-fieldset checkout-motion card-onyx min-w-0 p-4 sm:p-6">
            <legend className="px-2 eyebrow">Notas (opcional)</legend>
            <textarea {...register("notes")} maxLength={300} rows={3} className={inputClass} />
          </fieldset>
        </div>

        <div className="checkout-summary checkout-motion min-w-0 self-start lg:sticky lg:top-40">
          <div className="border border-border bg-card p-4 sm:p-8 shadow-[var(--shadow-soft)]">
            <h2 className="font-display text-2xl text-sand">Resumen</h2>
            <ul className="mt-6 divide-y divide-border">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="py-4 flex flex-wrap items-start justify-between gap-2 sm:gap-4"
                >
                  <div className="min-w-0 flex-[1_1_10rem]">
                    <p className="font-bold wrap-anywhere text-sand">{titleCase(item.name)}</p>
                    <p className="text-xs text-muted-foreground">{formatPresentation(item.unit)}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-display text-sand text-right">
                      {formatCOP(item.price * item.quantity)}
                    </span>
                    <span className="text-xs text-muted-foreground">x {item.quantity}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6 text-xl">
              <span className="text-sand">Total</span>
              <span className="font-display text-3xl text-gold">{formatCOP(subtotal)}</span>
            </div>
            <div className="mt-4 space-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-gold" /> Pago seguro
              </li>
              <li className="flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 text-gold" /> Coordina el envío con la tienda
              </li>
            </div>
            <button
              type="submit"
              disabled={submitting || !wompi?.ready || items.length === 0}
              className="btn-gold w-full mt-7 py-4 text-sm"
            >
              {submitting ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
                  Procesando...
                </>
              ) : (
                "Continuar a Wompi"
              )}
            </button>
          </div>
        </div>
      </form>

      {pendingOrder && (
        <div className="motion-backdrop fixed inset-0 z-50 flex items-center justify-center bg-foreground/55">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="outside-city-title"
            className="motion-dialog mx-4 w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-card p-5 shadow-[var(--shadow-lift)] sm:p-8"
          >
            <h2 id="outside-city-title" className="font-display text-3xl text-sand">
              Envío fuera de Barranquilla
            </h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Si te encuentras fuera de Barranquilla, realiza el pago y gestionamos el envío de tus
              productos por WhatsApp con un asesor. ¿Deseas continuar?
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-outline-gold flex-1"
                onClick={() => setPendingOrder(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-gold flex-1"
                onClick={async () => {
                  const order = pendingOrder;
                  setPendingOrder(null);
                  if (order) await submitOrder(order);
                }}
              >
                Sí, continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {crossSellDialog}
    </div>
  );
}
