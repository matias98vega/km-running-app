// Entender lo que el entrenador escribe como en WhatsApp ("60' de bici ritmo medio"):
// tipo de actividad, km, minutos e intensidad. Todo es una sugerencia: en el formulario se puede cambiar.

/** Minúsculas y sin tildes, para comparar palabras. */
export const plain = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// El orden importa: gana la primera regla que coincide.
const RULES: [string, RegExp][] = [
  ['descanso', /^\s*(descanso|libre|off)\b/],
  ['competencia', /\b(triatlon|duatlon|acuatlon|maraton|competencia|carrera\b(?! a pie))/],
  ['natacion', /\b(natacion|nado|nadar|nata\b|pileta|piscina|swim)/],
  // "Martes km": la clase del grupo. "8 km" o "15k" son distancias, no la clase.
  ['clase', /\bclase\b|(?<![\d.,]\s*)\bkm\b/],
  ['bici', /\b(bici|spinning|rodillo|ciclismo|mtb|pedal)/],
  ['trail', /\btrail/],
  ['fuerza', /\b(sala|gim|gym|fuerza|pesas|circuitos?\b|abdominales|sentadillas|funcional|core\b|tren (superior|inferior))/],
  ['pasadas', /\b(pasadas|series|cambios?\s+de\s+ritmos?|fartlek|\d+\s*x\s*\d+)/],
  ['tempo', /\b(tempo|umbral)/],
  ['cuestas', /\b(cuestas?|subidas|desnivel)/],
  ['fondo', /\b(fondo|tirada larga)/],
  ['movilidad', /\b(estiramientos?|elongacion|movilidad|yoga)/],
  ['rodaje', /\b(trote|trotar|corrida|correr|running|rodaje|regenerativo)/],
];

const KM = /(\d+(?:[.,]\d+)?)\s*(?:k|km|kms|kilometros?)\b/;
// 60' o 60 min, pero no un ritmo como 4'30''
const MIN = /(?<![\d'´’])(\d+)\s*(?:['´’](?!\s*\d|['´’])|min\b|minutos\b)/;
const INTENSITY = [/\bz[1-5](?:\s*[-a]\s*z?[1-5])?\b/, /\britmo (?:muy )?(?:suave|medio|moderado|fuerte|intenso|rapido|competitivo|de carrera)\b/, /\bcarga (?:baja|media|normal|alta)\b/, /\b\d{2,3}\s*ppm\b/];

/** Tipo de actividad según las palabras del texto. */
export function detectType(text: string): string {
  const t = plain(text);
  for (const [type, re] of RULES) if (re.test(t)) return type;
  // solo una distancia o un tiempo ("8k suaves", "60' suaves"): lo más común es correr
  return KM.test(t) || MIN.test(t) ? 'rodaje' : 'otro';
}

export const extractKm = (text: string) => {
  const m = plain(text).match(KM);
  return m ? Number(m[1].replace(',', '.')) : null;
};

export const extractMin = (text: string) => {
  const m = text.match(MIN);
  return m ? Number(m[1]) : null;
};

export function extractIntensity(text: string): string | null {
  for (const re of INTENSITY) {
    const m = text.match(new RegExp(re.source, 'i'));
    if (m) {
      const v = m[0].trim();
      return /^z/i.test(v) ? v.toUpperCase().replace(/\s+/g, '') : v.charAt(0).toUpperCase() + v.slice(1);
    }
  }
  return null;
}

/** Texto libre → título (primera línea) e indicaciones (el resto). */
export function splitText(text: string): { title: string; notes: string | null } {
  const lines = text.replace(/\r/g, '').split('\n');
  const title = (lines.shift() ?? '').trim();
  const notes = lines.join('\n').trim();
  return { title, notes: notes || null };
}

export const joinText = (title: string, notes: string | null) => (notes?.trim() ? `${title}\n${notes}` : title);

/** ¿El texto ya dice ese dato? Así el mensaje no repite "60' de bici — 60 min". */
export function mentions(text: string, w: { distance_km: number | null; duration_min: number | null; intensity: string | null }) {
  const t = plain(text);
  const num = (n: number) => String(n).replace('.', '[.,]');
  return {
    km: w.distance_km != null && new RegExp(`(^|[^\\d])${num(w.distance_km)}\\s*(k|km|kms|kilometros?)\\b`).test(t),
    min: w.duration_min != null && new RegExp(`(^|[^\\d])${w.duration_min}\\s*(['´’]|min)`).test(t),
    intensity: !!w.intensity && t.includes(plain(w.intensity)),
  };
}
