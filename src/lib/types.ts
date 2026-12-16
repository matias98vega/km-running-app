export type Sport = 'running' | 'ciclismo' | 'triatlon' | 'natacion' | 'otro';

export interface Athlete {
  id: string;
  name: string;
  phone: string | null;
  sport: Sport;
  level: string | null;
  /** Notas internas: solo las ve el entrenador. */
  notes: string | null;
  /** Indicaciones que ve el alumno en su app (y opcionalmente en el mensaje). */
  athlete_notes: string | null;
  active: boolean;
  /** Cuenta del alumno en la app (null si todavía no entró). */
  user_id: string | null;
  /** Link de invitación pendiente. */
  invite_code: string | null;
  invited_at: string | null;
  created_at: string;
}

export interface Goal {
  id: string;
  athlete_id: string;
  name: string;
  date: string | null;
  target: string | null;
  notes: string | null;
  done: boolean;
  created_at: string;
}

export interface WorkoutFields {
  type: string;
  distance_km: number | null;
  duration_min: number | null;
  intensity: string | null;
  notes: string | null;
}

export interface WorkoutTemplate extends WorkoutFields {
  id: string;
  name: string;
  created_at: string;
}

export interface WeekPlan {
  id: string;
  athlete_id: string;
  week_start: string;
  notes: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface PlanItem extends WorkoutFields {
  id: string;
  plan_id: string;
  day: number;
  position: number;
  title: string;
  /** true = la hizo, false = no la hizo, null = el alumno todavía no dijo nada. */
  completed: boolean | null;
  feedback: string | null;
  /** 1 muy duro … 5 excelente (si la hizo). */
  feeling: number | null;
  /** Por qué no la hizo. */
  skip_reason: string | null;
  done_km: number | null;
  done_min: number | null;
  reported_at: string | null;
  created_at: string;
}

export interface TableMap {
  athletes: Athlete;
  goals: Goal;
  workout_templates: WorkoutTemplate;
  week_plans: WeekPlan;
  plan_items: PlanItem;
}
export type TableName = keyof TableMap;
