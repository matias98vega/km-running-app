import * as React from 'react';
import { BookmarkPlusIcon, ChevronDownIcon, PlusIcon, Trash2Icon, WandSparklesIcon, XIcon } from 'lucide-react';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { WorkoutDraft } from '@/components/workout-form';
import { ACTIVITY_TYPES, DAYS, activityOf, workoutSummary } from '@/lib/helpers';
import { activityIcon } from '@/lib/icons';
import { detectType, extractIntensity, extractKm, extractMin, extractSegments, formatSegments, joinText, parseSegments, splitText, type Segment } from '@/lib/parse';
import type { PlanItem, WorkoutTemplate } from '@/lib/types';
import { cn } from '@/lib/utils';

/** day: 0 = lunes … 6 = domingo; 7 = lunes de la semana siguiente. */
export type Editing = { day: number; item?: PlanItem };
const dayLabel = (d: number) => (d === 7 ? 'Lunes siguiente' : DAYS[d]);

type Fields = Pick<WorkoutDraft, 'distance_km' | 'duration_min' | 'intensity'>;
const NO_FIELDS: Fields = { distance_km: null, duration_min: null, intensity: null };

const num = (v: string) => {
  const clean = v.replace(',', '.').replace(/[^\d.]/g, '');
  return clean === '' ? null : Number(clean);
};

/**
 * Agregar o editar una actividad escribiéndola como en WhatsApp ("60' de bici ritmo medio").
 * El tipo, los km, los minutos y la intensidad se sacan del texto mientras no se cambien a mano.
 */
export function ActivityDialog({
  editing,
  templates,
  onClose,
  onSave,
  onDelete,
  onSaveTemplate,
}: {
  editing: Editing | null;
  templates: WorkoutTemplate[];
  onClose: () => void;
  onSave: (day: number, w: WorkoutDraft, existing?: PlanItem) => Promise<void>;
  onDelete: (it: PlanItem) => void;
  onSaveTemplate: (w: WorkoutDraft) => void;
}) {
  const [day, setDay] = React.useState(0);
  const [text, setText] = React.useState('');
  const [type, setType] = React.useState('otro');
  const [typeTouched, setTypeTouched] = React.useState(false);
  const [fields, setFields] = React.useState<Fields>(NO_FIELDS);
  const [fieldsTouched, setFieldsTouched] = React.useState(false);
  /** Tramos "km a tal intensidad" (2 o más); con uno solo se usa el campo de intensidad. */
  const [segments, setSegments] = React.useState<Segment[]>([]);
  const [more, setMore] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!editing) return;
    const it = editing.item;
    setDay(editing.day);
    setText(it ? joinText(it.title, it.notes) : '');
    setType(it?.type ?? 'otro');
    setTypeTouched(!!it);
    setFields(it ? { distance_km: it.distance_km, duration_min: it.duration_min, intensity: it.intensity } : NO_FIELDS);
    setFieldsTouched(!!it);
    setSegments(parseSegments(it?.intensity ?? null));
    setMore(false);
  }, [editing]);

  function write(v: string) {
    setText(v);
    if (!typeTouched) setType(v.trim() ? detectType(v) : 'otro');
    if (!fieldsTouched) {
      setFields({ distance_km: extractKm(v), duration_min: extractMin(v), intensity: extractIntensity(v) });
      setSegments(extractSegments(v));
    }
  }

  function applyTemplate(t: WorkoutTemplate) {
    setText(joinText(t.name, t.notes));
    setType(t.type);
    setTypeTouched(true);
    setFields({ distance_km: t.distance_km, duration_min: t.duration_min, intensity: t.intensity });
    setSegments(parseSegments(t.intensity));
    setFieldsTouched(true);
  }

  /** Cambiar los tramos: la intensidad pasa a "8k Z2 · 6k Z3" y la distancia es la suma. */
  function changeSegments(next: Segment[]) {
    setFieldsTouched(true);
    if (next.length < 2) {
      setSegments([]);
      setFields((f) => ({ ...f, intensity: next[0]?.intensity.trim() || null }));
      return;
    }
    setSegments(next);
    const total = next.reduce((sum, x) => sum + (x.km ?? 0), 0);
    setFields((f) => ({ ...f, intensity: formatSegments(next), distance_km: total ? Math.round(total * 10) / 10 : f.distance_km }));
  }

  const draft = (): WorkoutDraft => {
    const { title, notes } = splitText(text);
    const rest = type === 'descanso' ? NO_FIELDS : fields;
    return { title: title || activityOf(type).label, notes, type, ...rest };
  };
  const setField = <K extends keyof Fields>(k: K, v: Fields[K]) => {
    setFieldsTouched(true);
    setFields((f) => ({ ...f, [k]: v }));
  };
  const summary = workoutSummary({ type, notes: null, ...fields });

  if (!editing) return <Dialog open={false} />;
  const isNew = !editing.item;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="flex min-w-0 flex-col gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim() && type === 'otro') return;
            setBusy(true);
            await onSave(day, draft(), editing.item);
            setBusy(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>{isNew ? `Agregar al ${dayLabel(editing.day).toLowerCase()}` : 'Editar actividad'}</DialogTitle>
            <DialogDescription>Escribilo como en WhatsApp. La primera línea es el título; abajo, las indicaciones.</DialogDescription>
          </DialogHeader>

          <div className="flex min-w-0 flex-col gap-4">
            <Textarea
              aria-label="Actividad"
              autoFocus={isNew}
              rows={3}
              className="text-base"
              placeholder={"60' de bici ritmo medio"}
              value={text}
              onChange={(e) => write(e.target.value)}
            />

            {isNew && templates.length > 0 && !text.trim() && (
              <div className="flex min-w-0 flex-col gap-2">
                <span className="text-xs text-muted-foreground">O usá una plantilla</span>
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((t) => {
                    const Icon = activityIcon(t.type);
                    return (
                      <Button key={t.id} type="button" variant="outline" size="sm" className="h-8 max-w-full min-w-0" onClick={() => applyTemplate(t)}>
                        <Icon className="shrink-0" />
                        <span className="truncate">{t.name}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Día">
                <Select value={String(day)} onValueChange={(v) => setDay(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <SelectItem key={i} value={String(i)}>
                        {dayLabel(i)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Tipo">
                <Select
                  value={type}
                  onValueChange={(v) => {
                    setType(v);
                    setTypeTouched(true);
                  }}
                >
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
            </div>

            {type !== 'descanso' && (
              <div className="flex min-w-0 flex-col gap-3 rounded-lg border px-3 py-2">
                <button type="button" className="flex min-w-0 items-center gap-2 text-left text-sm" onClick={() => setMore((m) => !m)} aria-expanded={more}>
                  {!fieldsTouched && summary && <WandSparklesIcon className="size-4 shrink-0 text-brand-orange" />}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">Km, minutos e intensidad</span>
                    <span className="truncate text-xs text-muted-foreground">{summary || 'Opcional'}</span>
                  </span>
                  <ChevronDownIcon className={cn('size-4 shrink-0 text-muted-foreground transition-transform', more && 'rotate-180')} />
                </button>
                {more && (
                  <div className="flex flex-col gap-3 pb-1">
                    <p className="text-xs text-muted-foreground">Se completan solos con lo que escribís. Sirven para sumar los km de la semana.</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Distancia (km)" htmlFor="w-km">
                        <Input id="w-km" inputMode="decimal" value={fields.distance_km ?? ''} onChange={(e) => setField('distance_km', num(e.target.value))} />
                      </Field>
                      <Field label="Duración (min)" htmlFor="w-min">
                        <Input id="w-min" inputMode="numeric" value={fields.duration_min ?? ''} onChange={(e) => setField('duration_min', num(e.target.value))} />
                      </Field>
                    </div>
                    {segments.length < 2 ? (
                      <Field label="Intensidad o ritmo" htmlFor="w-int">
                        <Input id="w-int" placeholder="Z2, ritmo medio, carga baja…" value={fields.intensity ?? ''} onChange={(e) => setField('intensity', e.target.value.trim() ? e.target.value : null)} />
                      </Field>
                    ) : (
                      <div className="flex min-w-0 flex-col gap-2">
                        <span className="text-sm font-medium">Km a cada intensidad</span>
                        {segments.map((seg, i) => (
                          <div key={i} className="flex min-w-0 items-center gap-2">
                            <Input
                              aria-label={`Km del tramo ${i + 1}`}
                              inputMode="decimal"
                              className="w-16 shrink-0"
                              placeholder="km"
                              value={seg.km ?? ''}
                              onChange={(e) => changeSegments(segments.map((x, j) => (j === i ? { ...x, km: num(e.target.value) } : x)))}
                            />
                            <Input
                              aria-label={`Intensidad del tramo ${i + 1}`}
                              className="min-w-0 flex-1"
                              placeholder="Z2, ritmo medio…"
                              value={seg.intensity}
                              onChange={(e) => changeSegments(segments.map((x, j) => (j === i ? { ...x, intensity: e.target.value } : x)))}
                            />
                            <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="Quitar tramo" onClick={() => changeSegments(segments.filter((_, j) => j !== i))}>
                              <XIcon />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="self-start"
                      onClick={() =>
                        changeSegments(segments.length < 2 ? [{ km: fields.distance_km, intensity: fields.intensity ?? '' }, { km: null, intensity: '' }] : [...segments, { km: null, intensity: '' }])
                      }
                    >
                      <PlusIcon /> {segments.length < 2 ? 'Km a otra intensidad' : 'Agregar tramo'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="sm:justify-between">
            <div className="flex gap-2">
              {editing.item && (
                <Button type="button" variant="ghost" className="flex-1 text-destructive hover:text-destructive" onClick={() => onDelete(editing.item!)}>
                  <Trash2Icon /> Eliminar
                </Button>
              )}
              <Button type="button" variant="ghost" className="flex-1" disabled={!text.trim()} onClick={() => onSaveTemplate(draft())}>
                <BookmarkPlusIcon /> Guardar como plantilla
              </Button>
            </div>
            <Button type="submit" disabled={busy || (!text.trim() && type === 'otro')}>
              {isNew ? 'Agregar' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
