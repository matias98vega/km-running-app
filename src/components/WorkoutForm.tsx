import { useState } from 'react';
import { ACTIVITY_TYPES, activityOf } from '../lib/helpers';
import type { WorkoutFields } from '../lib/types';
import { Button, Field, Input, Select, Textarea } from './ui';

export type WorkoutDraft = WorkoutFields & { title: string };

export const emptyWorkout = (): WorkoutDraft => ({
  title: '',
  type: 'rodaje',
  distance_km: null,
  duration_min: null,
  intensity: null,
  notes: null,
});

const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
const txt = (v: string) => (v.trim() === '' ? null : v);

export function WorkoutForm({
  initial,
  titleLabel = 'Título',
  submitLabel = 'Guardar',
  onSubmit,
  onDelete,
  onChange,
}: {
  initial: WorkoutDraft;
  titleLabel?: string;
  submitLabel?: string;
  onSubmit: (w: WorkoutDraft) => void | Promise<void>;
  onDelete?: () => void;
  onChange?: (w: WorkoutDraft) => void;
}) {
  const [w, setW] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof WorkoutDraft>(k: K, v: WorkoutDraft[K]) => {
    const next = { ...w, [k]: v };
    setW(next);
    onChange?.(next);
  };

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await onSubmit({ ...w, title: w.title.trim() || activityOf(w.type).label });
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Tipo">
        <Select value={w.type} onChange={(e) => set('type', e.target.value)}>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.emoji} {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={titleLabel}>
        <Input value={w.title} placeholder={activityOf(w.type).label} onChange={(e) => set('title', e.target.value)} />
      </Field>
      {w.type !== 'descanso' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Distancia (km)">
              <Input inputMode="decimal" value={w.distance_km ?? ''} onChange={(e) => set('distance_km', num(e.target.value))} placeholder="10" />
            </Field>
            <Field label="Duración (min)">
              <Input inputMode="numeric" value={w.duration_min ?? ''} onChange={(e) => set('duration_min', num(e.target.value))} placeholder="45" />
            </Field>
          </div>
          <Field label="Intensidad / ritmo" hint="Ej.: Z2, ritmo 5:00, RPE 7">
            <Input value={w.intensity ?? ''} onChange={(e) => set('intensity', txt(e.target.value))} />
          </Field>
        </>
      )}
      <Field label="Indicaciones">
        <Textarea value={w.notes ?? ''} onChange={(e) => set('notes', txt(e.target.value))} placeholder="Ej.: 2 km de calentamiento, 6×1000 con 2' de pausa, 1 km suave" />
      </Field>
      <div className="flex gap-2 pt-2">
        {onDelete && (
          <Button type="button" variant="danger" onClick={onDelete}>
            Borrar
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
