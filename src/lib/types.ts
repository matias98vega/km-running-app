export type Sport = 'running' | 'ciclismo' | 'triatlon' | 'natacion' | 'otro';

export interface Athlete {
  id: string;
  name: string;
  phone: string | null;
  sport: Sport;
  level: string | null;
  notes: string | null;
  active: boolean;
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
  completed: boolean | null;
  feedback: string | null;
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
