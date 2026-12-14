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
  { value: 'rodaje', label: 'Rodaje', emoji: '🏃' },
  { value: 'fondo', label: 'Fondo largo', emoji: '🛣️' },
  { value: 'pasadas', label: 'Pasadas / series', emoji: '⚡' },
  { value: 'tempo', label: 'Tempo / umbral', emoji: '🔥' },
  { value: 'cuestas', label: 'Cuestas', emoji: '⛰️' },
  { value: 'bici', label: 'Bici', emoji: '🚴' },
  { value: 'natacion', label: 'Natación', emoji: '🏊' },
  { value: 'fuerza', label: 'Fuerza / gimnasio', emoji: '🏋️' },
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

// ───────── Ajustes del entrenador (en el dispositivo) ─────────
export type Theme = 'system' | 'light' | 'dark';
export interface Settings {
  theme: Theme;
  coachName: string;
  countryCode: string;
  greeting: string;
  closing: string;
}
const SETTINGS_KEY = 'km-running-settings';
export const defaultSettings: Settings = {
  theme: 'system',
  coachName: '',
  countryCode: '598',
  greeting: '¡Hola {nombre}! 👋 Te paso tu plan de la semana del {semana}:',
  closing: '¡Vamos con todo! 💪 Cualquier duda me escribís.',
};
export function getSettings(): Settings {
  try {
    return { ...defaultSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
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

export function buildPlanMessage(opts: {
  athlete: Athlete;
  weekStart: string;
  items: PlanItem[];
  planNotes: string | null;
  goal: Goal | undefined;
  settings: Settings;
  /** Sumar las indicaciones fijas del alumno (athlete_notes). */
  withAthleteNotes?: boolean;
  /** Si el alumno tiene cuenta, link a la app al final. */
  appUrl?: string | null;
}) {
  const { athlete, weekStart, items, planNotes, goal, settings, withAthleteNotes, appUrl } = opts;
  const firstName = athlete.name.trim().split(/\s+/)[0];
  const fill = (t: string) => t.replace(/\{nombre\}/g, firstName).replace(/\{semana\}/g, weekLabel(weekStart));
  const lines: string[] = [fill(settings.greeting), ''];

  for (let day = 0; day < 7; day++) {
    const date = fromISO(addDays(weekStart, day));
    const dayItems = items.filter((i) => i.day === day).sort((a, b) => a.position - b.position);
    lines.push(`*${DAYS[day]} ${date.getDate()}*`);
    if (dayItems.length === 0) {
      lines.push('😴 Descanso');
    } else {
      for (const it of dayItems) {
        const sum = workoutSummary(it);
        lines.push(`${activityOf(it.type).emoji} ${it.title}${sum ? ` — ${sum}` : ''}`);
        if (it.notes) lines.push(`   _${it.notes.trim()}_`);
      }
    }
    lines.push('');
  }

  if (planNotes?.trim()) lines.push(`📌 ${planNotes.trim()}`, '');
  if (withAthleteNotes && athlete.athlete_notes?.trim()) lines.push(`📝 ${athlete.athlete_notes.trim()}`, '');
  if (goal?.date) lines.push(`🎯 ${goal.name}${goal.target ? ` (${goal.target})` : ''}: ${countdown(goal.date)}`, '');
  if (settings.closing.trim()) lines.push(fill(settings.closing));
  if (settings.coachName.trim()) lines.push(`— ${settings.coachName.trim()}`);
  if (appUrl) lines.push('', `📲 También lo ves en la app: ${appUrl}`);
  return lines.join('\n').trim();
}

export const waLink = (number: string | null, text: string) =>
  `https://wa.me/${number ?? ''}?text=${encodeURIComponent(text)}`;

/** Próximo objetivo no cumplido con fecha >= hoy. */
export const nextGoal = (goals: Goal[], athleteId: string) =>
  goals
    .filter((g) => g.athlete_id === athleteId && !g.done && g.date && daysUntil(g.date) >= 0)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
