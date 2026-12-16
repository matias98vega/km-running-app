import * as React from 'react';
import { toast } from 'sonner';
import { CheckCircle2Icon, CircleCheckBigIcon, CircleXIcon, XCircleIcon } from 'lucide-react';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { reportItem, type Report } from '@/lib/account';
import { FEELINGS, SKIP_REASONS, feelingOf } from '@/lib/helpers';
import type { PlanItem } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';

const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);

/** Lo que contó el alumno de una actividad, en una o dos líneas. */
export function ReportLine({ item, who }: { item: PlanItem; who: 'coach' | 'athlete' }) {
  if (item.completed == null) return null;
  const feeling = feelingOf(item.feeling);
  const parts = item.completed
    ? [feeling && `${feeling.emoji} ${feeling.label}`, item.done_km && `${String(item.done_km).replace('.', ',')} km`, item.done_min && minutes(item.done_min)]
    : [item.skip_reason];
  return (
    <span className="mt-1 flex min-w-0 flex-col gap-0.5 text-xs">
      <span className={cn('flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 font-medium', item.completed ? 'text-success' : 'text-destructive')}>
        {item.completed ? <CheckCircle2Icon className="size-3.5 shrink-0" /> : <XCircleIcon className="size-3.5 shrink-0" />}
        {item.completed ? (who === 'coach' ? 'La hizo' : 'La hiciste') : who === 'coach' ? 'No la hizo' : 'No la hiciste'}
        {parts.filter(Boolean).map((p) => (
          <span key={String(p)} className="font-normal text-muted-foreground">
            · {p}
          </span>
        ))}
      </span>
      {item.feedback && <span className="whitespace-pre-wrap text-muted-foreground">«{item.feedback}»</span>}
    </span>
  );
}

const EMPTY: Report = { completed: null, feeling: null, skip_reason: null, feedback: null, done_km: null, done_min: null };
const num = (v: string) => {
  const clean = v.replace(',', '.').replace(/[^\d.]/g, '');
  return clean === '' ? null : Number(clean);
};

/** El alumno cuenta cómo le fue: la hizo (cómo se sintió, cuánto hizo) o no la hizo (por qué). */
export function ReportDialog({ item, onClose, onSaved }: { item: PlanItem | null; onClose: () => void; onSaved: (it: PlanItem) => void }) {
  const [r, setR] = React.useState<Report>(EMPTY);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (item) setR({ completed: item.completed, feeling: item.feeling, skip_reason: item.skip_reason, feedback: item.feedback, done_km: item.done_km, done_min: item.done_min });
  }, [item]);
  const set = <K extends keyof Report>(k: K, v: Report[K]) => setR((p) => ({ ...p, [k]: v }));

  async function save(report: Report) {
    if (!item) return;
    setBusy(true);
    try {
      const saved = await reportItem(item.id, report);
      toast.success(report.completed == null ? 'Se borró lo que habías marcado' : report.completed ? '¡Bien ahí! Quedó marcada como hecha 💪' : 'Listo, tu entrenador lo va a ver');
      onClose();
      onSaved(saved);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {item && (
          <form
            className="flex min-w-0 flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              save(r);
            }}
          >
            <DialogHeader>
              <DialogTitle>¿Cómo te fue?</DialogTitle>
              <DialogDescription className="line-clamp-2">{item.title}</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-2">
              <Button type="button" size="lg" variant="outline" className={cn('h-12', r.completed === true && 'border-success bg-success/10 text-success hover:bg-success/15 hover:text-success dark:border-success dark:bg-success/15 dark:hover:bg-success/20')} onClick={() => set('completed', true)}>
                <CircleCheckBigIcon /> La hice
              </Button>
              <Button type="button" size="lg" variant="outline" className={cn('h-12', r.completed === false && 'border-destructive bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive dark:border-destructive dark:bg-destructive/15 dark:hover:bg-destructive/20')} onClick={() => set('completed', false)}>
                <CircleXIcon /> No la hice
              </Button>
            </div>

            {r.completed === true && (
              <div className="flex min-w-0 flex-col gap-4">
                <Field label="¿Cómo te sentiste?">
                  <div className="grid grid-cols-5 gap-1.5" role="radiogroup">
                    {FEELINGS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        role="radio"
                        aria-checked={r.feeling === f.value}
                        onClick={() => set('feeling', r.feeling === f.value ? null : f.value)}
                        className={cn('flex min-w-0 flex-col items-center gap-1 rounded-lg border px-0.5 py-2 transition-colors hover:bg-muted', r.feeling === f.value && 'border-brand-orange bg-brand-orange/10')}
                      >
                        <span className="text-2xl leading-none">{f.emoji}</span>
                        <span className="w-full text-center text-[11px] leading-tight text-muted-foreground">{f.label}</span>
                      </button>
                    ))}
                  </div>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Km que hiciste" htmlFor="r-km">
                    <Input id="r-km" inputMode="decimal" placeholder={item.distance_km ? String(item.distance_km) : 'Opcional'} value={r.done_km ?? ''} onChange={(e) => set('done_km', num(e.target.value))} />
                  </Field>
                  <Field label="Minutos" htmlFor="r-min">
                    <Input id="r-min" inputMode="numeric" placeholder={item.duration_min ? String(item.duration_min) : 'Opcional'} value={r.done_min ?? ''} onChange={(e) => set('done_min', num(e.target.value))} />
                  </Field>
                </div>
              </div>
            )}

            {r.completed === false && (
              <Field label="¿Por qué?">
                <div className="flex flex-wrap gap-1.5">
                  {SKIP_REASONS.map((reason) => (
                    <Button
                      key={reason}
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-pressed={r.skip_reason === reason}
                      className={cn(r.skip_reason === reason && 'border-brand-orange bg-brand-orange text-white hover:bg-brand-orange/90 hover:text-white dark:border-brand-orange dark:bg-brand-orange dark:hover:bg-brand-orange/90')}
                      onClick={() => set('skip_reason', r.skip_reason === reason ? null : reason)}
                    >
                      {reason}
                    </Button>
                  ))}
                </div>
              </Field>
            )}

            {r.completed != null && (
              <Field label={r.completed ? 'Comentario (opcional)' : '¿Qué pasó? (opcional)'} htmlFor="r-text">
                <Textarea id="r-text" rows={3} placeholder={r.completed ? 'Cómo te fue, si te dolió algo…' : 'Contale a tu entrenador'} value={r.feedback ?? ''} onChange={(e) => set('feedback', e.target.value || null)} />
              </Field>
            )}

            <DialogFooter className="sm:justify-between">
              {item.completed != null ? (
                <Button type="button" variant="ghost" disabled={busy} onClick={() => save(EMPTY)}>
                  Borrar lo marcado
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={busy || r.completed == null}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
