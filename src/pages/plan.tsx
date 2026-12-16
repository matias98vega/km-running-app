import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { InfoIcon, CopyIcon, MoonIcon, MoreHorizontalIcon, PencilLineIcon, PlusIcon, SendIcon, StickyNoteIcon, TargetIcon, Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { Field } from '@/components/field';
import { Page, PageHeader } from '@/components/layout';
import { PageSkeleton } from '@/components/page-skeleton';
import { ReportLine } from '@/components/report';
import { WhatsAppPreview } from '@/components/whatsapp-preview';
import { ActivityDialog, type Editing } from '@/components/activity-dialog';
import { ActivityBadge, type WorkoutDraft } from '@/components/workout-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAsync } from '@/hooks/use-async';
import { db } from '@/lib/db';
import { NO_REPORT, DAYS, addDays, buildPlanMessage, closingOptions, extraSummary, fillGreeting, countdown, fromISO, getSettings, mondayOf, nextGoal, planStatus, waLink, waNumber, weekLabel } from '@/lib/helpers';
import type { PlanItem, WeekPlan } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';
import { STATUS, WeekNav } from './week';

type SendOptions = { chat: string; closing: string; withNotes: boolean; withNextMonday: boolean };

export function PlanPage() {
  const { athleteId = '', week = mondayOf() } = useParams();
  const [confirm, confirmElement] = useConfirm();
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [notesOpen, setNotesOpen] = React.useState(false);
  const [sendOpen, setSendOpen] = React.useState(false);

  const { data, loading, setData } = useAsync(async () => {
    const [athlete, plans, templates, goals, prevPlans, nextPlans] = await Promise.all([
      db.get('athletes', athleteId),
      db.list('week_plans', { athlete_id: athleteId, week_start: week }),
      db.list('workout_templates'),
      db.list('goals', { athlete_id: athleteId, done: false }),
      db.list('week_plans', { athlete_id: athleteId, week_start: addDays(week, -7) }),
      db.list('week_plans', { athlete_id: athleteId, week_start: addDays(week, 7) }),
    ]);
    const plan: WeekPlan | null = plans[0] ?? null;
    const [items, prevItems, nextMonday] = await Promise.all([
      plan ? db.list('plan_items', { plan_id: plan.id }) : Promise.resolve([]),
      prevPlans[0] ? db.list('plan_items', { plan_id: prevPlans[0].id }) : Promise.resolve([]),
      // el entrenador manda de lunes a lunes: el lunes de la semana siguiente va al final del mensaje
      nextPlans[0] ? db.list('plan_items', { plan_id: nextPlans[0].id, day: 0 }) : Promise.resolve([]),
    ]);
    const nextPlan: WeekPlan | null = nextPlans[0] ?? null;
    return { athlete, plan: plan as WeekPlan | null, items, templates: templates.sort((a, b) => a.name.localeCompare(b.name, 'es')), goals, prevItems, nextPlan, nextMonday };
  }, [athleteId, week]);

  if (loading && !data) return <Page><PageSkeleton rows={5} /></Page>;
  if (!data?.athlete) return <Page><p className="text-sm text-muted-foreground">Ese alumno no existe.</p></Page>;
  const { athlete, plan, items, templates, goals, prevItems, nextPlan, nextMonday } = data;
  const patch = (p: Partial<typeof data>) => setData({ ...data, ...p });

  /** El plan se crea recién cuando se carga la primera actividad o la nota. */
  const ensurePlan = async (): Promise<WeekPlan> => plan ?? (await db.insert('week_plans', [{ athlete_id: athleteId, week_start: week, notes: null, sent_at: null }]))[0];
  /** "Lunes siguiente" (día 7 en pantalla) se guarda en el plan de la semana que viene, día 0. */
  const ensureNextPlan = async (): Promise<WeekPlan> => nextPlan ?? (await db.insert('week_plans', [{ athlete_id: athleteId, week_start: addDays(week, 7), notes: null, sent_at: null }]))[0];

  /** Si el plan ya se había enviado y se cambia, vuelve a "sin enviar". */
  const unsend = async (p: WeekPlan) => (p.sent_at ? db.update('week_plans', p.id, { sent_at: null }) : p);
  const isNext = (it: PlanItem) => nextMonday.some((x) => x.id === it.id);

  async function saveItem(day: number, w: WorkoutDraft, existing?: PlanItem) {
    try {
      const toNext = day === 7;
      const target = await unsend(toNext ? await ensureNextPlan() : await ensurePlan());
      const realDay = toNext ? 0 : day;
      const others = (toNext ? nextMonday : items).filter((i) => i.day === realDay && i.id !== existing?.id);
      const position = existing && existing.plan_id === target.id && existing.day === realDay ? existing.position : others.length;
      const saved = existing
        ? await db.update('plan_items', existing.id, { ...w, day: realDay, position, plan_id: target.id })
        : (await db.insert('plan_items', [{ ...w, plan_id: target.id, day: realDay, position, ...NO_REPORT }]))[0];
      const keep = (list: PlanItem[]) => list.filter((x) => x.id !== saved.id);
      patch({
        ...(toNext ? { nextPlan: target } : { plan: target }),
        items: toNext ? keep(items) : [...keep(items), saved],
        nextMonday: toNext ? [...keep(nextMonday), saved] : keep(nextMonday),
      });
      setEditing(null);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function removeItem(it: PlanItem) {
    await db.remove('plan_items', it.id);
    if (isNext(it)) {
      patch({ nextPlan: nextPlan ? await unsend(nextPlan) : nextPlan, nextMonday: nextMonday.filter((x) => x.id !== it.id) });
    } else {
      patch({ plan: plan ? await unsend(plan) : plan, items: items.filter((x) => x.id !== it.id) });
    }
    setEditing(null);
    toast.success('Actividad eliminada');
  }

  async function copyPrevious() {
    // si el lunes ya vino cargado (el "lunes siguiente" de la semana pasada), se respeta
    const keepMonday = items.some((i) => i.day === 0);
    const replaced = items.filter((i) => !keepMonday || i.day > 0);
    if (replaced.length > 0 && !(await confirm({ title: '¿Reemplazar esta semana?', description: keepMonday ? 'Se borran las actividades de martes a domingo y se copian las de la semana anterior. El lunes queda como está.' : 'Se borran las actividades cargadas y se copian las de la semana anterior.', action: 'Reemplazar' }))) return;
    const p = await unsend(await ensurePlan());
    for (const it of replaced) await db.remove('plan_items', it.id);
    const toCopy = prevItems.filter((i) => !keepMonday || i.day > 0);
    const copied = toCopy.length === 0 ? [] : await db.insert(
      'plan_items',
      toCopy
        .map(({ day, position, type, title, distance_km, duration_min, intensity, notes }) => ({ plan_id: p.id, day, position, type, title, distance_km, duration_min, intensity, notes, ...NO_REPORT })),
    );
    patch({ plan: p, items: [...items.filter((i) => !replaced.includes(i)), ...copied] });
    toast.success(`Se copiaron ${copied.length} actividades de la semana anterior`);
  }

  async function clearWeek() {
    if (!plan || !(await confirm({ title: '¿Vaciar la semana?', description: 'Se borran todas las actividades y la nota de esta semana.', action: 'Vaciar' }))) return;
    await db.remove('week_plans', plan.id);
    patch({ plan: null, items: [] });
    toast.success('Semana vacía');
  }

  async function saveTemplate(w: WorkoutDraft) {
    const name = w.title.trim() || 'Actividad';
    const [t] = await db.insert('workout_templates', [{ name, type: w.type, distance_km: w.distance_km, duration_min: w.duration_min, intensity: w.intensity, notes: w.notes }]);
    patch({ templates: [...templates, t].sort((a, b) => a.name.localeCompare(b.name, 'es')) });
    toast.success(`Se guardó la plantilla «${name}»`);
  }

  const goal = nextGoal(goals, athlete.id);
  const status = planStatus(plan ?? undefined, items.length);
  const totalKm = items.reduce((s, i) => s + (Number(i.distance_km) || 0), 0);
  const totalMin = items.reduce((s, i) => s + (Number(i.duration_min) || 0), 0);

  return (
    <Page className="pb-28 md:pb-8">
      <PageHeader
        crumb={athlete.name}
        title={
          <Link to={`/alumnos/${athlete.id}`} className="hover:underline">
            {athlete.name}
          </Link>
        }
        description={`Semana del ${weekLabel(week)}`}
        actions={<WeekNav week={week} to={(w) => `/plan/${athleteId}/${w}`} />}
      />

      <div className="-mt-2 flex flex-wrap items-center gap-2">
        <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
        {totalKm > 0 && <Badge variant="outline">{Math.round(totalKm * 10) / 10} km</Badge>}
        {totalMin > 0 && <Badge variant="outline">{totalMin < 60 ? `${totalMin} min` : `${Math.floor(totalMin / 60)} h${totalMin % 60 ? ` ${totalMin % 60} min` : ''}`}</Badge>}
        {goal?.date && (
          <Badge variant="outline">
            <TargetIcon className="text-brand-orange" /> {goal.name} · {countdown(goal.date)}
          </Badge>
        )}
      </div>

      {athlete.notes && (
        <div className="-mt-2 flex gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="whitespace-pre-wrap">
            <span className="font-medium">Notas internas: </span>
            {athlete.notes}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={copyPrevious} disabled={prevItems.length === 0} title={prevItems.length === 0 ? 'La semana anterior está vacía' : undefined}>
          <CopyIcon /> Copiar semana anterior
        </Button>
        <Button variant="outline" onClick={() => setNotesOpen(true)}>
          <StickyNoteIcon /> {plan?.notes ? 'Editar nota' : 'Nota de la semana'}
        </Button>
        {plan && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Más opciones">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {plan.sent_at && (
                <DropdownMenuItem onSelect={async () => patch({ plan: await db.update('week_plans', plan.id, { sent_at: null }) })}>
                  <PencilLineIcon /> Marcar como sin enviar
                </DropdownMenuItem>
              )}
              {plan.sent_at && <DropdownMenuSeparator />}
              <DropdownMenuItem destructive onSelect={clearWeek}>
                <Trash2Icon /> Vaciar la semana
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {plan?.notes && (
        <button onClick={() => setNotesOpen(true)} className="-mt-2 flex gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-left text-sm transition-colors hover:bg-muted">
          <StickyNoteIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="whitespace-pre-wrap">{plan.notes}</span>
        </button>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {[...DAYS, 'Lunes'].map((name, day) => {
          const date = fromISO(addDays(week, day));
          const next = day === 7;
          const dayItems = (next ? nextMonday : items).filter((i) => i.day === (next ? 0 : day)).sort((a, b) => a.position - b.position);
          return (
            <Card key={day} className={cn('gap-2 py-3', next && 'border-dashed')}>
              <div className="flex items-center justify-between gap-2 pr-2 pl-4">
                <span className="min-w-0 truncate text-sm font-semibold">
                  {name} <span className="font-normal text-muted-foreground">{date.getDate()}</span>
                  {next && <span className="font-normal text-muted-foreground"> · semana que viene</span>}
                </span>
                <Button variant="ghost" size="sm" className="shrink-0 text-muted-foreground" onClick={() => setEditing({ day })}>
                  <PlusIcon /> Agregar
                </Button>
              </div>
              <div className="flex flex-col gap-1 px-2">
                {dayItems.length === 0 && next ? (
                  <span className="px-2 pb-1 text-sm text-muted-foreground">Va al final del mensaje y queda cargado en la semana que viene.</span>
                ) : dayItems.length === 0 ? (
                  <span className="flex items-center gap-2 px-2 pb-1 text-sm text-muted-foreground">
                    <MoonIcon className="size-4" /> Descanso
                  </span>
                ) : (
                  dayItems.map((it) => (
                    <button key={it.id} onClick={() => setEditing({ day, item: it })} className="flex items-start gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-muted/60 active:bg-muted">
                      <ActivityBadge type={it.type} className={cn(it.completed === true && 'bg-success/15 text-success', it.completed === false && 'bg-destructive/10 text-destructive')} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-sm font-medium">{it.title}</span>
                        {extraSummary(it) && <span className="text-xs text-muted-foreground">{extraSummary(it)}</span>}
                        {it.notes && <span className="line-clamp-4 text-xs whitespace-pre-line text-muted-foreground italic">{it.notes}</span>}
                        <ReportLine item={it} who="coach" />
                      </span>
                    </button>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* envío: fijo abajo en el celular, al final en la PC */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 bg-gradient-to-t from-background via-background/90 to-transparent px-4 pt-6 pb-3 md:static md:bg-none md:p-0">
        <Button size="lg" className="pointer-events-auto w-full bg-whatsapp text-black shadow-sm hover:bg-whatsapp/90 md:w-auto" disabled={items.length === 0} onClick={() => setSendOpen(true)}>
          <SendIcon /> {plan?.sent_at ? 'Reenviar por WhatsApp' : 'Enviar por WhatsApp'}
        </Button>
      </div>

      <ActivityDialog editing={editing} templates={templates} onClose={() => setEditing(null)} onSave={saveItem} onDelete={removeItem} onSaveTemplate={saveTemplate} />

      <NotesDialog
        open={notesOpen}
        initial={plan?.notes ?? ''}
        onClose={() => setNotesOpen(false)}
        onSave={async (notes) => {
          const p = await unsend(await ensurePlan());
          patch({ plan: await db.update('week_plans', p.id, { notes: notes.trim() || null }) });
          setNotesOpen(false);
        }}
      />

      <SendDialog
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        build={({ chat, closing, withNotes, withNextMonday }) =>
          buildPlanMessage({
            athlete,
            weekStart: week,
            items,
            planNotes: plan?.notes ?? null,
            goal,
            settings: getSettings(),
            chat,
            closing,
            nextMonday: withNextMonday ? nextMonday : null,
            withAthleteNotes: withNotes,
            appUrl: athlete.user_id ? location.origin : null,
          })
        }
        defaultChat={fillGreeting(getSettings().greeting, athlete.name, week)}
        closings={closingOptions(getSettings())}
        hasNextMonday={nextMonday.length > 0}
        athleteNotes={athlete.athlete_notes}
        phone={waNumber(athlete.phone, getSettings().countryCode)}
        athleteName={athlete.name}
        onSent={async () => {
          if (plan) patch({ plan: await db.update('week_plans', plan.id, { sent_at: new Date().toISOString() }) });
          setSendOpen(false);
        }}
      />
      {confirmElement}
    </Page>
  );
}

function NotesDialog({ open, initial, onClose, onSave }: { open: boolean; initial: string; onClose: () => void; onSave: (n: string) => Promise<void> }) {
  const [v, setV] = React.useState(initial);
  React.useEffect(() => {
    if (open) setV(initial);
  }, [open, initial]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nota de la semana</DialogTitle>
          <DialogDescription>Va al final del mensaje, antes de la despedida.</DialogDescription>
        </DialogHeader>
        <Textarea rows={4} autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="Semana de descarga antes de la carrera. Dormí bien y tomá mucha agua." />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => onSave(v)}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SendDialog({
  open,
  onClose,
  build,
  defaultChat,
  closings,
  athleteNotes,
  hasNextMonday,
  phone,
  athleteName,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  build: (o: SendOptions) => string;
  defaultChat: string;
  closings: string[];
  athleteNotes: string | null;
  hasNextMonday: boolean;
  phone: string | null;
  athleteName: string;
  onSent: () => void;
}) {
  const [chat, setChat] = React.useState(defaultChat);
  const [closing, setClosing] = React.useState(closings[0] ?? '');
  const [withNotes, setWithNotes] = React.useState(false);
  const [withNextMonday, setWithNextMonday] = React.useState(true);
  const [text, setText] = React.useState('');
  React.useEffect(() => {
    if (!open) return;
    setChat(defaultChat);
    setClosing(closings[0] ?? '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // cada cambio de las partes vuelve a armar el mensaje
  React.useEffect(() => {
    if (open) setText(build({ chat, closing, withNotes, withNextMonday }));
  }, [open, chat, closing, withNotes, withNextMonday]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Enviar plan a {athleteName.split(' ')[0]}</DialogTitle>
          <DialogDescription>Se abre WhatsApp con el texto ya escrito y vos lo enviás.</DialogDescription>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-4">
          <Field label="Saludo y charla" htmlFor="send-chat" hint="Lo de esta semana: cómo le fue, la carrera, lo que quieras contarle.">
            <Textarea id="send-chat" rows={3} value={chat} onChange={(e) => setChat(e.target.value)} />
          </Field>
          {closings.length > 1 && (
            <Field label="Despedida">
              <Select value={closing} onValueChange={setClosing}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {closings.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {hasNextMonday && <SwitchRow label="Sumar el lunes que viene" hint="Del plan de la semana siguiente, como cierre." checked={withNextMonday} onChange={setWithNextMonday} />}
          {athleteNotes?.trim() && <SwitchRow label="Sumar sus indicaciones" hint={athleteNotes} checked={withNotes} onChange={setWithNotes} />}
          <Tabs defaultValue="preview" className="min-w-0">
            <TabsList className="w-full">
              <TabsTrigger value="preview">Vista previa</TabsTrigger>
              <TabsTrigger value="edit">Editar texto</TabsTrigger>
            </TabsList>
            <TabsContent value="preview">
              <WhatsAppPreview text={text} className="max-h-[45dvh] max-w-none overflow-y-auto" />
            </TabsContent>
            <TabsContent value="edit">
              <Textarea rows={14} className="max-h-[45dvh] font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
            </TabsContent>
          </Tabs>
          {!phone && (
            <p className="flex gap-2 text-sm text-warning">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" /> No tiene celular cargado: WhatsApp te va a pedir elegir el contacto.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                toast.success('Mensaje copiado');
              } catch {
                toast.error('No se pudo copiar');
              }
            }}
          >
            <CopyIcon /> Copiar
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              onSent();
              toast.success('Plan marcado como enviado');
            }}
          >
            Marcar enviado
          </Button>
          <Button
            className="bg-whatsapp text-black hover:bg-whatsapp/90"
            onClick={() => {
              window.open(waLink(phone, text), '_blank');
              onSent();
              toast.success('Plan marcado como enviado');
            }}
          >
            <SendIcon /> Abrir WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SwitchRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-w-0 items-center justify-between gap-4 rounded-lg border p-3">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        <span className="line-clamp-2 text-xs break-words text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
