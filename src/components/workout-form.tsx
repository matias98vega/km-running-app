import { Field } from '@/components/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ACTIVITY_TYPES, activityOf } from '@/lib/helpers';
import { activityIcon } from '@/lib/icons';
import type { WorkoutFields } from '@/lib/types';
import { cn } from '@/lib/utils';

export type WorkoutDraft = WorkoutFields & { title: string };

export const emptyWorkout = (): WorkoutDraft => ({ title: '', type: 'rodaje', distance_km: null, duration_min: null, intensity: null, notes: null });

const num = (v: string) => {
  const clean = v.replace(',', '.').replace(/[^\d.]/g, '');
  return clean === '' ? null : Number(clean);
};
const txt = (v: string) => (v.trim() === '' ? null : v);

/** Campos de una actividad (plan o plantilla). Controlado: el diálogo guarda el estado. */
export function WorkoutFieldsForm({ value, onChange, titleLabel = 'Título' }: { value: WorkoutDraft; onChange: (w: WorkoutDraft) => void; titleLabel?: string }) {
  const set = <K extends keyof WorkoutDraft>(k: K, v: WorkoutDraft[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="flex flex-col gap-4">
      <Field label="Tipo">
        <Select value={value.type} onValueChange={(v) => set('type', v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACTIVITY_TYPES.map((t) => {
              const Icon = activityIcon(t.value);
              return (
                <SelectItem key={t.value} value={t.value}>
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{t.label}</span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </Field>
      <Field label={titleLabel} htmlFor="w-title">
        <Input id="w-title" value={value.title} placeholder={activityOf(value.type).label} onChange={(e) => set('title', e.target.value)} />
      </Field>
      {value.type !== 'descanso' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Distancia (km)" htmlFor="w-km">
              <Input id="w-km" inputMode="decimal" placeholder="10" value={value.distance_km ?? ''} onChange={(e) => set('distance_km', num(e.target.value))} />
            </Field>
            <Field label="Duración (min)" htmlFor="w-min">
              <Input id="w-min" inputMode="numeric" placeholder="45" value={value.duration_min ?? ''} onChange={(e) => set('duration_min', num(e.target.value))} />
            </Field>
          </div>
          <Field label="Intensidad o ritmo" hint="Por ejemplo: Z2, ritmo 5:00, RPE 7" htmlFor="w-int">
            <Input id="w-int" value={value.intensity ?? ''} onChange={(e) => set('intensity', txt(e.target.value))} />
          </Field>
        </>
      )}
      <Field label="Indicaciones" htmlFor="w-notes">
        <Textarea id="w-notes" rows={3} placeholder="2 km de calentamiento, 6×1000 con 2' de pausa, 1 km suave" value={value.notes ?? ''} onChange={(e) => set('notes', txt(e.target.value))} />
      </Field>
    </div>
  );
}

/** Ícono redondo de la actividad, para listas. */
export function ActivityBadge({ type, className }: { type: string; className?: string }) {
  const Icon = activityIcon(type);
  return (
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground', className)}>
      <Icon className="size-4" />
    </span>
  );
}
