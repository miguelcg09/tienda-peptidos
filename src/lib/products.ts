import type { RegulatoryStatus } from "./regulatory";

export type Variant = {
  id: string;
  label: string; // p. ej. "5 mg"
  price: number; // CLP, IVA incluido
  compareAt: number | null; // precio anterior (para mostrar descuento); null = sin descuento
  stock: number | null; // null = sin control de stock
  imageUrl?: string; // foto propia de esta presentación (si no, la del producto)
};

export type Product = {
  slug: string;
  name: string;
  category: Category;
  short: string;
  description: string;
  purity: string;
  form: string;
  cas?: string;
  molecularWeight?: string; // peso molecular, p. ej. "1419,5 g/mol"
  color: string; // color de acento de la etiqueta del vial
  imageUrl?: string; // foto real; si falta se dibuja el vial
  mechanism?: string; // resumen de una línea del mecanismo (tarjeta de datos)
  storage?: string; // condiciones de almacenamiento
  reconstitution?: string; // pestaña "Reconstitución"
  research?: string; // pestaña "Investigación"
  coaUrl?: string; // enlace al certificado de análisis (PDF o imagen)
  lot?: string; // número de lote actual (el que va impreso en la etiqueta)
  lotDate?: string; // fecha del análisis del lote (AAAA-MM-DD)
  rating?: { avg: number; count: number }; // reseñas publicadas (se calcula al leer el catálogo)
  variants: Variant[];
  featured?: boolean;
  createdAt?: string; // fecha de alta (para ordenar por más nuevos)
  visible: boolean;
  sort: number;
  regulatoryStatus?: RegulatoryStatus; // sin dato = pendiente de revisión
};

// Categorías por objetivo de estudio: son las etiquetas navegables de cada ficha (/categoria/<id>).
// El id es fijo (se guarda en la base y va en la URL); el nombre visible se cambia en /admin/textos > Categorías
// (claves "categoria.<id>" en copy.ts), así se puede renombrar sin tocar código ni productos.
export const categories = ["regeneracion", "metabolico", "eje-gh", "cognicion", "insumos"] as const;
export type Category = (typeof categories)[number];

export const categoryMeta: Record<Category, { name: string; icon: string; blurb: string; color: string; desc: string }> = {
  regeneracion: { name: "Regeneración", icon: "🧬", blurb: "Reparación de tejidos y matriz celular", color: "#34d399", desc: "Péptidos que se estudian en modelos preclínicos de reparación de tejidos." },
  metabolico: { name: "Composición corporal", icon: "🔥", blurb: "Señalización GLP-1 y GIP", color: "#f5c451", desc: "Agonistas de los receptores GLP-1 y GIP estudiados en modelos metabólicos." },
  "eje-gh": { name: "Vitalidad", icon: "⚡", blurb: "Eje GH / IGF-1", color: "#fb923c", desc: "Compuestos que actúan sobre el eje GH / IGF-1 en modelos de laboratorio." },
  cognicion: { name: "Enfoque", icon: "🧠", blurb: "Neuropéptidos", color: "#f472b6", desc: "Neuropéptidos estudiados en modelos animales." },
  insumos: { name: "Insumos", icon: "🧪", blurb: "Diluyentes y reconstitución", color: "#94a3b8", desc: "Agua bacteriostática y material para reconstituir en laboratorio." },
};

// Nombres que se guardaban antes en la base de datos: se leen como el id nuevo sin migrar filas.
const legacyCategories: Record<string, Category> = {
  "reparacion tisular": "regeneracion",
  metabolismo: "metabolico",
  "hormona de crecimiento": "eje-gh",
  cognicion: "cognicion",
  accesorios: "insumos",
};

const plainText = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

// Acepta el id, el nombre por defecto o un nombre anterior (con o sin tildes). Devuelve undefined si no calza.
export function toCategory(value: string | null | undefined): Category | undefined {
  if (!value) return undefined;
  const v = plainText(value);
  if ((categories as readonly string[]).includes(v)) return v as Category;
  for (const c of categories) if (plainText(categoryMeta[c].name) === v) return c;
  return legacyCategories[v];
}

export const categoryHref = (c: Category) => `/categoria/${c}`;
export const isSupply = (p: { category: string }) => toCategory(p.category) === "insumos";

const RECON = "Deja el vial a temperatura ambiente 10 minutos. Inyecta el agua bacteriostática lentamente por la pared del vial, sin apuntar al polvo. No agites: gira suavemente hasta disolver. Una vez reconstituido, refrigera entre 2 y 8 °C y protege de la luz.";

// Precios en CLP con IVA, por presentación (los confirma Miguel).
const PRICE = {
  "bpc-157-5": 34990,
  "blend-10": 69990,
  "reta-10": 0,
  "reta-20": 0,
  "tesa-10": 0,
  "glow-70": 0,
  "motsc-10": 0,
  "nad-1000": 0,
  "bac-10": 6990,
} as const;
const v = (id: keyof typeof PRICE, label: string, imageUrl?: string): Variant => ({ id, label, price: PRICE[id], compareAt: null, stock: null, ...(imageUrl ? { imageUrl } : {}) });

// Catálogo publicado: solo los productos con foto real (fotos en public/fotos).
// Se carga en una base vacía y, en una base existente, lo aplica una sola vez applyCatalogVersion() en catalog.ts.
// Desde ahí se edita en /admin/productos.
export const CATALOG_VERSION = 2;
export const seedProducts: Product[] = [
  {
    slug: "bpc-157",
    name: "BPC-157",
    category: "regeneracion",
    short: "Pentadecapéptido derivado de una proteína gástrica.",
    description: "Péptido sintético de 15 aminoácidos estudiado en modelos preclínicos de reparación de tejidos. Se entrega liofilizado en vial sellado.",
    mechanism: "Modelos preclínicos de reparación de tejidos",
    research: "Se estudia en modelos de cicatrización de tendón, músculo y mucosa gástrica, con interés en angiogénesis y señalización de factores de crecimiento.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    cas: "137525-51-0",
    color: "#2f5fb3",
    imageUrl: "/fotos/bpc-5.webp",
    featured: true,
    visible: true,
    sort: 1,
    variants: [v("bpc-157-5", "5 mg")],
  },
  {
    slug: "bpc-tb-blend",
    name: "TB-500 + BPC-157",
    category: "regeneracion",
    short: "Mezcla de ambos péptidos en un solo vial.",
    description: "Combinación de TB-500 y BPC-157 en un vial, pensada para estudios comparativos de reparación tisular.",
    mechanism: "Protocolos combinados de reparación",
    research: "Permite estudiar de forma comparativa el efecto conjunto de ambos péptidos en modelos de daño tisular.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    color: "#2f5fb3",
    imageUrl: "/fotos/blend-10.webp",
    featured: true,
    visible: true,
    sort: 2,
    variants: [v("blend-10", "10 mg")],
  },
  {
    slug: "retatrutide",
    name: "Retatrutide",
    category: "metabolico",
    short: "Agonista triple de los receptores GIP, GLP-1 y glucagón.",
    description: "Péptido sintético estudiado en modelos metabólicos por su acción simultánea sobre los receptores de GIP, GLP-1 y glucagón. Se entrega liofilizado en vial sellado.",
    mechanism: "Agonista triple GIP / GLP-1 / glucagón",
    research: "Se investiga en modelos de regulación de glucosa, gasto energético y metabolismo lipídico.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    cas: "2381089-83-2",
    color: "#2f5fb3",
    imageUrl: "/fotos/reta-10.webp",
    featured: true,
    visible: true,
    sort: 3,
    variants: [v("reta-10", "10 mg", "/fotos/reta-10.webp"), v("reta-20", "20 mg", "/fotos/reta-20.webp")],
  },
  {
    slug: "tesamorelin",
    name: "Tesamorelin",
    category: "eje-gh",
    short: "Análogo sintético de la hormona liberadora de GH (GHRH).",
    description: "Análogo de 44 aminoácidos de la GHRH, utilizado en investigación sobre el eje GH / IGF-1. Se entrega liofilizado en vial sellado.",
    mechanism: "Análogo de GHRH",
    research: "Se estudia en modelos de secreción pulsátil de hormona de crecimiento y distribución de tejido adiposo.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    cas: "218949-48-5",
    color: "#2f5fb3",
    imageUrl: "/fotos/tesa-10.webp",
    visible: true,
    sort: 4,
    variants: [v("tesa-10", "10 mg")],
  },
  {
    slug: "glow",
    name: "GLOW",
    category: "regeneracion",
    short: "Mezcla de péptidos en un solo vial de 70 mg.",
    description: "Combinación de péptidos en un vial, orientada a estudios de reparación de tejidos y matriz extracelular. La composición exacta va en la etiqueta del lote.",
    mechanism: "Mezcla para modelos de reparación y matriz extracelular",
    research: "Permite estudiar en conjunto péptidos asociados a reparación de tejidos y síntesis de colágeno en modelos de laboratorio.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    color: "#2f5fb3",
    imageUrl: "/fotos/glow-70.webp",
    visible: true,
    sort: 5,
    variants: [v("glow-70", "70 mg")],
  },
  {
    slug: "mots-c",
    name: "MOTS-C",
    category: "metabolico",
    short: "Péptido de origen mitocondrial de 16 aminoácidos.",
    description: "Péptido codificado en el ADN mitocondrial, estudiado en modelos de metabolismo energético y sensibilidad a la insulina. Se entrega liofilizado en vial sellado.",
    mechanism: "Péptido derivado de la mitocondria",
    research: "Se investiga su papel en la activación de AMPK, el uso de glucosa en músculo y la respuesta al estrés metabólico en modelos animales.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    cas: "1627580-64-6",
    color: "#2f5fb3",
    imageUrl: "/fotos/motsc-10.webp",
    visible: true,
    sort: 6,
    variants: [v("motsc-10", "10 mg")],
  },
  {
    slug: "nad",
    name: "NAD+",
    category: "metabolico",
    short: "Nicotinamida adenina dinucleótido.",
    description: "Coenzima presente en todas las células, estudiada en investigación sobre metabolismo energético, reparación del ADN y envejecimiento celular. Se entrega liofilizada en vial sellado.",
    mechanism: "Coenzima del metabolismo celular",
    research: "Se utiliza en modelos de función mitocondrial, actividad de sirtuinas y reparación del ADN.",
    reconstitution: RECON,
    purity: "≥ 99% (HPLC)",
    form: "Polvo liofilizado",
    cas: "53-84-9",
    color: "#2f5fb3",
    imageUrl: "/fotos/nad-1000.webp",
    visible: true,
    sort: 7,
    variants: [v("nad-1000", "1000 mg")],
  },
  {
    slug: "agua-bacteriostatica",
    name: "Agua bacteriostática",
    category: "insumos",
    short: "Diluyente estéril con 0,9% de alcohol bencílico.",
    description: "Agua estéril con alcohol bencílico al 0,9% para la reconstitución de péptidos liofilizados en laboratorio. Desechar 28 días después de abierta.",
    mechanism: "Diluyente para reconstitución",
    research: "Diluyente estándar para preparar soluciones de péptidos liofilizados. El alcohol bencílico al 0,9% inhibe el crecimiento bacteriano y permite extracciones múltiples del mismo vial.",
    storage: "Temperatura ambiente, sin luz",
    purity: "USP",
    form: "Líquido, vial 10 ml",
    color: "#2f5fb3",
    imageUrl: "/fotos/bac-10.webp",
    visible: true,
    sort: 8,
    variants: [v("bac-10", "10 ml")],
  },
];

export function findVariantIn(list: Product[], variantId: string) {
  for (const product of list) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return undefined;
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatCLP(amount: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount);
}

// Miligramos de una presentación según su etiqueta ("10 mg", "2,5 mg"); null si no es en mg (p. ej. "10 ml").
export function mgOf(label: string): number | null {
  const m = label.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*mg\b/i);
  return m ? Number(m[1]) : null;
}

// Precio por mg (redondeado) de una presentación con precio; null si no aplica.
export function pricePerMg(v: Pick<Variant, "label" | "price">): number | null {
  const mg = mgOf(v.label);
  return mg && v.price > 0 ? Math.round(v.price / mg) : null;
}

// Agua bacteriostática: el insumo que se sugiere como indispensable junto a cada péptido.
export function findWater(catalog: Product[]): { product: Product; variant: Variant } | undefined {
  const product = catalog.find((p) => p.category === "insumos" && /agua/i.test(`${p.slug} ${p.name}`));
  if (!product) return undefined;
  const variant = [...product.variants].filter((v) => v.price > 0 && v.stock !== 0).sort((a, b) => a.price - b.price)[0];
  return variant ? { product, variant } : undefined;
}

// Orden del catálogo. Los productos sin precio ("Precio por confirmar") van al final al ordenar por precio.
export type CatalogSort = "destacados" | "nuevos" | "precio-asc" | "precio-desc" | "nombre";
export const catalogSorts: { id: CatalogSort; label: string }[] = [
  { id: "destacados", label: "Destacados primero" },
  { id: "nuevos", label: "Más nuevos" },
  { id: "precio-asc", label: "Precio: menor a mayor" },
  { id: "precio-desc", label: "Precio: mayor a menor" },
  { id: "nombre", label: "Nombre A–Z" },
];
export const toCatalogSort = (v: string | undefined): CatalogSort => catalogSorts.find((s) => s.id === v)?.id ?? "destacados";
export function sortProducts(list: Product[], sort: CatalogSort): Product[] {
  const minPrice = (p: Product) => {
    const priced = p.variants.filter((v) => v.price > 0).map((v) => v.price);
    return priced.length ? Math.min(...priced) : null;
  };
  const out = (p: Product) => p.variants.length > 0 && p.variants.every((v) => v.stock === 0);
  return [...list].sort((a, b) => {
    // Los agotados siguen al final en cualquier orden
    if (out(a) !== out(b)) return Number(out(a)) - Number(out(b));
    if (sort === "precio-asc" || sort === "precio-desc") {
      const pa = minPrice(a), pb = minPrice(b);
      if (pa === null || pb === null) return Number(pa === null) - Number(pb === null);
      return sort === "precio-asc" ? pa - pb : pb - pa;
    }
    if (sort === "nuevos") return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    if (sort === "nombre") return a.name.localeCompare(b.name, "es");
    return Number(!!b.featured) - Number(!!a.featured);
  });
}
