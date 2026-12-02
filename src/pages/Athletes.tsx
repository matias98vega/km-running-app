import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AthleteForm, emptyAthlete } from '../components/AthleteForm';
import { Badge, Button, Card, Empty, Input, PageHeader, Sheet, Spinner, cx } from '../components/ui';
import { db } from '../lib/db';
import { SPORTS, countdown, nextGoal, sportOf } from '../lib/helpers';
import type { Athlete, Goal } from '../lib/types';

export default function Athletes() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [athletes, setAthletes] = useState<Athlete[] | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [q, setQ] = useState('');
  const [sport, setSport] = useState<string>('all');
  const [showInactive, setShowInactive] = useState(false);
  const creating = params.get('nuevo') === '1';

  const load = useCallback(async () => {
    const [a, g] = await Promise.all([db.list('athletes'), db.list('goals', { done: false })]);
    setAthletes(a.sort((x, y) => x.name.localeCompare(y.name)));
    setGoals(g);
  }, []);
  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, [load]);

  const sportsInUse = SPORTS.filter((s) => athletes?.some((a) => a.sport === s.value));
  const visible = (athletes ?? []).filter(
    (a) => (showInactive || a.active) && (sport === 'all' || a.sport === sport) && a.name.toLowerCase().includes(q.toLowerCase()),
  );
  const inactiveCount = (athletes ?? []).filter((a) => !a.active).length;

  return (
    <div>
      <PageHeader title="Alumnos" subtitle={athletes ? `${athletes.filter((a) => a.active).length} activos` : undefined} action={<Button onClick={() => setParams({ nuevo: '1' })}>+ Nuevo</Button>} />

      {!athletes ? (
        <Spinner />
      ) : (
        <>
          <Input className="mb-3" placeholder="Buscar por nombre…" value={q} onChange={(e) => setQ(e.target.value)} />
          {sportsInUse.length > 1 && (
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {[{ value: 'all', label: 'Todos', emoji: '' }, ...sportsInUse].map((s) => (
                <button
                  key={s.value}
                  onClick={() => setSport(s.value)}
                  className={cx(
                    'shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ring-1',
                    sport === s.value ? 'bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900' : 'bg-white ring-slate-200 dark:bg-slate-900 dark:ring-slate-700',
                  )}
                >
                  {s.emoji} {s.label}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {visible.map((a) => {
              const g = nextGoal(goals, a.id);
              return (
                <Card key={a.id} onClick={() => nav(`/alumnos/${a.id}`)} className={cx('flex items-center gap-3', !a.active && 'opacity-60')}>
                  <div className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-xl dark:bg-slate-800">{sportOf(a.sport).emoji}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{a.name}</div>
                    <div className="truncate text-xs text-slate-500">
                      {[sportOf(a.sport).label, a.level].filter(Boolean).join(' · ')}
                      {g?.date && ` · 🎯 ${g.name} (${countdown(g.date)})`}
                    </div>
                  </div>
                  {!a.active && <Badge>Inactivo</Badge>}
                  {!a.phone && <Badge tone="amber">Sin celular</Badge>}
                </Card>
              );
            })}
            {athletes.length === 0 && <Empty>Agregá a tus alumnos con el botón «+ Nuevo».</Empty>}
            {athletes.length > 0 && visible.length === 0 && <Empty>No hay coincidencias.</Empty>}
          </div>
          {inactiveCount > 0 && (
            <button className="mt-4 w-full text-center text-sm text-slate-500 underline" onClick={() => setShowInactive((v) => !v)}>
              {showInactive ? 'Ocultar inactivos' : `Mostrar ${inactiveCount} inactivos`}
            </button>
          )}
        </>
      )}

      <Sheet open={creating} onClose={() => setParams({}, { replace: true })} title="Nuevo alumno">
        <AthleteForm
          initial={emptyAthlete()}
          onSubmit={async (draft) => {
            const [a] = await db.insert('athletes', [draft]);
            setParams({}, { replace: true });
            nav(`/alumnos/${a.id}`);
          }}
        />
      </Sheet>
    </div>
  );
}
