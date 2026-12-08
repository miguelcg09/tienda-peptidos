// Guías de laboratorio (/guias/[slug]). Tono técnico y de investigación:
// nunca describir dosis, usos ni efectos en personas o animales.

export type GuideBlock =
  | { p: string }
  | { h: string }
  | { ol: string[] }
  | { ul: string[] }
  | { dl: [string, string][] }
  | { table: { head: string[]; rows: string[][]; caption: string } }
  | { note: string };

export type Guide = {
  slug: string;
  title: string;
  description: string; // meta description y bajada
  kicker: string;
  minutes: number;
  updated: string; // ISO
  body: GuideBlock[];
  faqs: { q: string; a: string }[];
  links: { href: string; label: string }[];
};

const UPDATED = "2026-12-08";

export const guides: Guide[] = [
  {
    slug: "como-reconstituir-un-vial",
    title: "Cómo reconstituir un vial liofilizado",
    kicker: "Manipulación",
    minutes: 6,
    updated: UPDATED,
    description:
      "Paso a paso para reconstituir un péptido liofilizado en laboratorio: material, técnica sin agitar, cálculo de concentración y rotulado.",
    body: [
      { p: "Reconstituir es devolver a solución un péptido que llega seco (liofilizado). Hacerlo con técnica limpia y un volumen conocido de diluyente te da una concentración exacta y una solución estable para tus ensayos." },
      { h: "Material" },
      { ul: [
        "Vial de péptido liofilizado, a temperatura ambiente.",
        "Diluyente estéril: agua bacteriostática, agua estéril u otro indicado para ese péptido.",
        "Material estéril para medir volúmenes (micropipeta con puntas estériles o material equivalente).",
        "Alcohol al 70 % y gasas.",
        "Etiquetas y un marcador permanente.",
      ] },
      { h: "Paso a paso" },
      { ol: [
        "Saca el vial del refrigerador y espera 15 a 20 minutos antes de abrirlo. Así evitas que se condense humedad dentro.",
        "Retira la tapa plástica y desinfecta el tapón de goma con alcohol al 70 %. Deja que se seque.",
        "Define el volumen de diluyente según la concentración que necesitas (ver el cálculo más abajo).",
        "Agrega el diluyente lentamente, apuntando a la pared del vial y no directo sobre el polvo.",
        "No agites. Gira el vial con suavidad o déjalo reposar unos minutos hasta que la solución quede transparente.",
        "Rotula con el nombre, la concentración, la fecha de reconstitución y el diluyente usado.",
        "Guárdalo refrigerado entre 2 y 8 °C y protegido de la luz.",
      ] },
      { h: "Cómo calcular la concentración" },
      { p: "La concentración es la masa del vial dividida por el volumen de diluyente. Con ella sabes qué volumen contiene la cantidad de muestra que necesitas medir." },
      { table: {
        caption: "Ejemplos de concentración según el volumen de diluyente",
        head: ["Vial", "Diluyente", "Concentración", "Volumen para 250 µg"],
        rows: [
          ["5 mg", "1 mL", "5 mg/mL (5.000 µg/mL)", "0,05 mL (50 µL)"],
          ["5 mg", "2 mL", "2,5 mg/mL (2.500 µg/mL)", "0,10 mL (100 µL)"],
          ["10 mg", "2 mL", "5 mg/mL (5.000 µg/mL)", "0,05 mL (50 µL)"],
          ["10 mg", "3 mL", "3,33 mg/mL (3.333 µg/mL)", "0,075 mL (75 µL)"],
        ],
      } },
      { p: "Elegir más diluyente baja la concentración y hace más fácil medir volúmenes pequeños con precisión. Elegir menos la sube y ocupa menos espacio en el vial." },
      { h: "Errores comunes" },
      { ul: [
        "Agitar con fuerza: la espuma y el corte mecánico pueden degradar o agregar el péptido.",
        "Abrir el vial frío: la humedad que entra acelera la degradación del polvo restante.",
        "No rotular: después de unos días nadie recuerda la concentración.",
        "Congelar y descongelar la misma solución varias veces. Si la vas a guardar mucho tiempo, sepárala en alícuotas.",
      ] },
      { note: "Si la solución queda turbia o con partículas después de unos minutos, no la uses. Algunos péptidos poco solubles necesitan otro diluyente. Revisa la ficha del producto o escríbenos." },
    ],
    faqs: [
      { q: "¿Cuánto diluyente le pongo a un vial de 5 mg?", a: "Depende de la concentración que necesites. Con 2 mL obtienes 2,5 mg/mL, que permite medir volúmenes con buena precisión. La calculadora de reconstitución hace la cuenta por ti." },
      { q: "¿Por qué no se debe agitar el vial?", a: "La agitación fuerte genera espuma y tensiones que pueden degradar o agregar el péptido. Basta con girarlo suavemente o dejarlo reposar." },
      { q: "¿El vial parece vacío, es normal?", a: "Sí. Unos pocos miligramos de liofilizado pueden verse como una pastilla pequeña o una película en el fondo o las paredes del vial." },
    ],
    links: [
      { href: "/calculadora", label: "Calculadora de reconstitución" },
      { href: "/guias/agua-bacteriostatica", label: "Qué es el agua bacteriostática" },
      { href: "/guias/almacenamiento-de-peptidos", label: "Cómo almacenar péptidos" },
    ],
  },
  {
    slug: "bpc-157-vs-tb-500",
    title: "BPC-157 vs TB-500: diferencias para investigación",
    kicker: "Comparativa",
    minutes: 5,
    updated: UPDATED,
    description:
      "Diferencias entre BPC-157 y TB-500: origen, secuencia, masa molecular, líneas de estudio preclínico y qué revisar en el certificado de cada uno.",
    body: [
      { p: "BPC-157 y TB-500 suelen aparecer juntos en catálogos y en la literatura sobre reparación de tejidos en modelos animales, pero son moléculas distintas, de origen distinto y con mecanismos estudiados distintos. Esta guía resume lo que conviene saber para elegir y verificar cada uno." },
      { h: "Comparación rápida" },
      { table: {
        caption: "Características de BPC-157 y TB-500",
        head: ["", "BPC-157", "TB-500"],
        rows: [
          ["Origen", "Fragmento sintético de una proteína presente en el jugo gástrico (Body Protection Compound)", "Péptido sintético relacionado con la timosina beta-4 (Tβ4)"],
          ["Longitud", "15 aminoácidos (pentadecapéptido)", "Según el fabricante: la Tβ4 completa (43 aminoácidos) o un fragmento corto (Ac-LKKTETQ, 7 aminoácidos)"],
          ["Secuencia", "GEPPPGKPADDAGLV", "Ac-SDKPDMAEIEKFDKSKLKKTETQEKNPLPSKETIEQEKQAGES (Tβ4) o Ac-LKKTETQ (fragmento)"],
          ["Masa molecular", "≈ 1.419,5 Da", "≈ 4.963 Da (Tβ4) o ≈ 889 Da (fragmento)"],
          ["Líneas de estudio preclínico", "Modelos de lesión gastrointestinal, tendón y ligamento en roedores", "Unión a actina, migración celular y cierre de heridas en modelos in vitro y animales"],
        ],
      } },
      { h: "El punto más importante: qué es exactamente tu TB-500" },
      { p: "El nombre TB-500 no está estandarizado. Algunos proveedores venden la timosina beta-4 completa y otros solo el fragmento corto. Son moléculas con masas muy distintas, así que el certificado de análisis lo deja claro: mira la masa medida por espectrometría de masas y compárala con la tabla de arriba." },
      { h: "Por qué se estudian juntos" },
      { p: "Ambos aparecen en la literatura preclínica sobre reparación de tejidos, pero por vías diferentes. Por eso algunos protocolos de laboratorio los evalúan por separado y en combinación. Una mezcla en un mismo vial simplifica la preparación, pero fija la proporción entre ambos; con viales separados puedes variarla." },
      { h: "Estado regulatorio" },
      { ul: [
        "Ninguno está aprobado como medicamento para uso humano en Chile ni por agencias como la FDA.",
        "Ambos figuran en la lista de sustancias prohibidas de la Agencia Mundial Antidopaje.",
        "Se venden exclusivamente como material de investigación de laboratorio.",
      ] },
      { note: "Esta comparación describe las moléculas y la literatura preclínica. No describe usos, dosis ni efectos en personas o animales." },
    ],
    faqs: [
      { q: "¿BPC-157 y TB-500 son lo mismo?", a: "No. BPC-157 es un péptido de 15 aminoácidos derivado de una proteína gástrica. TB-500 está relacionado con la timosina beta-4 y puede ser la proteína completa de 43 aminoácidos o un fragmento de 7." },
      { q: "¿Cómo sé qué versión de TB-500 compré?", a: "Por la masa del certificado de análisis: cerca de 4.963 Da corresponde a la timosina beta-4 completa y cerca de 889 Da al fragmento Ac-LKKTETQ." },
      { q: "¿Conviene la mezcla o los viales por separado?", a: "La mezcla simplifica la preparación con una proporción fija. Los viales separados permiten ajustar la proporción o estudiar cada uno por su cuenta." },
    ],
    links: [
      { href: "/categoria/regeneracion", label: "Ver la línea de regeneración" },
      { href: "/guias/como-leer-un-coa", label: "Cómo leer un certificado de análisis" },
    ],
  },
  {
    slug: "como-leer-un-coa",
    title: "Cómo leer un certificado de análisis (COA)",
    kicker: "Calidad",
    minutes: 6,
    updated: UPDATED,
    description:
      "Qué revisar en un certificado de análisis de péptidos: lote, pureza por HPLC, identidad por espectrometría de masas, contenido y señales de alerta.",
    body: [
      { p: "El certificado de análisis (COA, por su sigla en inglés) es la prueba de que lo que dice la etiqueta es lo que hay en el vial. Leerlo toma dos minutos si sabes dónde mirar." },
      { h: "Lo que debe traer" },
      { dl: [
        ["Nombre y número de lote", "Deben coincidir con la etiqueta de tu vial. Un certificado de otro lote no dice nada sobre el tuyo."],
        ["Pureza por HPLC", "Porcentaje del área del pico principal en el cromatograma. Para material de investigación se espera 98 % o más."],
        ["Cromatograma", "El gráfico que respalda la pureza: un pico principal alto y estrecho y pocos picos menores."],
        ["Identidad por espectrometría de masas (MS)", "La masa medida debe coincidir con la masa teórica del péptido, con una diferencia de alrededor de 1 Da o menos."],
        ["Contenido o cantidad", "Algunos laboratorios informan los miligramos medidos en el vial. Debe acercarse a lo declarado en la etiqueta."],
        ["Laboratorio, fecha y forma de verificar", "Quién hizo el análisis, cuándo, y un código o enlace para comprobar el informe en el sitio del laboratorio."],
      ] },
      { h: "Pureza no es lo mismo que contenido" },
      { p: "La pureza dice qué fracción de lo que hay es el péptido correcto. El contenido dice cuánto péptido hay. Un vial puede tener 99 % de pureza y aun así traer menos miligramos de lo declarado, o incluir sales del proceso de síntesis (acetato o TFA) en su masa total. Por eso conviene que el certificado informe ambos datos." },
      { h: "Masas de referencia" },
      { table: {
        caption: "Masas teóricas aproximadas de péptidos frecuentes",
        head: ["Péptido", "Masa aproximada"],
        rows: [
          ["BPC-157", "1.419,5 Da"],
          ["Fragmento TB-500 (Ac-LKKTETQ)", "889 Da"],
          ["Timosina beta-4", "4.963 Da"],
          ["Tesamorelina", "5.136 Da"],
          ["MOTS-c", "2.174,6 Da"],
          ["GHK-Cu (complejo con cobre)", "≈ 402 Da"],
        ],
      } },
      { h: "Señales de alerta" },
      { ul: [
        "No trae número de lote, o el lote no coincide con tu vial.",
        "No trae fecha ni nombre del laboratorio.",
        "Informa la pureza sin mostrar el cromatograma.",
        "Promete 99,9 % o más en todos los productos, siempre con la misma cifra.",
        "El laboratorio no permite verificar el informe con un código.",
        "La imagen tiene textos desalineados o fuentes distintas, señales de edición.",
      ] },
      { note: "Un análisis de un laboratorio independiente vale más que uno del propio fabricante, porque quien analiza no tiene interés en el resultado." },
    ],
    faqs: [
      { q: "¿Qué pureza es aceptable para un péptido de investigación?", a: "En general 98 % o más por HPLC. Más importante que la cifra es que venga con su cromatograma y corresponda a tu lote." },
      { q: "¿Qué significa que la masa coincida?", a: "Que la espectrometría de masas midió una molécula con la masa teórica del péptido. Confirma la identidad: que es el péptido correcto y no otro." },
      { q: "¿Por qué importa el número de lote?", a: "Porque cada lote de síntesis es distinto. Solo el certificado de tu lote describe lo que hay en tu vial." },
    ],
    links: [
      { href: "/guias/bpc-157-vs-tb-500", label: "BPC-157 vs TB-500" },
      { href: "/guias/como-elegir-un-proveedor", label: "Cómo elegir un proveedor de péptidos" },
    ],
  },
  {
    slug: "almacenamiento-de-peptidos",
    title: "Cómo almacenar péptidos liofilizados y reconstituidos",
    kicker: "Manipulación",
    minutes: 5,
    updated: UPDATED,
    description:
      "Temperaturas, tiempos y cuidados para almacenar péptidos de investigación antes y después de reconstituir: refrigeración, congelación, luz y alícuotas.",
    body: [
      { p: "Un péptido bien guardado conserva su pureza durante mucho más tiempo. Los enemigos principales son la humedad, el calor, la luz y los ciclos de congelación y descongelación." },
      { h: "Tabla de referencia" },
      { table: {
        caption: "Condiciones de almacenamiento recomendadas",
        head: ["Estado", "Condición", "Horizonte orientativo"],
        rows: [
          ["Liofilizado, sellado", "−20 °C, seco y a oscuras", "Largo plazo (meses a años)"],
          ["Liofilizado, sellado", "2 a 8 °C", "Semanas a meses"],
          ["Liofilizado, sellado", "Temperatura ambiente", "Días (por ejemplo, durante el despacho)"],
          ["Reconstituido", "2 a 8 °C, protegido de la luz", "Semanas; depende del péptido y del diluyente"],
          ["Reconstituido en alícuotas", "−20 °C", "Más tiempo, descongelando una sola vez"],
        ],
      } },
      { h: "Buenas prácticas" },
      { ul: [
        "Deja que el vial llegue a temperatura ambiente antes de abrirlo, para que no se condense humedad dentro.",
        "Guárdalo en su caja o en un recipiente opaco: la luz degrada algunos aminoácidos.",
        "Si vas a usar la solución durante mucho tiempo, sepárala en alícuotas y congela las que no uses.",
        "Evita la puerta del refrigerador, donde la temperatura cambia cada vez que se abre.",
        "Rotula cada vial con la fecha de reconstitución.",
      ] },
      { h: "Péptidos más sensibles" },
      { p: "Los que contienen cisteína, metionina o triptófano se oxidan con más facilidad, y los que tienen asparagina o glutamina se degradan antes en solución. Para ellos conviene reconstituir solo lo necesario y mantener el resto liofilizado." },
      { h: "¿Llegó tibio el despacho?" },
      { p: "Un liofilizado sellado tolera bien unos días a temperatura ambiente, así que un envío normal dentro de Chile no lo afecta. Al recibirlo, guárdalo refrigerado." },
    ],
    faqs: [
      { q: "¿Hay que refrigerar un péptido liofilizado?", a: "Para guardarlo semanas o meses, sí: entre 2 y 8 °C, o a −20 °C para largo plazo. Unos días a temperatura ambiente, como durante el despacho, no lo afectan." },
      { q: "¿Cuánto dura un péptido reconstituido?", a: "Refrigerado y protegido de la luz, en general semanas. Depende del péptido y del diluyente; el agua bacteriostática permite usar el mismo vial varias veces." },
      { q: "¿Puedo congelar un péptido ya reconstituido?", a: "Sí, mejor separado en alícuotas, para descongelar cada una una sola vez. Los ciclos repetidos lo degradan." },
    ],
    links: [
      { href: "/guias/como-reconstituir-un-vial", label: "Cómo reconstituir un vial" },
      { href: "/guias/que-es-un-peptido-liofilizado", label: "Qué es un péptido liofilizado" },
    ],
  },
  {
    slug: "agua-bacteriostatica",
    title: "Agua bacteriostática: qué es y cuándo usarla",
    kicker: "Insumos",
    minutes: 4,
    updated: UPDATED,
    description:
      "Qué es el agua bacteriostática, en qué se diferencia del agua estéril, cuándo conviene en la reconstitución de péptidos y cómo guardarla.",
    body: [
      { p: "El agua bacteriostática es agua estéril con 0,9 % de alcohol bencílico. El alcohol bencílico inhibe el crecimiento de bacterias, lo que permite pinchar el mismo vial varias veces sin que la solución se contamine con facilidad." },
      { h: "Agua bacteriostática vs agua estéril" },
      { table: {
        caption: "Comparación de diluyentes",
        head: ["", "Agua bacteriostática", "Agua estéril"],
        rows: [
          ["Composición", "Agua estéril + 0,9 % alcohol bencílico", "Solo agua estéril"],
          ["Usos del vial", "Varios, con técnica limpia", "Uno: se descarta lo que sobra"],
          ["Vida de la solución", "Más larga, refrigerada", "Más corta"],
          ["Cuándo evitarla", "Ensayos sensibles al alcohol bencílico, como algunos cultivos celulares", "Cuando necesitas varias tomas del mismo vial"],
        ],
      } },
      { h: "Cuándo conviene" },
      { ul: [
        "Cuando vas a tomar varias alícuotas del mismo vial reconstituido durante días o semanas.",
        "Cuando quieres que la solución dure más en refrigeración.",
      ] },
      { h: "Cuándo usar otro diluyente" },
      { p: "Algunos péptidos poco solubles se disuelven mejor en soluciones levemente ácidas, como ácido acético diluido. Si un péptido no se disuelve en agua bacteriostática, no lo fuerces agitando: revisa su ficha o consúltanos." },
      { h: "Cómo guardarla" },
      { ul: [
        "Cerrada: a temperatura ambiente controlada, lejos del calor y la luz directa.",
        "Una vez pinchada: como referencia habitual, se usa dentro de 28 días.",
        "Desinfecta el tapón con alcohol al 70 % antes de cada uso.",
      ] },
    ],
    faqs: [
      { q: "¿Qué diferencia hay entre agua bacteriostática y agua estéril?", a: "El agua bacteriostática lleva 0,9 % de alcohol bencílico, que inhibe bacterias y permite usar el vial varias veces. El agua estéril no lleva conservante y es de un solo uso." },
      { q: "¿Cuánto dura el agua bacteriostática abierta?", a: "Como referencia habitual, 28 días desde el primer pinchazo, con técnica limpia y el tapón desinfectado." },
      { q: "¿Sirve para todos los péptidos?", a: "Para la mayoría. Algunos poco solubles necesitan un diluyente levemente ácido, y ciertos ensayos celulares no toleran el alcohol bencílico." },
    ],
    links: [
      { href: "/categoria/insumos", label: "Ver insumos" },
      { href: "/guias/como-reconstituir-un-vial", label: "Cómo reconstituir un vial" },
    ],
  },
  {
    slug: "que-es-un-peptido-liofilizado",
    title: "Qué es un péptido liofilizado",
    kicker: "Conceptos",
    minutes: 3,
    updated: UPDATED,
    description:
      "Qué significa liofilizado, por qué los péptidos se venden secos, cómo se ve un vial normal y qué indica un liofilizado en mal estado.",
    body: [
      { p: "Liofilizar es secar un producto congelándolo y retirando el agua al vacío, sin pasar por el estado líquido. Los péptidos se venden así porque en seco son mucho más estables que en solución: resisten mejor el transporte y duran más guardados." },
      { h: "Cómo se ve un vial normal" },
      { ul: [
        "Una pastilla o polvo blanco a blanquecino en el fondo.",
        "A veces una película fina en las paredes, o una pastilla agrietada o desprendida por el transporte. Es normal y no cambia la cantidad.",
        "Con pocos miligramos, el vial puede parecer casi vacío.",
      ] },
      { h: "Señales de un problema" },
      { ul: [
        "Aspecto húmedo, pegajoso o con gotas: entró humedad.",
        "Color amarillo o café marcado, salvo que el péptido sea naturalmente de color (por ejemplo, GHK-Cu es azul).",
        "Tapón suelto o sello roto.",
      ] },
      { p: "Si notas alguna de estas señales al recibir tu pedido, escríbenos antes de reconstituir." },
    ],
    faqs: [
      { q: "¿Por qué los péptidos vienen en polvo?", a: "Porque liofilizados son mucho más estables que en solución: toleran el transporte y se conservan más tiempo." },
      { q: "¿Es normal que la pastilla esté rota o pegada a la pared?", a: "Sí. El transporte puede romperla o moverla. No cambia la cantidad de péptido del vial." },
    ],
    links: [
      { href: "/guias/como-reconstituir-un-vial", label: "Cómo reconstituir un vial" },
      { href: "/guias/almacenamiento-de-peptidos", label: "Cómo almacenar péptidos" },
    ],
  },
  {
    slug: "unidades-mg-mcg-ml",
    title: "Unidades en el laboratorio: mg, µg, mL y concentración",
    kicker: "Conceptos",
    minutes: 3,
    updated: UPDATED,
    description:
      "Conversión entre miligramos, microgramos, mililitros y microlitros, y cómo pasar de concentración a volumen al trabajar con péptidos de investigación.",
    body: [
      { p: "La mayoría de los errores al preparar soluciones vienen de confundir unidades. Esta guía resume las conversiones que usas con péptidos." },
      { h: "Conversiones básicas" },
      { table: {
        caption: "Equivalencias de masa y volumen",
        head: ["Unidad", "Equivale a"],
        rows: [
          ["1 mg (miligramo)", "1.000 µg (microgramos, también escrito mcg)"],
          ["1 µg", "0,001 mg"],
          ["1 mL (mililitro)", "1.000 µL (microlitros)"],
          ["1 µL", "0,001 mL"],
        ],
      } },
      { h: "De concentración a volumen" },
      { p: "Volumen = cantidad que necesitas ÷ concentración. Si tienes una solución de 2,5 mg/mL (2.500 µg/mL) y necesitas 500 µg, el volumen es 500 ÷ 2.500 = 0,2 mL, es decir 200 µL." },
      { h: "Sobre las UI" },
      { p: "Las unidades internacionales (UI) miden actividad biológica, no masa. La equivalencia entre UI y miligramos cambia de una sustancia a otra, así que no existe una conversión general: usa la que indique el certificado o la ficha técnica." },
    ],
    faqs: [
      { q: "¿mcg y µg son lo mismo?", a: "Sí. Ambas abreviaturas significan microgramo, la milésima parte de un miligramo." },
      { q: "¿Cómo paso de mg/mL a µL?", a: "Convierte la concentración a µg/mL multiplicando por 1.000, divide la cantidad que necesitas por esa concentración y multiplica el resultado en mL por 1.000 para obtener µL." },
    ],
    links: [
      { href: "/calculadora", label: "Calculadora de reconstitución" },
      { href: "/guias/como-reconstituir-un-vial", label: "Cómo reconstituir un vial" },
    ],
  },
  {
    slug: "como-elegir-un-proveedor",
    title: "Cómo elegir un proveedor de péptidos en Chile",
    kicker: "Compra",
    minutes: 4,
    updated: UPDATED,
    description:
      "Qué revisar antes de comprar péptidos de investigación en Chile: certificados por lote, contacto real, pago trazable, despacho con seguimiento y avisos legales.",
    body: [
      { p: "Hay muchas tiendas de péptidos y no todas trabajan igual. Estos son los puntos que vale la pena revisar antes de comprar, en cualquier proveedor, incluido nosotros." },
      { h: "Lista de verificación" },
      { dl: [
        ["Certificado por lote", "Que exista un COA para cada lote, con pureza, identidad por masa y un código para verificarlo con el laboratorio."],
        ["Información clara del producto", "Nombre real de la molécula, presentación en miligramos y formato. Desconfía de nombres en clave que ocultan qué es."],
        ["Contacto real", "Correo o WhatsApp que responde, y datos de quien vende."],
        ["Pago trazable", "Transferencia a una cuenta a nombre de la empresa o persona que vende, o una pasarela de pago conocida."],
        ["Despacho con seguimiento", "Un número de seguimiento y plazos claros por región."],
        ["Aviso de uso", "Un proveedor serio declara que el material es solo para investigación y no hace promesas de efectos en personas."],
      ] },
      { h: "Señales de alerta" },
      { ul: [
        "Promesas de resultados, dosis recomendadas o testimonios de uso personal.",
        "Precios muy por debajo del resto sin certificados que los respalden.",
        "Pago solo a cuentas de terceros o en criptomonedas sin explicación.",
        "Certificados genéricos sin lote ni fecha.",
      ] },
    ],
    faqs: [
      { q: "¿Qué debe tener un proveedor confiable de péptidos?", a: "Certificados por lote verificables, información clara de cada producto, contacto real, pago trazable y despacho con seguimiento." },
      { q: "¿Es una mala señal que una tienda recomiende dosis?", a: "Sí. El material de investigación no está aprobado para uso humano, y un proveedor serio no indica dosis ni promete efectos." },
    ],
    links: [
      { href: "/guias/como-leer-un-coa", label: "Cómo leer un certificado de análisis" },
      { href: "/envios", label: "Envíos y devoluciones" },
    ],
  },
];

export const guideBySlug = (slug: string) => guides.find((g) => g.slug === slug);
