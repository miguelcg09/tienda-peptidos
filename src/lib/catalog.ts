import "server-only";
import { cache } from "react";
import { applyTextUpdate } from "./text-update";
import { hasFase2, query, transaction } from "./db";
import { CATALOG_VERSION, seedProducts, toCategory, type Product, type Variant } from "./products";
import { ratingSummary } from "./reviews";
import { showCertificates } from "./features";
import { isBlocked, toRegulatoryStatus, type RegulatoryStatus } from "./regulatory";

type ProductRow = {
  slug: string;
  name: string;
  category: string;
  short: string;
  description: string;
  purity: string;
  form: string;
  cas: string | null;
  color: string;
  image_url: string | null;
  mechanism: string | null;
  storage: string | null;
  molecular_weight?: string | null;
  reconstitution: string | null;
  research: string | null;
  coa_url: string | null;
  lot: string | null;
  lot_date: string | null;
  featured: boolean;
  visible: boolean;
  sort: number;
  created_at?: string | Date | null;
  regulatory_status?: string | null; // no existe en una vista previa sin migrar
  regulatory_note?: string | null;
};

type VariantRow = {
  id: string;
  product_slug: string;
  label: string;
  price: number;
  compare_at: number | null;
  stock: number | null;
  sort: number;
  image_url: string | null;
};

let seeded = false;

// Mientras no haya certificados reales, la descripción de ejemplo de la primera carga ya no promete uno por lote
// (ver src/lib/features.ts). Solo cambia esa frase exacta, así que no toca descripciones editadas a mano. No
// corre en vistas previas de Vercel, que pueden compartir la base de datos con el sitio publicado.
const OLD_CERT_PHRASE = ", con certificado de análisis por lote";
async function dropCertificatePromise() {
  if (showCertificates() || process.env.VERCEL_ENV === "preview") return;
  await query("UPDATE products SET description = replace(description, $1::text, '') WHERE position($1::text in description) > 0", [OLD_CERT_PHRASE]);
}

// Aplica una sola vez el catálogo de seedProducts sobre una base existente: carga o actualiza esos productos
// (fotos, textos y presentaciones) y oculta los demás, sin borrarlos (siguen en /admin/productos).
// Los precios en 0 los completa Miguel en el panel. No corre en vistas previas, que comparten la base con el sitio.
async function applyCatalogVersion() {
  if (process.env.VERCEL_ENV === "preview") return;
  // Mismo formato que settings.ts: el valor va envuelto como {"v": ...}
  const [row] = await query<{ value: unknown }>("SELECT value FROM settings WHERE key = 'catalog_version'");
  const saved = row ? ((typeof row.value === "string" ? JSON.parse(row.value) : row.value) as { v?: unknown }).v : undefined;
  if (Number(saved ?? 1) >= CATALOG_VERSION) return;
  const slugs = seedProducts.map((p) => p.slug);
  await query("UPDATE products SET visible = false, featured = false WHERE NOT (slug = ANY($1::text[]))", [slugs]);
  for (const p of seedProducts) {
    await upsertProduct(p);
    await setVariants(p.slug, p.variants);
  }
  await query(
    "INSERT INTO settings (key, value) VALUES ('catalog_version', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
    [JSON.stringify({ v: CATALOG_VERSION })],
  );
}

// La primera vez que la base está vacía se carga el catálogo inicial.
async function ensureSeeded() {
  if (seeded) return;
  const [{ n }] = await query<{ n: number }>("SELECT count(*)::int AS n FROM products");
  if (Number(n) === 0) {
    for (const p of seedProducts) {
      await upsertProduct(p);
      await setVariants(p.slug, p.variants);
    }
  }
  await applyCatalogVersion();
  await dropCertificatePromise();
  await applyTextUpdate();
  seeded = true;
}

// Las fotos de /fotos se guardan un día en el navegador: al reemplazar archivos hay que subir este número.
const PHOTOS_VERSION = 2;
const photoUrl = (url: string | null) => (url?.startsWith("/fotos/") ? `${url.split("?")[0]}?v=${PHOTOS_VERSION}` : (url ?? undefined));

function toProduct(r: ProductRow, variants: VariantRow[], rating?: { avg: number; count: number }): Product {
  return {
    ...(rating ? { rating } : {}),
    slug: r.slug,
    name: r.name,
    category: toCategory(r.category) ?? "regeneracion",
    short: r.short,
    description: r.description,
    purity: r.purity,
    form: r.form,
    cas: r.cas ?? undefined,
    color: r.color,
    imageUrl: photoUrl(r.image_url),
    mechanism: r.mechanism ?? undefined,
    storage: r.storage ?? undefined,
    molecularWeight: r.molecular_weight ?? undefined,
    reconstitution: r.reconstitution ?? undefined,
    research: r.research ?? undefined,
    coaUrl: r.coa_url ?? undefined,
    lot: r.lot ?? undefined,
    lotDate: r.lot_date ?? undefined,
    featured: r.featured,
    visible: r.visible,
    sort: Number(r.sort),
    regulatoryStatus: toRegulatoryStatus(r.regulatory_status),
    ...(r.created_at ? { createdAt: new Date(r.created_at).toISOString() } : {}),
    variants: variants
      .filter((v) => v.product_slug === r.slug)
      .sort((a, b) => a.sort - b.sort)
      .map((v) => ({
        id: v.id,
        label: v.label,
        price: Number(v.price),
        compareAt: v.compare_at == null ? null : Number(v.compare_at),
        stock: v.stock == null ? null : Number(v.stock),
        ...(v.image_url ? { imageUrl: photoUrl(v.image_url) } : {}),
      })),
  };
}

// Regla de Ajustes: vender solo productos con autorización verificada (ver src/lib/regulatory.ts).
async function onlyAuthorized() {
  const [row] = await query<{ value: unknown }>("SELECT value FROM settings WHERE key = 'soloAutorizados'");
  if (!row) return false;
  return ((typeof row.value === "string" ? JSON.parse(row.value) : row.value) as { v?: unknown }).v === true;
}

export const getProducts = (opts: { includeHidden?: boolean } = {}) => readProducts(Boolean(opts.includeHidden));
export const getProduct = (slug: string, opts: { includeHidden?: boolean } = {}) => readProduct(slug, Boolean(opts.includeHidden));

// `cache` evita repetir la consulta en una misma visita (página, título y marco). En compras y acciones del panel no guarda nada.
const readProducts = cache(async (includeHidden: boolean): Promise<Product[]> => {
  await ensureSeeded();
  const rows = await query<ProductRow>(
    `SELECT * FROM products ${includeHidden ? "" : "WHERE visible"} ORDER BY sort, name`,
  );
  const variants = await query<VariantRow>("SELECT * FROM variants");
  const ratings = await ratingSummary();
  const strict = includeHidden ? false : await onlyAuthorized();
  // Un producto suspendido (o sin autorización, si la regla está activa) no se publica ni se puede comprar.
  const shown = includeHidden ? rows : rows.filter((r) => !isBlocked(toRegulatoryStatus(r.regulatory_status), strict));
  const list = shown.map((r) => toProduct(r, variants, ratings[r.slug]));
  // Los productos agotados (todas sus presentaciones con stock 0) van al final, manteniendo el orden entre ellos.
  const out = (p: Product) => p.variants.length > 0 && p.variants.every((v) => v.stock === 0);
  return [...list.filter((p) => !out(p)), ...list.filter(out)];
});

const readProduct = cache(async (slug: string, includeHidden: boolean) => {
  await ensureSeeded();
  const [row] = await query<ProductRow>("SELECT * FROM products WHERE slug = $1", [slug]);
  if (!row || (!row.visible && !includeHidden)) return null;
  if (!includeHidden && isBlocked(toRegulatoryStatus(row.regulatory_status), await onlyAuthorized())) return null;
  const variants = await query<VariantRow>("SELECT * FROM variants WHERE product_slug = $1", [slug]);
  return toProduct(row, variants, (await ratingSummary(slug))[slug]);
});

export async function findVariant(variantId: string) {
  await ensureSeeded();
  const [v] = await query<VariantRow>("SELECT * FROM variants WHERE id = $1", [variantId]);
  if (!v) return undefined;
  const product = await getProduct(v.product_slug);
  if (!product) return undefined;
  const variant = product.variants.find((x) => x.id === variantId)!;
  return { product, variant };
}

export async function upsertProduct(p: Omit<Product, "variants">) {
  await query(
    `INSERT INTO products (slug, name, category, short, description, purity, form, cas, color, image_url, featured, visible, sort,
                           mechanism, storage, reconstitution, research, coa_url, lot, lot_date, molecular_weight)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
     ON CONFLICT (slug) DO UPDATE SET
       name = EXCLUDED.name, category = EXCLUDED.category, short = EXCLUDED.short, description = EXCLUDED.description,
       purity = EXCLUDED.purity, form = EXCLUDED.form, cas = EXCLUDED.cas, color = EXCLUDED.color,
       image_url = EXCLUDED.image_url, featured = EXCLUDED.featured, visible = EXCLUDED.visible, sort = EXCLUDED.sort,
       mechanism = EXCLUDED.mechanism, storage = EXCLUDED.storage, reconstitution = EXCLUDED.reconstitution,
       research = EXCLUDED.research, coa_url = EXCLUDED.coa_url, lot = EXCLUDED.lot, lot_date = EXCLUDED.lot_date,
       molecular_weight = EXCLUDED.molecular_weight`,
    [
      p.slug, p.name, p.category, p.short, p.description, p.purity, p.form, p.cas ?? null, p.color, p.imageUrl ?? null,
      Boolean(p.featured), p.visible, p.sort,
      p.mechanism ?? null, p.storage ?? null, p.reconstitution ?? null, p.research ?? null, p.coaUrl ?? null,
      p.lot ?? null, p.lotDate ?? null, p.molecularWeight ?? null,
    ],
  );
}

// Reemplaza las presentaciones del producto conservando los ids existentes (los carritos guardados siguen válidos).
// El stock de una presentación que ya existe NO se toca aquí: cambia solo por movimientos (src/lib/inventory.ts). Así,
// guardar una ficha abierta hace rato no borra las ventas ocurridas mientras tanto.
export async function setVariants(slug: string, variants: Variant[]) {
  await transaction(async () => {
    await query(`DELETE FROM variants WHERE product_slug = $1 AND NOT (id = ANY($2::text[]))`, [slug, variants.map((v) => v.id)]);
    for (const [i, v] of variants.entries()) {
      await query(
        `INSERT INTO variants (id, product_slug, label, price, compare_at, stock, sort, image_url) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label, price = EXCLUDED.price, compare_at = EXCLUDED.compare_at,
           sort = EXCLUDED.sort, image_url = COALESCE(EXCLUDED.image_url, variants.image_url)`,
        [v.id, slug, v.label, v.price, v.compareAt, v.stock, i, v.imageUrl ?? null],
      );
    }
  });
}

// Estado regulatorio del producto (lo decide el equipo en el panel) y el respaldo que lo justifica.
export async function getRegulatoryNote(slug: string) {
  if (!(await hasFase2())) return "";
  const [r] = await query<{ regulatory_note: string }>("SELECT regulatory_note FROM products WHERE slug = $1", [slug]);
  return r?.regulatory_note ?? "";
}
export async function setRegulatory(slug: string, status: RegulatoryStatus, note: string) {
  if (!(await hasFase2())) return;
  await query("UPDATE products SET regulatory_status = $2, regulatory_note = $3 WHERE slug = $1", [slug, status, note]);
}

export async function setProductVisible(slug: string, visible: boolean) {
  await query("UPDATE products SET visible = $2 WHERE slug = $1", [slug, visible]);
}

export async function deleteProduct(slug: string) {
  await query("DELETE FROM products WHERE slug = $1", [slug]);
}

// Producto al que pertenece cada presentación (sirve aunque el producto esté oculto).
export async function productSlugsForVariants(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const rows = await query<{ id: string; product_slug: string }>("SELECT id, product_slug FROM variants WHERE id = ANY($1::text[])", [ids]);
  return Object.fromEntries(rows.map((r) => [r.id, r.product_slug]));
}
