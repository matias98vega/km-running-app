import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, Empty, Input, PageHeader, Spinner, cx } from '../components/ui';
import { db } from '../lib/db';
import { addDays, countdown, mondayOf, nextGoal, planStatus, shortDate, sportOf, weekLabel, type PlanStatus } from '../lib/helpers';
import type { Athlete, Goal, PlanItem, WeekPlan } from '../lib/types';

const STATUS: Record<PlanStatus, { label: string; tone: 'slate' | 'amber' | 'green' }> = {
  none: { label: 'Sin plan', tone: 'slate' },
  draft: { label: 'Sin enviar', tone: 'amber' },
  sent: { label: 'Enviado ✓', tone: 'green' },
};

export default function Week() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const week = params.get('semana') ?? mondayOf();
  const setWeek = (w: string) => setParams(w === mondayOf() ? {} : { semana: w }, { replace: true });

  const [data, setData] = useState<{ athletes: Athlete[]; plans: WeekPlan[]; items: PlanItem[]; goals: Goal[] } | null>(null);
  const [filter, setFilter] = useState<PlanStatus | 'all'>('all');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const [athletes, plans, goals] = await Promise.all([db.list('athletes', { active: true }), db.list('week_plans', { week_start: week }), db.list('goals', { done: false })]);
    const items = await db.listIn('plan_items', 'plan_id', plans.map((p) => p.id));
    setData({ athletes: athletes.sort((a, b) => a.name.localeCompare(b.name)), plans, items, goals });
  }, [week]);
  useEffect(() => {
    setData(null);
    load().catch((e) => alert(e.message));
  }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    return data.athletes.map((a) => {
      const plan = data.plans.find((p) => p.athlete_id === a.id);
      const items = plan ? data.items.filter((i) => i.plan_id === plan.id) : [];
      const km = items.reduce((s, i) => s + (Number(i.distance_km) || 0), 0);
      return { a, plan, status: planStatus(plan, items.length), count: items.length, km, goal: nextGoal(data.goals, a.id) };
    });
  }, [data]);

  const counts = { none: 0, draft: 0, sent: 0 } as Record<PlanStatus, number>;
  rows.forEach((r) => counts[r.status]++);
  const visible = rows.filter((r) => (filter === 'all' || r.status === filter) && r.a.name.toLowerCase().includes(q.toLowerCase()));
  const isCurrent = week === mondayOf();

  return (
    <div>
      <PageHeader
        title="Semana"
        subtitle={
          <div className="flex items-center gap-1">
            <button className="grid size-8 place-items-center rounded-full text-lg hover:bg-slate-200 dark:hover:bg-slate-800" onClick={() => setWeek(addDays(week, -7))} aria-label="Semana anterior">
              ‹
            </button>
            <span className="font-medium text-slate-700 dark:text-slate-200">{weekLabel(week)}</span>
            <button className="grid size-8 place-items-center rounded-full text-lg hover:bg-slate-200 dark:hover:bg-slate-800" onClick={() => setWeek(addDays(week, 7))} aria-label="Semana siguiente">
              ›
            </button>
            {!isCurrent && (
              <button className="ml-1 text-xs font-semibold text-brand-600 underline" onClick={() => setWeek(mondayOf())}>
                hoy
              </button>
            )}
          </div>
        }
      />

      {!data ? (
        <Spinner />
      ) : data.athletes.length === 0 ? (
        <Empty>
          Todavía no hay alumnos.
          <div className="mt-3">
            <Button onClick={() => nav('/alumnos?nuevo=1')}>Agregar el primero</Button>
          </div>
        </Empty>
      ) : (
        <>
          {/* Progreso */}
          <Card className="mb-3">
            <div className="flex items-baseline justify-between">
              <div className="font-display text-4xl font-bold">
                {counts.sent}
                <span className="text-xl text-slate-400">/{rows.length}</span>
              </div>
              <div className="text-sm text-slate-500">planes enviados</div>
            </div>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="bg-emerald-500" style={{ width: `${(counts.sent / rows.length) * 100}%` }} />
              <div className="bg-amber-400" style={{ width: `${(counts.draft / rows.length) * 100}%` }} />
            </div>
          </Card>

          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {(['all', 'none', 'draft', 'sent'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cx(
                  'shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ring-1',
                  filter === f ? 'bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900' : 'bg-white ring-slate-200 dark:bg-slate-900 dark:ring-slate-700',
                )}
              >
                {f === 'all' ? `Todos ${rows.length}` : `${STATUS[f].label.replace(' ✓', '')} ${counts[f]}`}
              </button>
            ))}
          </div>
          {rows.length > 8 && <Input className="mb-3" placeholder="Buscar alumno…" value={q} onChange={(e) => setQ(e.target.value)} />}

          <div className="space-y-2">
            {visible.map(({ a, status, count, km, goal }) => (
              <Card key={a.id} onClick={() => nav(`/plan/${a.id}/${week}`)} className="flex items-center gap-3">
                <div className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-xl dark:bg-slate-800">{sportOf(a.sport).emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{a.name}</div>
                  <div className="truncate text-xs text-slate-500">
                    {count > 0 ? `${count} actividades${km ? ` · ${Math.round(km * 10) / 10} km` : ''}` : 'Sin actividades'}
                    {goal?.date && ` · 🎯 ${goal.name} ${shortDate(goal.date)} (${countdown(goal.date)})`}
                  </div>
                </div>
                <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
              </Card>
            ))}
            {visible.length === 0 && <Empty>No hay alumnos con ese filtro.</Empty>}
          </div>
        </>
      )}
    </div>
  );
}
