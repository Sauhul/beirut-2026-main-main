import catalogPhotoOverrides from "./catalog-photo-overrides.json";
import especias from "@assets/cat-especias.jpg";
import aceitunas from "@assets/cat-aceitunas.jpg";
import quesos from "@assets/cat-quesos.jpg";
import dulces from "@assets/cat-dulces.jpg";
import teCafe from "@assets/cat-te-cafe.jpg";
import conservas from "@assets/cat-conservas.jpg";

const refinedPhotos = new Map(Object.entries(catalogPhotoOverrides));

const CATEGORY_IMAGES: Record<string, string> = {
  especias,
  aceitunas,
  quesos,
  dulces,
  "te-cafe": teCafe,
  conservas,
};

export function categoryImage(slug: string | null | undefined, productImageUrl?: string | null) {
  if (productImageUrl) return productImageSrc(productImageUrl);
  return (slug && CATEGORY_IMAGES[slug]) || especias;
}

/** Normaliza la ruta de imagen de un producto.
 *  - URL completa (http/https) → se usa tal cual.
 *  - Ruta local (ej. "/products-brochure/...") → se usa tal cual.
 *  - Nombre simple o ruta legada sin equivalente → imagen de respaldo. */
export function productImageSrc(
  imageUrl?: string | null,
  fallbackUrl = "/fallback/baklawa-pistacho.jpg",
) {
  if (!imageUrl) return fallbackUrl;
  const refined = refinedPhotos.get(imageUrl);
  if (refined) return refined;
  if (/^(https?:\/\/|blob:)/i.test(imageUrl)) return imageUrl;
  if (imageUrl.startsWith("/") && !/^\/?(?:products|product-images)\//i.test(imageUrl)) {
    return imageUrl;
  }
  const cleanPath = imageUrl.replace(/^\/?(products|product-images)\//i, "");
  return refinedPhotos.get(cleanPath) ?? fallbackUrl;
}
