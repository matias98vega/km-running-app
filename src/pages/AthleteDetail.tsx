import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AthleteForm } from '../components/AthleteForm';
import { Badge, Button, Card, Empty, Field, Input, PageHeader, Sheet, Spinner, Textarea, cx } from '../components/ui';
import { db } from '../lib/db';
import { countdown, getSettings, mondayOf, shortDate, sportOf, waLink, waNumber, weekLabel } from '../lib/helpers';
import type { Athlete, Goal, PlanItem, WeekPlan } from '../lib/types';

type GoalDraft = Omit<Goal, 'id' | 'created_at'>;

export default function AthleteDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [athlete, setAthlete] = useState<Athlete | null | undefined>(undefined);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [weeks, setWeeks] = useState<{ plan: WeekPlan; items: PlanItem[] }[]>([]);
  const [editing, setEditing] = useState(false);
  const [goal, setGoal] = useState<(GoalDraft & { id?: string }) | null>(null);

  const load = useCallback(async () => {
    const [a, g, plans] = await Promise.all([db.get('athletes', id), db.list('goals', { athlete_id: id }), db.list('week_plans', { athlete_id: id })]);
    const recent = plans.sort((x, y) => (x.week_start < y.week_start ? 1 : -1)).slice(0, 8);
    const items = await db.listIn('plan_items', 'plan_id', recent.map((p) => p.id));
    setAthlete(a);
    setGoals(g.sort((x, y) => Number(x.done) - Number(y.done) || (x.date ?? '9') .localeCompare(y.date ?? '9')));
    setWeeks(recent.map((plan) => ({ plan, items: items.filter((i) => i.plan_id === plan.id) })));
  }, [id]);
  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, [load]);

  if (athlete === undefined) return <Spinner />;
  if (athlete === null) return <Empty>Ese alumno no existe.</Empty>;

  const wa = waNumber(athlete.phone, getSettings().countryCode);
  const maxKm = Math.max(1, ...weeks.map((w) => w.items.reduce((s, i) => s + (Number(i.distance_km) || 0), 0)));

  return (
    <div>
      <PageHeader
        title={athlete.name}
        subtitle={[sportOf(athlete.sport).emoji + ' ' + sportOf(athlete.sport).label, athlete.level, !athlete.active && 'inactivo'].filter(Boolean).join(' · ')}
        back={() => nav('/alumnos')}
        action={
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Editar
          </Button>
        }
      />

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => nav(`/plan/${athlete.id}/${mondayOf()}`)}>Plan de esta semana</Button>
          {wa ? (
            <a href={waLink(wa, '')} target="_blank" rel="noreferrer" className="contents">
              <Button variant="whatsapp">WhatsApp</Button>
            </a>
          ) : (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              + Agregar celular
            </Button>
          )}
        </div>

        {athlete.notes && (
          <Card>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Observaciones</div>
            <p className="whitespace-pre-wrap text-sm">{athlete.notes}</p>
          </Card>
        )}

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">Carreras y objetivos</h2>
            <Button variant="ghost" onClick={() => setGoal({ athlete_id: athlete.id, name: '', date: null, target: null, notes: null, done: false })}>
              + Agregar
            </Button>
          </div>
          <div className="space-y-2">
            {goals.map((g) => (
              <Card key={g.id} onClick={() => setGoal(g)} className={cx('flex items-center gap-3', g.done && 'opacity-60')}>
                <div className="text-2xl">{g.done ? '✅' : '🎯'}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{g.name}</div>
                  <div className="text-xs text-slate-500">{[g.date && shortDate(g.date), g.target].filter(Boolean).join(' · ')}</div>
                </div>
                {g.date && !g.done && <Badge tone="orange">{countdown(g.date)}</Badge>}
              </Card>
            ))}
            {goals.length === 0 && <Empty>Sin carreras ni objetivos cargados.</Empty>}
          </div>
        </section>

        <section>
          <h2 className="mb-2 font-display text-xl font-bold uppercase tracking-wide">Últimas semanas</h2>
          <div className="space-y-2">
            {weeks.map(({ plan, items }) => {
              const km = items.reduce((s, i) => s + (Number(i.distance_km) || 0), 0);
              return (
                <Card key={plan.id} onClick={() => nav(`/plan/${athlete.id}/${plan.week_start}`)}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">{weekLabel(plan.week_start)}</span>
                    {plan.sent_at ? <Badge tone="green">Enviado</Badge> : items.length ? <Badge tone="amber">Sin enviar</Badge> : <Badge>Vacío</Badge>}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${(km / maxKm) * 100}%` }} />
                    </div>
                    <span className="w-28 text-right">
                      {items.length} act. · {Math.round(km * 10) / 10} km
                    </span>
                  </div>
                </Card>
              );
            })}
            {weeks.length === 0 && <Empty>Todavía no tiene planes.</Empty>}
          </div>
        </section>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Editar alumno">
        <AthleteForm
          initial={athlete}
          onSubmit={async ({ name, phone, sport, level, notes, active }) => {
            setAthlete(await db.update('athletes', athlete.id, { name, phone, sport, level, notes, active }));
            setEditing(false);
          }}
          onDelete={async () => {
            if (!confirm(`¿Borrar a ${athlete.name} con todos sus planes y objetivos? Si solo dejó de entrenar, mejor desmarcá «Alumno activo».`)) return;
            await db.remove('athletes', athlete.id);
            nav('/alumnos');
          }}
        />
      </Sheet>

      <Sheet open={!!goal} onClose={() => setGoal(null)} title={goal?.id ? 'Editar objetivo' : 'Nuevo objetivo'}>
        {goal && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const { id: gid, ...draft } = goal;
              if (gid) await db.update('goals', gid, draft);
              else await db.insert('goals', [draft]);
              setGoal(null);
              load();
            }}
          >
            <Field label="Carrera u objetivo">
              <Input required autoFocus={!goal.id} placeholder="10K Montevideo" value={goal.name} onChange={(e) => setGoal({ ...goal, name: e.target.value })} />
            </Field>
            <Field label="Fecha">
              <Input type="date" value={goal.date ?? ''} onChange={(e) => setGoal({ ...goal, date: e.target.value || null })} />
            </Field>
            <Field label="Meta">
              <Input placeholder="Bajar de 50 min" value={goal.target ?? ''} onChange={(e) => setGoal({ ...goal, target: e.target.value || null })} />
            </Field>
            <Field label="Notas">
              <Textarea value={goal.notes ?? ''} onChange={(e) => setGoal({ ...goal, notes: e.target.value || null })} />
            </Field>
            {goal.id && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-5 accent-orange-600" checked={goal.done} onChange={(e) => setGoal({ ...goal, done: e.target.checked })} />
                Ya se corrió / cumplido
              </label>
            )}
            <div className="flex gap-2 pt-2">
              {goal.id && (
                <Button
                  type="button"
                  variant="danger"
                  onClick={async () => {
                    if (!confirm('¿Borrar este objetivo?')) return;
                    await db.remove('goals', goal.id!);
                    setGoal(null);
                    load();
                  }}
                >
                  Borrar
                </Button>
              )}
              <Button type="submit" className="flex-1">
                Guardar
              </Button>
            </div>
          </form>
        )}
      </Sheet>
    </div>
  );
}
