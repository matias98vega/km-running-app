import * as React from 'react';
import { toast } from 'sonner';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { db } from '@/lib/db';
import { SPORTS } from '@/lib/helpers';
import { sportIcon } from '@/lib/icons';
import type { Athlete, Sport } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

type Draft = Pick<Athlete, 'name' | 'phone' | 'sport' | 'level' | 'notes' | 'athlete_notes' | 'active'>;
const EMPTY: Draft = { name: '', phone: null, sport: 'running', level: null, notes: null, athlete_notes: null, active: true };
const txt = (v: string) => (v.trim() === '' ? null : v);

/** Alta y edición de un alumno. */
export function AthleteDialog({ open, onOpenChange, athlete, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; athlete?: Athlete; onSaved: (a: Athlete) => void }) {
  const [a, setA] = React.useState<Draft>(EMPTY);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (open) setA(athlete ? { name: athlete.name, phone: athlete.phone, sport: athlete.sport, level: athlete.level, notes: athlete.notes, athlete_notes: athlete.athlete_notes, active: athlete.active } : EMPTY);
  }, [open, athlete]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setA((p) => ({ ...p, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!a.name.trim()) return;
    setBusy(true);
    try {
      const draft = { ...a, name: a.name.trim() };
      const saved = athlete ? await db.update('athletes', athlete.id, draft) : (await db.insert('athletes', [{ ...draft, user_id: null, invite_code: null, invited_at: null }]))[0];
      toast.success(athlete ? 'Cambios guardados' : `${saved.name} quedó agregado`);
      // primero se cierra y después se avisa, así la pantalla puede navegar a la ficha
      onOpenChange(false);
      onSaved(saved);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={save} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{athlete ? 'Editar alumno' : 'Nuevo alumno'}</DialogTitle>
            <DialogDescription>El celular se usa para mandarle el plan por WhatsApp.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field label="Nombre y apellido" htmlFor="a-name">
              <Input id="a-name" required autoFocus={!athlete} value={a.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Celular" hint="Ej.: 099 123 456. Si es de otro país, empezá con + y el código." htmlFor="a-phone">
              <Input id="a-phone" type="tel" inputMode="tel" value={a.phone ?? ''} onChange={(e) => set('phone', txt(e.target.value.replace(/[^\d+ ]/g, '')))} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Deporte">
                <Select value={a.sport} onValueChange={(v) => set('sport', v as Sport)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPORTS.map((s) => {
                      const Icon = sportIcon(s.value);
                      return (
                        <SelectItem key={s.value} value={s.value}>
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon className="size-4 shrink-0 text-muted-foreground" />
                            <span className="truncate">{s.label}</span>
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Nivel">
                <Select value={a.level ?? 'none'} onValueChange={(v) => set('level', v === 'none' ? null : v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin indicar</SelectItem>
                    <SelectItem value="principiante">Principiante</SelectItem>
                    <SelectItem value="intermedio">Intermedio</SelectItem>
                    <SelectItem value="avanzado">Avanzado</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Notas internas" hint="Solo las ves vos: lesiones, días que puede entrenar, horarios…" htmlFor="a-notes">
              <Textarea id="a-notes" rows={3} value={a.notes ?? ''} onChange={(e) => set('notes', txt(e.target.value))} />
            </Field>
            <Field label="Indicaciones para el alumno" hint="Las ve en la app y podés sumarlas al mensaje: hidratación, ritmos, recordatorios…" htmlFor="a-anotes">
              <Textarea id="a-anotes" rows={3} value={a.athlete_notes ?? ''} onChange={(e) => set('athlete_notes', txt(e.target.value))} />
            </Field>
            {athlete && (
              <label className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">Alumno activo</span>
                  <span className="text-xs text-muted-foreground">Si no está activo, no aparece en la semana.</span>
                </span>
                <Switch checked={a.active} onCheckedChange={(v) => set('active', v)} />
              </label>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || !a.name.trim()}>
              {athlete ? 'Guardar' : 'Agregar alumno'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
