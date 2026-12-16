import {
  ActivityIcon,
  BikeIcon,
  DumbbellIcon,
  FlameIcon,
  FootprintsIcon,
  MedalIcon,
  MoonIcon,
  MountainIcon,
  NotebookPenIcon,
  PersonStandingIcon,
  RouteIcon,
  TreePineIcon,
  TrophyIcon,
  UsersIcon,
  WavesIcon,
  ZapIcon,
  type LucideIcon,
} from 'lucide-react';

/** Íconos de la interfaz. En el mensaje de WhatsApp se usan los emojis de helpers.ts. */
const ACTIVITY: Record<string, LucideIcon> = {
  rodaje: FootprintsIcon,
  fondo: RouteIcon,
  pasadas: ZapIcon,
  tempo: FlameIcon,
  cuestas: MountainIcon,
  trail: TreePineIcon,
  clase: UsersIcon,
  bici: BikeIcon,
  natacion: WavesIcon,
  fuerza: DumbbellIcon,
  movilidad: PersonStandingIcon,
  competencia: MedalIcon,
  descanso: MoonIcon,
  otro: NotebookPenIcon,
};
export const activityIcon = (t: string) => ACTIVITY[t] ?? NotebookPenIcon;

const SPORT: Record<string, LucideIcon> = {
  running: FootprintsIcon,
  ciclismo: BikeIcon,
  triatlon: TrophyIcon,
  natacion: WavesIcon,
  otro: ActivityIcon,
};
export const sportIcon = (s: string) => SPORT[s] ?? ActivityIcon;
