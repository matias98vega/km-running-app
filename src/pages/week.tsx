import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon, ChevronRightIcon as GoIcon, SearchIcon, TargetIcon, UsersIcon } from 'lucide-react';
import { Page, PageHeader } from '@/components/layout';
import { PageSkeleton } from '@/components/page-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Progress } from '@/components/ui/progress';
import { TOGGLE_ON_PRIMARY, ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAsync } from '@/hooks/use-async';
import { db } from '@/lib/db';
import { addDays, countdown, mondayOf, nextGoal, planStatus, shortDate, weekLabel, type PlanStatus } from '@/lib/helpers';
import { sportIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

export const STATUS: Record<PlanStatus, { label: string; variant: 'outline' | 'warning' | 'success' }> = {
  none: { label: 'Sin plan', variant: 'outline' },
  draft: { label: 'Sin enviar', variant: 'warning' },
  sent: { label: 'Enviado', variant: 'success' },
};

export function WeekNav({ week, to }: { week: string; to: (w: string) => string }) {
  const isCurrent = week === mondayOf();
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" className="size-8" asChild>
        <Link replace to={to(addDays(week, -7))} aria-label="Semana anterior">
          <ChevronLeftIcon />
        </Link>
      </Button>
      <Button variant="outline" size="icon" className="size-8" asChild>
        <Link replace to={to(addDays(week, 7))} aria-label="Semana siguiente">
          <ChevronRightIcon />
        </Link>
      </Button>
      {!isCurrent && (
        <Button variant="ghost" size="sm" asChild>
          <Link replace to={to(mondayOf())}>
            Esta semana
          </Link>
        </Button>
      )}
    </div>
  );
}

export function WeekPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const week = params.get('semana') ?? mondayOf();
  const [filter, setFilter] = React.useState<PlanStatus | 'all'>('all');
  const [search, setSearch] = React.useState('');

  const { data, loading } = useAsync(async () => {
    const [athletes, plans, goals] = await Promise.all([db.list('athletes', { active: true }), db.list('week_plans', { week_start: week }), db.list('goals', { done: false })]);
    const items = await db.listIn('plan_items', 'plan_id', plans.map((p) => p.id));
    return athletes
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      .map((a) => {
        const plan = plans.find((p) => p.athlete_id === a.id);
        const its = plan ? items.filter((i) => i.plan_id === plan.id) : [];
        return { a, status: planStatus(plan, its.length), count: its.length, km: its.reduce((s, i) => s + (Number(i.distance_km) || 0), 0), goal: nextGoal(goals, a.id) };
      });
  }, [week]);

  const rows = data ?? [];
  const counts: Record<PlanStatus, number> = { none: 0, draft: 0, sent: 0 };
  rows.forEach((r) => counts[r.status]++);
  const q = search.trim().toLowerCase();
  const visible = rows.filter((r) => (filter === 'all' || r.status === filter) && r.a.name.toLowerCase().includes(q));

  return (
    <Page>
      <PageHeader title={`Semana del ${weekLabel(week)}`} description="Tocá un alumno para armar o enviar su plan." actions={<WeekNav week={week} to={(w) => (w === mondayOf() ? '/' : `/?semana=${w}`)} />} />

      {loading && !data ? (
        <PageSkeleton />
      ) : rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>Todavía no hay alumnos</EmptyTitle>
            <EmptyDescription>Agregá a los alumnos del grupo para empezar a armar sus planes.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => navigate('/alumnos?nuevo=1')}>Agregar alumno</Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {(['sent', 'draft', 'none'] as const).map((s) => (
              <Card key={s} className="gap-1 px-4 py-3">
                <span className="text-xs text-muted-foreground">{STATUS[s].label}</span>
                <span className="text-2xl font-semibold tabular-nums">{counts[s]}</span>
              </Card>
            ))}
          </div>
          <div className="-mt-3 flex items-center gap-3">
            <Progress value={(counts.sent / rows.length) * 100} className="h-1.5" />
            <span className="shrink-0 text-xs text-muted-foreground">
              {counts.sent} de {rows.length} enviados
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <InputGroup className="sm:max-w-xs">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput placeholder="Buscar alumno…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </InputGroup>
            <ToggleGroup type="single" variant="outline" value={filter} onValueChange={(v) => v && setFilter(v as typeof filter)} className="w-full sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
              <ToggleGroupItem className={cn(TOGGLE_ON_PRIMARY, "px-1.5 text-[13px] sm:px-3 sm:text-sm")} value="all">
                Todos
              </ToggleGroupItem>
              <ToggleGroupItem className={cn(TOGGLE_ON_PRIMARY, "px-1.5 text-[13px] sm:px-3 sm:text-sm")} value="none">
                Sin plan
              </ToggleGroupItem>
              <ToggleGroupItem className={cn(TOGGLE_ON_PRIMARY, "px-1.5 text-[13px] sm:px-3 sm:text-sm")} value="draft">
                Sin enviar
              </ToggleGroupItem>
              <ToggleGroupItem className={cn(TOGGLE_ON_PRIMARY, "px-1.5 text-[13px] sm:px-3 sm:text-sm")} value="sent">
                Enviados
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <Card className="gap-0 overflow-hidden py-0">
            {visible.map(({ a, status, count, km, goal }) => {
              const Icon = sportIcon(a.sport);
              return (
                <Link key={a.id} to={`/plan/${a.id}/${week}`} className="flex items-center gap-3 border-b px-4 py-3 transition-colors last:border-b-0 hover:bg-muted/50 active:bg-muted">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{a.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {count > 0 ? `${count} ${count === 1 ? 'actividad' : 'actividades'}${km ? ` · ${Math.round(km * 10) / 10} km` : ''}` : 'Sin actividades'}
                      {goal?.date && (
                        <>
                          {' · '}
                          <TargetIcon className="mb-px inline size-3" /> {goal.name}, {shortDate(goal.date)} ({countdown(goal.date)})
                        </>
                      )}
                    </span>
                  </div>
                  <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
                  <GoIcon className="hidden size-4 text-muted-foreground sm:block" />
                </Link>
              );
            })}
            {visible.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No hay alumnos con ese filtro.</p>}
          </Card>
        </>
      )}
    </Page>
  );
}
