import { mentions } from './parse';
import type { Athlete, Goal, PlanItem, Sport, WeekPlan, WorkoutFields } from './types';

// ───────── Fechas (todas en hora local, formato YYYY-MM-DD) ─────────
export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const DAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const mondayOf = (d = new Date()) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return toISO(x);
};
export const shortDate = (iso: string) => {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const weekLabel = (weekStart: string) => {
  const a = fromISO(weekStart);
  const b = fromISO(addDays(weekStart, 6));
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} al ${b.getDate()} de ${MONTHS_LONG[b.getMonth()]}`
    : `${a.getDate()} de ${MONTHS_LONG[a.getMonth()]} al ${b.getDate()} de ${MONTHS_LONG[b.getMonth()]}`;
};
export const daysUntil = (iso: string) =>
  Math.round((fromISO(iso).getTime() - fromISO(toISO(new Date())).getTime()) / 86400000);
export const countdown = (iso: string) => {
  const n = daysUntil(iso);
  if (n === 0) return 'es hoy';
  if (n === 1) return 'mañana';
  if (n < 0) return `hace ${-n} días`;
  if (n < 21) return `faltan ${n} días`;
  return `faltan ${Math.round(n / 7)} semanas`;
};

// ───────── Deportes y tipos de actividad ─────────
export const SPORTS: { value: Sport; label: string; emoji: string }[] = [
  { value: 'running', label: 'Running', emoji: '🏃' },
  { value: 'ciclismo', label: 'Ciclismo', emoji: '🚴' },
  { value: 'triatlon', label: 'Triatlón', emoji: '🏊' },
  { value: 'natacion', label: 'Natación', emoji: '🏊' },
  { value: 'otro', label: 'Otro', emoji: '💪' },
];
export const sportOf = (s: string) => SPORTS.find((x) => x.value === s) ?? SPORTS[4];

export const ACTIVITY_TYPES = [
  { value: 'rodaje', label: 'Running', emoji: '🏃' },
  { value: 'fondo', label: 'Fondo largo', emoji: '🛣️' },
  { value: 'pasadas', label: 'Pasadas / series', emoji: '⚡' },
  { value: 'tempo', label: 'Tempo / umbral', emoji: '🔥' },
  { value: 'cuestas', label: 'Cuestas', emoji: '⛰️' },
  { value: 'trail', label: 'Trail', emoji: '🌲' },
  { value: 'clase', label: 'Clase KM (grupal)', emoji: '👟' },
  { value: 'bici', label: 'Bici', emoji: '🚴' },
  { value: 'natacion', label: 'Natación', emoji: '🏊' },
  { value: 'fuerza', label: 'Sala / gimnasio', emoji: '🏋️' },
  { value: 'movilidad', label: 'Movilidad / elongación', emoji: '🧘' },
  { value: 'competencia', label: 'Competencia', emoji: '🏅' },
  { value: 'descanso', label: 'Descanso', emoji: '😴' },
  { value: 'otro', label: 'Otro', emoji: '📝' },
];
export const activityOf = (t: string) => ACTIVITY_TYPES.find((x) => x.value === t) ?? ACTIVITY_TYPES[ACTIVITY_TYPES.length - 1];

export const workoutSummary = (w: WorkoutFields) =>
  [
    w.distance_km ? `${String(w.distance_km).replace('.', ',')} km` : null,
    w.duration_min ? (w.duration_min >= 60 ? `${Math.floor(w.duration_min / 60)}h${w.duration_min % 60 ? String(w.duration_min % 60).padStart(2, '0') : ''}` : `${w.duration_min} min`) : null,
    w.intensity,
  ]
    .filter(Boolean)
    .join(' · ');

// ───────── Estado del plan semanal ─────────
export type PlanStatus = 'none' | 'draft' | 'sent';
export const planStatus = (plan: WeekPlan | undefined, itemCount: number): PlanStatus =>
  !plan || itemCount === 0 ? 'none' : plan.sent_at ? 'sent' : 'draft';

// ───────── Lo que cuenta el alumno ─────────
/** Campos del reporte vacíos, para crear actividades nuevas. */
export const NO_REPORT = { completed: null, feedback: null, feeling: null, skip_reason: null, done_km: null, done_min: null, reported_at: null } as const;
export const FEELINGS = [
  { value: 1, emoji: '😫', label: 'Muy duro' },
  { value: 2, emoji: '😓', label: 'Duro' },
  { value: 3, emoji: '🙂', label: 'Normal' },
  { value: 4, emoji: '😀', label: 'Bien' },
  { value: 5, emoji: '🤩', label: 'Genial' },
];
export const feelingOf = (v: number | null) => FEELINGS.find((f) => f.value === v);
export const SKIP_REASONS = ['Lesión o dolor', 'Cansancio', 'Enfermedad', 'Trabajo o estudio', 'Clima', 'Otro'];

// ───────── Ajustes del entrenador (en el dispositivo) ─────────
export type Theme = 'system' | 'light' | 'dark';
/** simple: como escribe el entrenador ("Martes 60' de bici ritmo medio"); detallado: con fecha, emoji y km por día. */
export type MessageStyle = 'simple' | 'detallado';
export interface Settings {
  theme: Theme;
  coachName: string;
  countryCode: string;
  /** Saludo con el que arranca la charla; en cada envío se puede cambiar. */
  greeting: string;
  /** Frase justo antes de los días. */
  intro: string;
  /** Despedidas posibles, una por línea; al enviar se elige una. */
  closing: string;
  style: MessageStyle;
}
const SETTINGS_KEY = 'km-running-settings';
export const defaultSettings: Settings = {
  theme: 'system',
  coachName: '',
  countryCode: '598',
  greeting: 'Buen día {nombre}!! 😊\n¿Cómo estás hoy?',
  intro: 'Vamos con tu planificación semanal 💪',
  closing: 'Buena semana 🥳🔥💪\nNos vemos mañana 😊💪\nVamoooo 🤗🥳💪',
  style: 'simple',
};
/** Textos por defecto de versiones anteriores: si siguen así, se cambian por los nuevos. */
export const OLD_DEFAULTS = {
  greeting: '¡Hola {nombre}! 👋 Te paso tu plan de la semana del {semana}:',
  closing: '¡Vamos con todo! 💪 Cualquier duda me escribís.',
};
export const closingOptions = (s: Settings) =>
  s.closing
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
export function getSettings(): Settings {
  try {
    const s: Settings = { ...defaultSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
    if (s.greeting === OLD_DEFAULTS.greeting) s.greeting = defaultSettings.greeting;
    if (s.closing === OLD_DEFAULTS.closing) s.closing = defaultSettings.closing;
    return s;
  } catch {
    return defaultSettings;
  }
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignorar */
  }
  applyTheme(s.theme);
}

/** Modo oscuro con la clase .dark, como en la app de la academia. */
export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

// ───────── WhatsApp ─────────
/** Convierte "099 123 456" en "59899123456" para wa.me. */
export function waNumber(phone: string | null, countryCode: string) {
  if (!phone) return null;
  let d = phone.replace(/\D/g, '');
  if (!d) return null;
  if (phone.trim().startsWith('+')) return d;
  if (d.startsWith('00')) return d.slice(2);
  if (countryCode && d.startsWith(countryCode) && d.length > 9) return d;
  if (d.startsWith('0')) d = d.slice(1);
  return countryCode + d;
}

/** Reemplaza {nombre} y {semana} en los textos de los ajustes. */
export const fillGreeting = (t: string, athleteName: string, weekStart: string) =>
  t.replace(/\{nombre\}/g, athleteName.trim().split(/\s+/)[0]).replace(/\{semana\}/g, weekLabel(weekStart));

const lowerFirst = (t: string) => (/^\p{Lu}\p{Ll}/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

/** Una actividad como la escribe el entrenador: el texto y, si no lo dice ya, km, minutos e intensidad. */
export function itemText(it: PlanItem) {
  return [lowerFirst(it.title.trim().replace(/[ \t]+/g, ' ')), ...unsaid(it, (m) => `${m}'`)].join(', ');
}

/** Resumen para las tarjetas: solo lo que el título o las indicaciones no dicen ya. */
export const extraSummary = (it: PlanItem) => unsaid(it, (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`)).join(' · ');

/** Km, minutos e intensidad que el texto de la actividad todavía no dice. */
function unsaid(it: PlanItem, minutes: (m: number) => string) {
  const said = mentions(`${it.title} ${it.notes ?? ''}`, it);
  return [
    it.distance_km && !said.km ? `${String(it.distance_km).replace('.', ',')} km` : null,
    it.duration_min && !said.min ? minutes(it.duration_min) : null,
    it.intensity && !said.intensity ? it.intensity : null,
  ].filter((x): x is string => !!x);
}

const sorted = (items: PlanItem[], day: number) => items.filter((i) => i.day === day).sort((a, b) => a.position - b.position);

const capFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Punto final, salvo que ya termine en signo o en emoji. */
const withPeriod = (t: string) => (/[.!?…:;,)]$|\p{Extended_Pictographic}\uFE0F?$/u.test(t) ? t : `${t}.`);

/** Días al estilo del entrenador: "- *Martes*: 60' de bici ritmo medio." Lo que ya pasó, en pasado: "- *Lunes*: Tenías natación." */
function simpleDay(name: string, dayItems: PlanItem[], past: boolean): string[] {
  const parts = dayItems.length ? dayItems.map(itemText) : ['descanso'];
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
  const notes = dayItems.map((i) => i.notes?.trim()).filter((n): n is string => !!n);
  return [`- *${name}*: ${withPeriod(capFirst(`${past ? 'tenías ' : ''}${joined}`))}`, ...notes.flatMap((n) => n.split('\n').map((l) => `   ${l.trim().replace(/[ \t]+/g, ' ')}`))];
}

function detailedDay(label: string, dayItems: PlanItem[]): string[] {
  const out = [`*${label}*`];
  if (dayItems.length === 0) out.push('😴 Descanso');
  for (const it of dayItems) {
    const sum = unsaid(it, (m) => `${m} min`).join(' · ');
    out.push(`${activityOf(it.type).emoji} ${it.title}${sum ? ` — ${sum}` : ''}`);
    if (it.notes) out.push(`   _${it.notes.trim()}_`);
  }
  return out;
}

export function buildPlanMessage(opts: {
  athlete: Athlete;
  weekStart: string;
  items: PlanItem[];
  planNotes: string | null;
  goal: Goal | undefined;
  settings: Settings;
  /** Saludo y charla de este envío. Si no viene, el saludo de los ajustes. */
  chat?: string;
  /** Despedida elegida. Si no viene, la primera de los ajustes. */
  closing?: string;
  /** Actividades del lunes siguiente: el entrenador manda de lunes a lunes. */
  nextMonday?: PlanItem[] | null;
  /** Sumar las indicaciones fijas del alumno (athlete_notes). */
  withAthleteNotes?: boolean;
  /** Si el alumno tiene cuenta, link a la app al final. */
  appUrl?: string | null;
  /** Hoy (YYYY-MM-DD), para escribir en pasado los días que ya pasaron. */
  today?: string;
}) {
  const { athlete, weekStart, items, planNotes, goal, settings, withAthleteNotes, appUrl, nextMonday } = opts;
  const fill = (t: string) => fillGreeting(t, athlete.name, weekStart);
  const simple = settings.style !== 'detallado';
  const today = opts.today ?? toISO(new Date());
  const lines: string[] = [];
  const block = (...ls: string[]) => {
    const clean = ls.filter((l) => l.trim());
    if (clean.length) lines.push(...clean, '');
  };

  block(opts.chat ?? fill(settings.greeting));
  if (settings.intro.trim()) lines.push(fill(settings.intro.trim()));
  if (settings.intro.trim()) lines.push('');

  for (let day = 0; day < 7; day++) {
    const iso = addDays(weekStart, day);
    if (simple) lines.push(...simpleDay(DAYS[day], sorted(items, day), iso < today));
    else lines.push(...detailedDay(`${DAYS[day]} ${fromISO(iso).getDate()}`, sorted(items, day)), '');
  }
  if (nextMonday?.length) {
    const next = sorted(nextMonday, 0);
    if (simple) lines.push(...simpleDay('Lunes', next, false));
    else lines.push(...detailedDay(`Lunes ${fromISO(addDays(weekStart, 7)).getDate()}`, next), '');
  }
  if (simple) lines.push('');

  block(planNotes?.trim() ? (simple ? planNotes.trim() : `📌 ${planNotes.trim()}`) : '');
  block(withAthleteNotes && athlete.athlete_notes?.trim() ? (simple ? athlete.athlete_notes.trim() : `📝 ${athlete.athlete_notes.trim()}`) : '');
  if (goal?.date) block(simple ? `🎯 ${goal.name}${goal.target ? ` (${goal.target})` : ''}: ${countdown(goal.date).toLowerCase()}` : `🎯 ${goal.name}${goal.target ? ` (${goal.target})` : ''}: ${countdown(goal.date)}`);
  const closing = opts.closing ?? closingOptions(settings)[0] ?? '';
  block(fill(closing), settings.coachName.trim() ? `— ${settings.coachName.trim()}` : '');
  if (appUrl) block(`📲 También lo ves en la app: ${appUrl}`);
  return lines.join('\n').trim();
}

export const waLink = (number: string | null, text: string) =>
  `https://wa.me/${number ?? ''}?text=${encodeURIComponent(text)}`;

/** Próximo objetivo no cumplido con fecha >= hoy. */
export const nextGoal = (goals: Goal[], athleteId: string) =>
  goals
    .filter((g) => g.athlete_id === athleteId && !g.done && g.date && daysUntil(g.date) >= 0)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
