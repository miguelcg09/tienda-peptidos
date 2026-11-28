import { isSupply, type Product, type Variant } from "@/lib/products";
import { Vial } from "./Vial";

// Foto del producto si existe; si no, la ilustración del vial.
export function ProductImage({ product, variant, className = "", tone = "light" }: { product: Product; variant?: Variant; className?: string; tone?: "light" | "field" }) {
  const src = variant?.imageUrl ?? product.imageUrl;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={variant ? `${product.name} ${variant.label}` : product.name} className={`object-contain mix-blend-multiply ${className}`} loading="lazy" />;
  }
  return <Vial color={product.color} label={product.name} className={className} tone={tone} lot={product.lot} format={(variant ?? product.variants[0])?.label} kind={isSupply(product) ? "liquid" : "powder"} />;
}
