import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProduct, getProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { catLabel, faqsFrom } from "@/lib/copy";
import { categoryHref, formatCLP, isSupply, mgOf } from "@/lib/products";
import { showCertificates } from "@/lib/features";
import { fichaPdf } from "@/lib/fichas";
import { ProductStage } from "@/components/ProductStage";
import { ProductCard } from "@/components/ProductCard";
import { Reveal } from "@/components/Reveal";
import { Stars } from "@/components/Stars";
import { listPublished } from "@/lib/reviews";
import { publicUrl } from "@/lib/site";
import { listDocuments } from "@/lib/documents";
import { documentHref, evidenceLabel, isEvidence, kindLabel } from "@/lib/document-kinds";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Producto" };
  const description = `${product.short} ${product.form}. Solo para investigación.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/productos/${product.slug}` },
    openGraph: { type: "website", title: product.name, description, ...(product.imageUrl ? { images: [product.imageUrl] } : {}) },
  };
}

const defaultReconstitution =
  "Deja el vial a temperatura ambiente unos minutos. Agrega el diluyente lentamente por la pared del vial, sin apuntar al polvo, y gira suavemente hasta disolver; no agites. Una vez reconstituido, refrigera entre 2 y 8 °C y protege de la luz.";

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).map((p, i) => (
        <p key={i} className="mt-3 leading-relaxed text-muted first:mt-0">{p}</p>
      ))}
    </>
  );
}

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <section id={id} className="scroll-mt-32 border-t-2 py-10 first:border-t-0 first:pt-0">
        <div className="flex items-baseline gap-4">
          <span className="font-mono text-xs text-accent">{String(n).padStart(2, "0")}</span>
          <h2 className="t-h2">{title}</h2>
        </div>
        <div className="mt-5 md:pl-10">{children}</div>
      </section>
    </Reveal>
  );
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const [products, settings, reviews, docs] = await Promise.all([getProducts(), getSettings(), listPublished(product.slug), listDocuments({ published: true, productSlug: product.slug })]);
  const related = products.filter((p) => p.slug !== product.slug).sort((a, b) => (a.category === product.category ? -1 : 1) - (b.category === product.category ? -1 : 1)).slice(0, 6);
  const isAccessory = isSupply(product);
  const catName = catLabel(settings.textos, product.category);

  // El certificado y la pureza se muestran solo con documentos reales (ver src/lib/features.ts)
  const certs = showCertificates();
  const coas = certs ? docs.filter((d) => d.kind === "coa") : [];
  const otherDocs = docs.filter((d) => d.kind !== "coa");
  const hasCert = certs || !!product.coaUrl || coas.length > 0;
  const off = hasCert ? 0 : -1; // si no hay sección de certificado, las demás suben un número

  // Tabla de concentración: cada presentación en mg con 1, 2 y 3 ml de agua bacteriostática
  const concRows = [...new Set(product.variants.map((v) => mgOf(v.label)).filter((x): x is number => !!x))]
    .sort((a, b) => a - b)
    .flatMap((mg) => [1, 2, 3].map((ml) => ({ mg, ml })));
  const fmtNum = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 2 });

  const specs = [
    ["Mecanismo", product.mechanism ?? catName],
    ...(certs ? [["Pureza", product.purity]] : []),
    ["Forma", product.form],
    ["CAS", product.cas ?? "—"],
    ...(product.molecularWeight ? [["Peso molecular", product.molecularWeight]] : []),
    ["Almacenar", product.storage ?? "2–8 °C, sin luz"],
  ];

  const index = [
    { id: "resumen", label: "Resumen" },
    ...(hasCert ? [{ id: "certificado", label: "Certificado" }] : []),
    { id: "reconstitucion", label: "Reconstitución" },
    { id: "investigacion", label: "Investigación" },
    { id: "resenas", label: "Reseñas" },
    { id: "preguntas", label: "Preguntas" },
  ];

  // Preguntas propias de este producto (con sus datos) antes de las generales: así cada ficha tiene contenido único
  const priceList = product.variants.map((v) => `${v.label} a ${formatCLP(v.price)}`).join(", ");
  const productFaqs = [
    { q: `¿Qué presentaciones de ${product.name} tienen?`, a: `${product.variants.length > 1 ? "Tenemos" : "Tenemos una presentación:"} ${priceList}, con IVA incluido. ${product.form}.` },
    { q: `¿Cómo se almacena ${product.name}?`, a: `${product.storage ?? "Entre 2 y 8 °C, protegido de la luz"}.${/ambiente/i.test(product.storage ?? "") ? "" : " Refrigéralo al recibirlo."}` },
    ...(product.reconstitution && !isAccessory ? [{ q: `¿Cómo se reconstituye ${product.name}?`, a: product.reconstitution }] : []),
    ...(product.research ? [{ q: `¿En qué se investiga ${product.name}?`, a: `${product.research} Solo para uso en investigación de laboratorio; no apto para consumo humano.` }] : []),
  ];
  const allFaqs = [...productFaqs, ...faqsFrom(settings.textos)];

  // Datos estructurados para Google (ficha de producto con precios por presentación, migas y preguntas)
  const siteUrl = publicUrl();
  const graphLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: catName, item: `${siteUrl}${categoryHref(product.category)}` },
          { "@type": "ListItem", position: 3, name: product.name, item: `${siteUrl}/productos/${product.slug}` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: allFaqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
  // Envío y devoluciones para Google (fichas de comerciante): costo base de Ajustes, gratis desde el monto de envío gratis,
  // despacho en 0-1 día hábil y tránsito de 1 a 6 días; devoluciones de producto sellado en 10 días por correo (ver /envios).
  const shippingDetails = (price: number) => ({
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: price >= settings.freeShippingFrom ? 0 : settings.shippingCost, currency: "CLP" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "CL" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 6, unitCode: "DAY" },
    },
  });
  const returnPolicy = {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "CL",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 10,
    returnMethod: "https://schema.org/ReturnByMail",
    merchantReturnLink: `${siteUrl}/envios`,
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.short,
    category: catName,
    ...(product.imageUrl ? { image: new URL(product.imageUrl, siteUrl).href } : {}),
    brand: { "@type": "Brand", name: settings.name },
    ...(product.rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(product.rating.avg.toFixed(1)), reviewCount: product.rating.count } } : {}),
    // Presentaciones con precio 0 ("Precio por confirmar") no se informan a Google para que no aparezcan a $0
    offers: product.variants.filter((v) => v.price > 0).map((v) => ({
      "@type": "Offer",
      name: `${product.name} ${v.label}`,
      sku: v.id,
      price: v.price,
      priceCurrency: "CLP",
      availability: v.stock === 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: `${siteUrl}/productos/${product.slug}`,
      shippingDetails: shippingDetails(v.price),
      hasMerchantReturnPolicy: returnPolicy,
    })),
  };

  return (
    <div className="animate-fade wrap pb-24 pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graphLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Ruta de navegación" className="mb-5 flex flex-wrap gap-2 text-sm text-muted">
        <Link href="/" className="inline-block py-1 hover:text-accent">Inicio</Link>
        <span aria-hidden="true">/</span>
        <Link href={categoryHref(product.category)} className="inline-block py-1 hover:text-accent">{catName}</Link>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 text-fg [overflow-wrap:anywhere]" aria-current="page">{product.name}</span>
      </nav>

      <ProductStage product={product} settings={settings} index={index} showCertificates={certs}>
        {/* Franja de datos técnicos */}
        <dl className="mb-10 grid grid-cols-2 gap-x-6 gap-y-5 rounded-card border bg-surface p-5 text-sm sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]">
          {specs.map(([k, v], i) => (
            <div key={k} className={`min-w-0 ${i === 0 ? "col-span-full border-b-2 pb-5" : ""}`}>
              <dt className="text-[0.8125rem] font-semibold uppercase tracking-widest text-muted">{k}</dt>
              <dd className={`mt-1 font-medium [overflow-wrap:anywhere] ${k === "CAS" && v.length <= 14 ? "whitespace-nowrap" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>

        <Section id="resumen" n={1} title="Resumen">
          <p className="text-lg leading-relaxed">{product.short}</p>
          <Paragraphs text={product.description} />
          {!hasCert && product.lot && (
            <p className="mt-4 text-sm"><strong>Lote actual:</strong> <span className="font-mono">{product.lot}</span></p>
          )}
          <p className="mt-6 rounded-card border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-800 dark:text-amber-200">
            <strong>Solo para uso en investigación.</strong> {settings.disclaimer}
          </p>
        </Section>

        {hasCert && <Section id="certificado" n={2} title="Certificado de análisis">
          <p className="leading-relaxed text-muted">
            El certificado de análisis describe el lote que se indica aquí. Compáralo con el número de lote impreso en la etiqueta
            del vial.
          </p>
          {product.lot && (
            <p className="mt-4 text-sm">
              <strong>Lote actual:</strong> <span className="font-mono">{product.lot}</span>
              {product.lotDate && <> · analizado el {new Date(`${product.lotDate}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })}</>}
              {certs && <>{" "}· <Link href={`/certificados?q=${encodeURIComponent(product.lot)}`} className="text-accent hover:underline">verificar en Certificados</Link></>}
            </p>
          )}
          {coas.map((d) => (
            <div key={d.id} className="mt-5 rounded-card border bg-surface p-4 text-sm">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {([["Lote", d.lot], ["Presentación", product.variants.find((v) => v.id === d.variantId)?.label], ["Analizado", d.docDate && new Date(`${d.docDate}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })], ["Laboratorio", d.lab], ["Fabricante", d.manufacturer]] as const).filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 font-medium [overflow-wrap:anywhere]">{v}</dd></div>
                ))}
                {d.results && <div className="col-span-full"><dt className="text-xs text-muted">Resultados que declara el certificado</dt><dd className="mt-1 whitespace-pre-line">{d.results}</dd></div>}
              </dl>
              <a href={documentHref(d)} target="_blank" rel="noreferrer" className="btn-ghost mt-4 text-sm">Ver certificado del lote {d.lot}</a>
            </div>
          ))}
          {product.coaUrl ? (
            <a href={product.coaUrl} target="_blank" rel="noreferrer" className="btn-primary mt-5">Ver certificado del lote actual</a>
          ) : coas.length === 0 && (
            <p className="mt-5 rounded-card border bg-surface p-4 text-sm">
              Este producto no tiene un certificado publicado. Escríbenos a{" "}
              <a href={`mailto:${settings.email}?subject=${encodeURIComponent(`Certificado de ${product.name}`)}`} className="font-medium text-accent">{settings.email}</a> si necesitas consultarlo.
            </p>
          )}
        </Section>}

        <Section id="reconstitucion" n={3 + off} title="Reconstitución">
          {isAccessory && !product.reconstitution ? (
            <p className="text-muted">Este producto se usa tal como viene; no requiere reconstitución.</p>
          ) : (
            <Paragraphs text={product.reconstitution ?? defaultReconstitution} />
          )}
          {!isAccessory && concRows.length > 0 && (
            <div className="mt-6 w-0 min-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de concentraciones">
              <table className="w-full min-w-[22rem] border-2 text-sm">
                <caption className="mb-2 text-left font-semibold">Concentración según el agua bacteriostática agregada</caption>
                <thead className="bg-surface-2 text-left">
                  <tr><th scope="col" className="px-3 py-2">Vial</th><th scope="col" className="px-3 py-2">Agua</th><th scope="col" className="px-3 py-2">Concentración</th><th scope="col" className="px-3 py-2">En 0,1 ml</th></tr>
                </thead>
                <tbody className="divide-y-2">
                  {concRows.map((r) => (
                    <tr key={`${r.mg}-${r.ml}`}>
                      <td className="px-3 py-2 font-medium">{fmtNum(r.mg)} mg</td>
                      <td className="px-3 py-2">{r.ml} ml</td>
                      <td className="px-3 py-2 tabular-nums">{fmtNum(r.mg / r.ml)} mg/ml</td>
                      <td className="px-3 py-2 tabular-nums">{fmtNum((r.mg / r.ml) * 100)} µg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 flex flex-wrap gap-x-5 text-sm">
            {!isAccessory && <Link href="/calculadora" className="inline-block py-1 text-accent hover:underline">Calcular la concentración y el volumen →</Link>}
            <Link href={isAccessory ? "/guias/agua-bacteriostatica" : "/guias/como-reconstituir-un-vial"} className="inline-block py-1 text-accent hover:underline">{isAccessory ? "Guía: agua bacteriostática →" : "Guía: cómo reconstituir →"}</Link>
            <Link href="/guias/almacenamiento-de-peptidos" className="inline-block py-1 text-accent hover:underline">Guía: almacenamiento →</Link>
            {fichaPdf(product.slug) && <a href={fichaPdf(product.slug)!} download className="inline-block py-1 text-accent hover:underline">Ficha técnica (PDF) →</a>}
          </p>
          <p className="mt-4 text-xs text-muted">Información técnica de manipulación. No constituye indicación de uso ni de dosis.</p>
        </Section>

        <Section id="investigacion" n={4 + off} title="Líneas de investigación">
          <Paragraphs text={product.research ?? "Consulta la literatura científica publicada sobre este compuesto. Con gusto te orientamos sobre referencias."} />
          <p className="mt-4 text-xs text-muted">Resumen informativo de la literatura preclínica. No describe efectos en seres humanos.</p>
          {otherDocs.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold">Documentos y publicaciones</h3>
              <ul className="mt-2 divide-y rounded-card border bg-surface text-sm" data-testid="documentos-producto">
                {otherDocs.map((d) => (
                  <li key={d.id} className="px-4 py-3">
                    <a href={documentHref(d)} target="_blank" rel="noreferrer" className="font-medium text-accent u-link [overflow-wrap:anywhere]">{d.title}</a>
                    <p className="mt-1 text-xs text-muted">{[isEvidence(d.evidence) ? evidenceLabel[d.evidence] : kindLabel[d.kind], d.manufacturer, d.docDate?.slice(0, 4)].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ul>
              {otherDocs.some((d) => d.evidence === "preclinico") && <p className="mt-2 text-xs text-muted">Un resultado preclínico no demuestra seguridad ni eficacia en personas.</p>}
            </div>
          )}
        </Section>

        <Section id="resenas" n={5 + off} title="Reseñas de compradores">
          {product.rating && reviews.length > 0 ? (
            <>
              <p className="flex items-center gap-3">
                <span className="font-display text-4xl font-bold">{product.rating.avg.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
                <span>
                  <Stars value={product.rating.avg} className="text-xl" />
                  <span className="block text-xs text-muted">{product.rating.count} {product.rating.count === 1 ? "reseña verificada" : "reseñas verificadas"}</span>
                </span>
              </p>
              <ul className="mt-5 grid gap-3">
                {reviews.map((r) => (
                  <li key={r.id} className="rounded-card border bg-surface p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Stars value={r.rating} className="text-base" />
                      <span className="font-semibold">{r.name}</span>
                      <span className="rounded-btn bg-accent/10 px-2 py-0.5 text-[0.8125rem] font-medium text-accent">Compra verificada</span>
                      <span className="ml-auto text-xs text-muted">{new Date(r.createdAt).toLocaleDateString("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "long", year: "numeric" })}</span>
                    </div>
                    {r.body && <p className="mt-2 whitespace-pre-line text-muted">{r.body}</p>}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted">Aún no hay reseñas de este producto.</p>
          )}
          <p className="mt-4 text-xs text-muted">
            Solo dejan reseña quienes compraron: te invitamos por correo cuando tu pedido sale despachado. Revisamos cada reseña antes de publicarla.
          </p>
        </Section>

        <Section id="preguntas" n={6 + off} title="Preguntas frecuentes">
          <div className="grid gap-3">
            {allFaqs.map((f) => (
              <details key={f.q} className="group rounded-card border bg-surface p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                  {f.q}
                  <span className="text-muted transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>
      </ProductStage>

      {related.length > 0 && (
        <section className="mt-20">
          <div className="flex items-end justify-between">
            <h2 className="t-h2">Seguir explorando</h2>
            <Link href="/productos" className="inline-block py-1.5 text-sm text-accent hover:underline">Ver todo el catálogo →</Link>
          </div>
          <div className="relative -mx-4 mt-6 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 md:mx-0 md:scroll-px-0 md:px-0">
            {related.map((p) => (
              <div key={p.slug} className="w-[260px] shrink-0 snap-start overflow-hidden rounded-card border">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
