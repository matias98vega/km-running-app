import { useState } from 'react';
import { SPORTS } from '../lib/helpers';
import type { Athlete, Sport } from '../lib/types';
import { Button, Field, Input, Select, Textarea } from './ui';

export type AthleteDraft = Omit<Athlete, 'id' | 'created_at'>;
export const emptyAthlete = (): AthleteDraft => ({ name: '', phone: null, sport: 'running', level: null, notes: null, active: true });

export function AthleteForm({ initial, onSubmit, onDelete }: { initial: AthleteDraft; onSubmit: (a: AthleteDraft) => Promise<void>; onDelete?: () => void }) {
  const [a, setA] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof AthleteDraft>(k: K, v: AthleteDraft[K]) => setA((p) => ({ ...p, [k]: v }));
  const txt = (v: string) => (v.trim() === '' ? null : v);

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!a.name.trim()) return;
        setBusy(true);
        try {
          await onSubmit({ ...a, name: a.name.trim() });
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Nombre y apellido">
        <Input required autoFocus={!initial.name} value={a.name} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <Field label="Celular (WhatsApp)" hint="Ej.: 099 123 456. Si es de otro país, empezá con + y el código.">
        <Input type="tel" inputMode="tel" value={a.phone ?? ''} onChange={(e) => set('phone', txt(e.target.value))} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Deporte">
          <Select value={a.sport} onChange={(e) => set('sport', e.target.value as Sport)}>
            {SPORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.emoji} {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nivel">
          <Select value={a.level ?? ''} onChange={(e) => set('level', txt(e.target.value))}>
            <option value="">—</option>
            <option value="principiante">Principiante</option>
            <option value="intermedio">Intermedio</option>
            <option value="avanzado">Avanzado</option>
          </Select>
        </Field>
      </div>
      <Field label="Observaciones" hint="Lesiones, días disponibles, horarios…">
        <Textarea value={a.notes ?? ''} onChange={(e) => set('notes', txt(e.target.value))} />
      </Field>
      {onDelete && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-orange-600" checked={a.active} onChange={(e) => set('active', e.target.checked)} />
          Alumno activo (si lo desmarcás, no aparece en la semana)
        </label>
      )}
      <div className="flex gap-2 pt-2">
        {onDelete && (
          <Button type="button" variant="danger" onClick={onDelete}>
            Borrar
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={busy}>
          Guardar
        </Button>
      </div>
    </form>
  );
}
