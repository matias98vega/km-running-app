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

// "8k", "3 km", "2kz3" (pegado a la zona)
const KM = /(\d+(?:[.,]\d+)?)\s*(?:kilometros?|kms|km|k)(?![a-y])/;
const KM_ALL = new RegExp(KM.source, 'g');
// distancia seguida de su intensidad: "3k z2", "1k a z3", "5k ritmo medio", "5k fuertes"
const ZONE = '(z[1-5](?:\\s*[-a]\\s*z?[1-5])?|ritmo (?:muy )?(?:suave|medio|moderado|fuerte|intenso|rapido|competitivo|de carrera)|suaves?|fuertes?|rapidos?|lentos?)';
const SEGMENT = new RegExp(KM.source + `\\s*(?:a |en )?${ZONE}(?![a-z])`, 'g');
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

const toNum = (v: string) => Number(v.replace(',', '.'));

/**
 * Distancia total. Con una sola distancia, esa. Si empieza con un total ("15k de running donde metés 5k…"), ese.
 * Si son tramos ("3k z2, 1k z3, 2k z3…"), la suma.
 */
export function extractKm(text: string): number | null {
  const t = plain(text);
  const all = [...t.matchAll(KM_ALL)];
  if (all.length === 0) return null;
  const first = all[0];
  if (all.length === 1 || /^\s*(de|en)\b/.test(t.slice(first.index! + first[0].length))) return toNum(first[1]);
  return Math.round(all.reduce((sum, m) => sum + toNum(m[1]), 0) * 10) / 10;
}

export interface Segment {
  km: number | null;
  intensity: string;
}

const niceIntensity = (v: string) => {
  const t = v.trim().replace(/\s+/g, ' ');
  return /^z/i.test(t) ? t.toUpperCase().replace(/\s+/g, '') : t.charAt(0).toUpperCase() + t.slice(1);
};

/** Tramos "km a tal intensidad", sumados por intensidad: "3k z2 1k z3 1k z2" → 4k Z2, 1k Z3. Solo si son tramos (no un total). */
export function extractSegments(text: string): Segment[] {
  const t = plain(text);
  const all = [...t.matchAll(KM_ALL)];
  if (all.length < 2 || /^\s*(de|en)\b/.test(t.slice(all[0].index! + all[0][0].length))) return [];
  const byIntensity = new Map<string, number>();
  for (const m of t.matchAll(SEGMENT)) {
    const key = niceIntensity(m[2].replace(/^(suave|fuerte|rapido|lento)s$/, '$1').replace(/^rapido$/, 'rápido'));
    byIntensity.set(key, (byIntensity.get(key) ?? 0) + toNum(m[1]));
  }
  return [...byIntensity].map(([intensity, km]) => ({ km: Math.round(km * 10) / 10, intensity }));
}

/** Tramos → texto de intensidad: "8k Z2 · 6k Z3". Con uno solo, solo la intensidad. */
export function formatSegments(segments: Segment[]): string | null {
  const ok = segments.filter((s) => s.intensity.trim());
  if (ok.length === 0) return null;
  if (ok.length === 1) return niceIntensity(ok[0].intensity);
  return ok.map((s) => (s.km ? `${String(s.km).replace('.', ',')}k ${s.intensity.trim()}` : s.intensity.trim())).join(' · ');
}

/** Al revés: "8k Z2 · 6k Z3" → tramos, para editarlos. Si no tiene ese formato, ninguno. */
export function parseSegments(intensity: string | null): Segment[] {
  if (!intensity?.includes(' · ')) return [];
  return intensity.split(' · ').map((part) => {
    const m = part.match(/^(\d+(?:[.,]\d+)?)k\s+(.+)$/);
    return m ? { km: toNum(m[1]), intensity: m[2] } : { km: null, intensity: part };
  });
}

export const extractMin = (text: string) => {
  const m = text.match(MIN);
  return m ? Number(m[1]) : null;
};

export function extractIntensity(text: string): string | null {
  const segs = extractSegments(text);
  if (segs.length > 0) return formatSegments(segs);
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

/**
 * ¿El texto ya habla de distancia, tiempo o intensidad? Entonces el mensaje no agrega esos datos
 * (no repite "60' de bici — 60 min" ni suma "14 km" a "3k z2, 1k z3…").
 */
export function mentions(text: string, w: { intensity: string | null }) {
  const t = plain(text);
  return {
    km: KM.test(t),
    min: MIN.test(text),
    intensity: (!!w.intensity && t.includes(plain(w.intensity))) || INTENSITY.some((re) => new RegExp(re.source, 'i').test(t)) || new RegExp(SEGMENT.source).test(t),
  };
}
