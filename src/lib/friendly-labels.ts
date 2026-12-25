import type { FoundationModuleId } from "@/schemas/curriculum.schema.ts";

export interface FriendlyTopicMeta {
  readonly titleEs: string;
  readonly summaryEs: string;
}

const FRIENDLY_DAY_META: Readonly<Record<number, FriendlyTopicMeta>> = {
  1: {
    titleEs: "Frases complejas y lectura con intención",
    summaryEs: "Conecta ideas largas con claridad y detecta el sentido oculto en textos formales.",
  },
  2: {
    titleEs: "Situaciones hipotéticas y tono formal",
    summaryEs: "Expresa condiciones, escenarios imaginarios y condiciones estrictas en inglés.",
  },
  3: {
    titleEs: "Voz pasiva y textos bien enlazados",
    summaryEs: "Usa un tono objetivo y sigue el hilo lógico de textos y explicaciones largas.",
  },
  4: {
    titleEs: "Énfasis formal y equilibrio en las frases",
    summaryEs: "Destaca ideas al inicio de la oración y mantén simetría al enumerar o contrastar.",
  },
  5: {
    titleEs: "Deducciones en pasado y sugerencias formales",
    summaryEs: "Habla de lo que pudo haber pasado y da recomendaciones con estilo universitario.",
  },
  6: {
    titleEs: "Frases más concisas y opiniones matizadas",
    summaryEs: "Acorta ideas sin perder claridad y expresa argumentos con mesura.",
  },
  7: {
    titleEs: "Expresiones frecuentes y cantidades exactas",
    summaryEs: "Elige la preposición correcta y distingue matices al hablar de cantidades.",
  },
  8: {
    titleEs: "Primer simulacro completo (80 min)",
    summaryEs: "Mide tu avance real en las 5 secciones y detecta qué te conviene reforzar.",
  },
  9: {
    titleEs: "Comparaciones, causas y contrastes",
    summaryEs: "Une causas, consecuencias y puntos de vista opuestos con fluidez.",
  },
  10: {
    titleEs: "Palabras parecidas y tiempos en orden",
    summaryEs: "Evita confusiones de vocabulario similar y mantén coherencia al narrar.",
  },
  11: {
    titleEs: "Cómo destacar ideas clave sin repetir",
    summaryEs: "Pon el foco en la información más importante y evita repeticiones innecesarias.",
  },
  12: {
    titleEs: "Práctica a ritmo real de examen",
    summaryEs: "Entrena la velocidad en cada sección y mantén la concentración sin pausas.",
  },
  13: {
    titleEs: "Errores sutiles y temas de opinión",
    summaryEs: "Reconoce trampas frecuentes y defiende posturas en temas complejos.",
  },
  14: {
    titleEs: "Simulacro final completo (80 min)",
    summaryEs: "Ensayo general completo antes de presentar tu examen oficial.",
  },
  15: {
    titleEs: "Repaso ligero para el día del examen",
    summaryEs: "Repasa las reglas más útiles, revisa tu ortografía y llega con calma.",
  },
};

const FRIENDLY_FOUNDATION_META: Readonly<Record<FoundationModuleId, FriendlyTopicMeta>> = {
  "a1-core-structures": {
    titleEs: "Orden de las frases y presente básico",
    summaryEs: "Sujeto, verbo, uso de ser/estar vs. tener y hábitos diarios.",
  },
  "a1-nouns-articles-quantifiers": {
    titleEs: "Artículos, cantidades y preposiciones",
    summaryEs: "Cuándo usar a/an/the, sustantivos incontables y lugar o tiempo.",
  },
  "a2-past-future-narration": {
    titleEs: "Cómo hablar del pasado y del futuro",
    summaryEs: "Verbos regulares e irregulares, historias pasadas y planes futuros.",
  },
  "a2-modals-comparisons": {
    titleEs: "Comparaciones y verbos de habilidad o consejo",
    summaryEs: "Cómo comparar con claridad y expresar obligación, permiso o sugerencia.",
  },
  "b1-perfect-tenses-passive": {
    titleEs: "Experiencias pasadas y voz pasiva",
    summaryEs: "Conectar el pasado con el presente y enfocar las frases en la acción.",
  },
  "b1-conditionals-relatives-connectors": {
    titleEs: "Condicionales, preguntas indirectas y conectores",
    summaryEs: "Unir ideas con naturalidad y formular preguntas en tono cortés.",
  },
};

export function getFriendlyDayMeta(
  dayNumber: number,
  fallbackTitle: string,
  fallbackSummary: string,
): FriendlyTopicMeta {
  return (
    FRIENDLY_DAY_META[dayNumber] ?? {
      titleEs: fallbackTitle,
      summaryEs: fallbackSummary,
    }
  );
}

export function getFriendlyFoundationMeta(
  moduleId: FoundationModuleId,
  fallbackTitle: string,
  fallbackSummary: string,
): FriendlyTopicMeta {
  return (
    FRIENDLY_FOUNDATION_META[moduleId] ?? {
      titleEs: fallbackTitle,
      summaryEs: fallbackSummary,
    }
  );
}
