import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { WorkoutForm, emptyWorkout, type WorkoutDraft } from '../components/WorkoutForm';
import { Badge, Button, Card, Empty, Field, PageHeader, Select, Sheet, Spinner, Textarea } from '../components/ui';
import { db } from '../lib/db';
import {
  DAYS,
  activityOf,
  addDays,
  buildPlanMessage,
  countdown,
  fromISO,
  getSettings,
  mondayOf,
  nextGoal,
  waLink,
  waNumber,
  weekLabel,
  workoutSummary,
} from '../lib/helpers';
import type { Athlete, Goal, PlanItem, WeekPlan, WorkoutTemplate } from '../lib/types';

type Editing = { day: number; item?: PlanItem; draft?: WorkoutDraft } | null;

export default function PlanEditor() {
  const { athleteId = '', week = mondayOf() } = useParams();
  const nav = useNavigate();
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [prevCount, setPrevCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Editing>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [a, plans, tpls, g, prevPlans] = await Promise.all([
      db.get('athletes', athleteId),
      db.list('week_plans', { athlete_id: athleteId, week_start: week }),
      db.list('workout_templates'),
      db.list('goals', { athlete_id: athleteId, done: false }),
      db.list('week_plans', { athlete_id: athleteId, week_start: addDays(week, -7) }),
    ]);
    const p = plans[0] ?? null;
    const [its, prevIts] = await Promise.all([
      p ? db.list('plan_items', { plan_id: p.id }) : Promise.resolve([]),
      prevPlans[0] ? db.list('plan_items', { plan_id: prevPlans[0].id }) : Promise.resolve([]),
    ]);
    setAthlete(a);
    setPlan(p);
    setItems(its);
    setTemplates(tpls.sort((x, y) => x.name.localeCompare(y.name)));
    setGoals(g);
    setPrevCount(prevIts.length);
    setLoading(false);
  }, [athleteId, week]);
  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, [load]);

  /** El plan se crea recién cuando se carga la primera actividad. */
  const ensurePlan = async () => {
    if (plan) return plan;
    const [p] = await db.insert('week_plans', [{ athlete_id: athleteId, week_start: week, notes: null, sent_at: null }]);
    setPlan(p);
    return p;
  };

  const saveItem = async (day: number, w: WorkoutDraft, existing?: PlanItem) => {
    if (existing) {
      const position = existing.day === day ? existing.position : items.filter((i) => i.day === day).length;
      const upd = await db.update('plan_items', existing.id, { ...w, day, position });
      setItems((xs) => xs.map((x) => (x.id === upd.id ? upd : x)));
    } else {
      const p = await ensurePlan();
      const [it] = await db.insert('plan_items', [{ ...w, plan_id: p.id, day, position: items.filter((i) => i.day === day).length, completed: null, feedback: null }]);
      setItems((xs) => [...xs, it]);
    }
    setEditing(null);
  };

  const copyPrevious = async () => {
    if (items.length > 0 && !confirm('Esta semana ya tiene actividades. ¿Reemplazarlas por las de la semana anterior?')) return;
    const [prev] = await db.list('week_plans', { athlete_id: athleteId, week_start: addDays(week, -7) });
    if (!prev) return;
    const prevItems = await db.list('plan_items', { plan_id: prev.id });
    const p = await ensurePlan();
    await db.removeWhere('plan_items', { plan_id: p.id });
    await db.insert(
      'plan_items',
      prevItems.map(({ day, position, type, title, distance_km, duration_min, intensity, notes }) => ({
        plan_id: p.id, day, position, type, title, distance_km, duration_min, intensity, notes, completed: null, feedback: null,
      })),
    );
    if (p.sent_at) setPlan(await db.update('week_plans', p.id, { sent_at: null }));
    load();
  };

  const openSend = () => {
    if (!athlete) return;
    setMessage(buildPlanMessage({ athlete, weekStart: week, items, planNotes: plan?.notes ?? null, goal: nextGoal(goals, athlete.id), settings: getSettings() }));
    setSendOpen(true);
  };
  const markSent = async () => {
    if (plan) setPlan(await db.update('week_plans', plan.id, { sent_at: new Date().toISOString() }));
  };

  if (loading && !athlete) return <Spinner />;
  if (!athlete) return <Empty>Ese alumno no existe.</Empty>;

  const goal = nextGoal(goals, athlete.id);
  const totalKm = items.reduce((s, i) => s + (Number(i.distance_km) || 0), 0);
  const totalMin = items.reduce((s, i) => s + (Number(i.duration_min) || 0), 0);
  const wa = waNumber(athlete.phone, getSettings().countryCode);

  return (
    <div className="pb-24">
      <PageHeader
        title={athlete.name}
        back={() => nav(-1)}
        subtitle={
          <div className="flex items-center gap-1">
            <Link replace to={`/plan/${athleteId}/${addDays(week, -7)}`} className="grid size-8 place-items-center rounded-full text-lg hover:bg-slate-200 dark:hover:bg-slate-800" aria-label="Semana anterior">
              ‹
            </Link>
            <span className="font-medium text-slate-700 dark:text-slate-200">{weekLabel(week)}</span>
            <Link replace to={`/plan/${athleteId}/${addDays(week, 7)}`} className="grid size-8 place-items-center rounded-full text-lg hover:bg-slate-200 dark:hover:bg-slate-800" aria-label="Semana siguiente">
              ›
            </Link>
          </div>
        }
        action={
          <Link to={`/alumnos/${athlete.id}`} className="text-sm font-semibold text-brand-600">
            Ficha
          </Link>
        }
      />

      {/* Resumen */}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        {plan?.sent_at ? <Badge tone="green">Enviado ✓</Badge> : items.length > 0 ? <Badge tone="amber">Sin enviar</Badge> : <Badge>Sin plan</Badge>}
        {totalKm > 0 && <Badge>{Math.round(totalKm * 10) / 10} km</Badge>}
        {totalMin > 0 && <Badge>{Math.floor(totalMin / 60)}h{String(totalMin % 60).padStart(2, '0')}</Badge>}
        {goal?.date && (
          <Badge tone="orange">
            🎯 {goal.name} · {countdown(goal.date)}
          </Badge>
        )}
      </div>
      {athlete.notes && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">📋 {athlete.notes}</p>}

      <div className="mb-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={copyPrevious} disabled={prevCount === 0} title={prevCount === 0 ? 'La semana anterior está vacía' : undefined}>
          ⧉ Copiar semana anterior
        </Button>
        <Button variant="secondary" onClick={() => setNotesOpen(true)}>
          📌 {plan?.notes ? 'Editar nota' : 'Nota general'}
        </Button>
      </div>
      {plan?.notes && <p className="mb-3 whitespace-pre-wrap rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">📌 {plan.notes}</p>}

      {/* Días */}
      <div className="grid gap-2 lg:grid-cols-2">
        {DAYS.map((name, day) => {
          const date = fromISO(addDays(week, day));
          const dayItems = items.filter((i) => i.day === day).sort((a, b) => a.position - b.position);
          return (
            <Card key={day} className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="font-display text-lg font-bold uppercase tracking-wide">
                  {name} <span className="text-slate-400">{date.getDate()}</span>
                </div>
                <button onClick={() => setEditing({ day })} className="rounded-lg px-2 py-1 text-sm font-semibold text-brand-600 hover:bg-brand-50 dark:hover:bg-slate-800">
                  + Agregar
                </button>
              </div>
              {dayItems.length === 0 ? (
                <div className="text-sm text-slate-400">😴 Descanso</div>
              ) : (
                <div className="space-y-1.5">
                  {dayItems.map((it) => (
                    <button key={it.id} onClick={() => setEditing({ day, item: it })} className="flex w-full items-start gap-2 rounded-xl bg-stone-50 px-3 py-2 text-left hover:bg-stone-100 dark:bg-slate-800 dark:hover:bg-slate-700">
                      <span className="text-lg leading-6">{activityOf(it.type).emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{it.title}</span>
                        {workoutSummary(it) && <span className="block text-xs text-slate-500 dark:text-slate-400">{workoutSummary(it)}</span>}
                        {it.notes && <span className="block truncate text-xs italic text-slate-500">{it.notes}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Botón de envío fijo */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-4 pb-2 sm:bottom-4">
        <div className="mx-auto max-w-3xl">
          <Button variant="whatsapp" className="w-full text-base shadow-lg" disabled={items.length === 0} onClick={openSend}>
            {plan?.sent_at ? 'Reenviar por WhatsApp' : 'Enviar por WhatsApp'}
          </Button>
        </div>
      </div>

      {/* Agregar / editar actividad */}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.item ? 'Editar actividad' : `${editing ? DAYS[editing.day] : ''}: agregar`}>
        {editing && (
          <ActivityEditor
            key={editing.item?.id ?? `new-${editing.day}`}
            editing={editing}
            templates={templates}
            onSave={saveItem}
            onDelete={
              editing.item
                ? async () => {
                    await db.remove('plan_items', editing.item!.id);
                    setItems((xs) => xs.filter((x) => x.id !== editing.item!.id));
                    setEditing(null);
                  }
                : undefined
            }
            onSaveTemplate={async (w) => {
              const [t] = await db.insert('workout_templates', [{ name: w.title, type: w.type, distance_km: w.distance_km, duration_min: w.duration_min, intensity: w.intensity, notes: w.notes }]);
              setTemplates((xs) => [...xs, t].sort((x, y) => x.name.localeCompare(y.name)));
              alert(`Guardada como plantilla «${t.name}».`);
            }}
          />
        )}
      </Sheet>

      {/* Nota general */}
      <Sheet open={notesOpen} onClose={() => setNotesOpen(false)} title="Nota de la semana">
        <NotesForm
          initial={plan?.notes ?? ''}
          onSave={async (notes) => {
            const p = await ensurePlan();
            setPlan(await db.update('week_plans', p.id, { notes: notes.trim() || null }));
            setNotesOpen(false);
          }}
        />
      </Sheet>

      {/* Enviar */}
      <Sheet open={sendOpen} onClose={() => setSendOpen(false)} title="Enviar plan">
        <p className="mb-2 text-sm text-slate-500">Revisá el mensaje. Podés cambiar lo que quieras antes de enviarlo.</p>
        <Textarea rows={14} className="font-mono text-sm" value={message} onChange={(e) => setMessage(e.target.value)} />
        {!wa && <p className="mt-2 text-sm text-amber-700">⚠️ {athlete.name} no tiene celular cargado: WhatsApp te va a pedir elegir el contacto.</p>}
        <div className="mt-3 grid gap-2">
          <Button
            variant="whatsapp"
            className="text-base"
            onClick={async () => {
              window.open(waLink(wa, message), '_blank');
              await markSent();
              setSendOpen(false);
            }}
          >
            Abrir WhatsApp{wa ? '' : ' y elegir contacto'}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(message);
                alert('Mensaje copiado.');
              }}
            >
              Copiar texto
            </Button>
            <Button
              variant="secondary"
              onClick={async () => {
                await markSent();
                setSendOpen(false);
              }}
            >
              Marcar enviado
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function NotesForm({ initial, onSave }: { initial: string; onSave: (n: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <div className="space-y-3">
      <Textarea rows={4} autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="Ej.: Semana de descarga antes de la carrera. Dormí bien y tomá mucha agua." />
      <Button className="w-full" onClick={() => onSave(v)}>
        Guardar
      </Button>
    </div>
  );
}

function ActivityEditor({
  editing,
  templates,
  onSave,
  onDelete,
  onSaveTemplate,
}: {
  editing: NonNullable<Editing>;
  templates: WorkoutTemplate[];
  onSave: (day: number, w: WorkoutDraft, existing?: PlanItem) => Promise<void>;
  onDelete?: () => void;
  onSaveTemplate: (w: WorkoutDraft) => void;
}) {
  const [day, setDay] = useState(editing.day);
  const [draft, setDraft] = useState<WorkoutDraft | null>(editing.item ?? editing.draft ?? null);
  const [current, setCurrent] = useState<WorkoutDraft | null>(null);

  // Paso 1 (nueva actividad): elegir plantilla o actividad libre.
  if (!draft) {
    return (
      <div className="space-y-3">
        {templates.length > 0 && (
          <>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300">Desde una plantilla</div>
            <div className="grid gap-2">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDraft({ title: t.name, type: t.type, distance_km: t.distance_km, duration_min: t.duration_min, intensity: t.intensity, notes: t.notes })}
                  className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-left ring-1 ring-slate-200 hover:ring-brand dark:bg-slate-800 dark:ring-slate-700"
                >
                  <span className="text-xl">{activityOf(t.type).emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{t.name}</span>
                    {workoutSummary(t) && <span className="block text-xs text-slate-500">{workoutSummary(t)}</span>}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        <Button variant="secondary" className="w-full" onClick={() => setDraft(emptyWorkout())}>
          ✏️ Actividad libre
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Field label="Día">
        <Select value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {DAYS.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </Select>
      </Field>
      <WorkoutForm initial={draft} submitLabel={editing.item ? 'Guardar' : 'Agregar'} onChange={setCurrent} onSubmit={(w) => onSave(day, w, editing.item)} onDelete={onDelete} />
      <button
        type="button"
        className="w-full text-center text-sm text-slate-500 underline"
        onClick={() => {
          const w = current ?? draft;
          onSaveTemplate({ ...w, title: w.title.trim() || activityOf(w.type).label });
        }}
      >
        Guardar como plantilla
      </button>
    </div>
  );
}
