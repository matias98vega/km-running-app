import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClockIcon, CircleCheckIcon, MegaphoneIcon, MoonIcon, StickyNoteIcon, TargetIcon } from 'lucide-react';
import { Page, PageHeader } from '@/components/layout';
import { PageSkeleton } from '@/components/page-skeleton';
import { ReportDialog, ReportLine } from '@/components/report';
import { ActivityBadge } from '@/components/workout-form';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useAsync } from '@/hooks/use-async';
import type { MyProfile } from '@/lib/account';
import { db } from '@/lib/db';
import { DAYS, addDays, countdown, extraSummary, fromISO, mondayOf, nextGoal, shortDate, toISO, weekLabel } from '@/lib/helpers';
import type { PlanItem } from '@/lib/types';
import { cn } from '@/lib/utils';
import { WeekNav } from './week';

/** "Mi semana" del alumno: lo de hoy arriba y la semana completa. Tocando una actividad cuenta si la hizo y cómo le fue. */
export function AthleteWeekPage({ profile }: { profile: MyProfile }) {
  const [params] = useSearchParams();
  const week = params.get('semana') ?? mondayOf();
  const today = toISO(new Date());
  const isCurrent = week === mondayOf();

  // las políticas de Supabase ya limitan todo a sus propios datos; el filtro por id es por claridad
  const [reporting, setReporting] = React.useState<PlanItem | null>(null);
  const { data, loading, setData } = useAsync(async () => {
    const [plans, goals] = await Promise.all([db.list('week_plans', { athlete_id: profile.id, week_start: week }), db.list('goals', { athlete_id: profile.id, done: false })]);
    const plan = plans[0] ?? null;
    const items = plan ? await db.list('plan_items', { plan_id: plan.id }) : [];
    return { plan, items, goal: nextGoal(goals, profile.id) };
  }, [week, profile.id]);

  const firstName = profile.name.split(' ')[0];
  const byDay = (d: number) => (data?.items ?? []).filter((i) => i.day === d).sort((a, b) => a.position - b.position);
  const todayIdx = isCurrent ? (new Date().getDay() + 6) % 7 : -1;
  const done = (data?.items ?? []).filter((i) => i.completed).length;
  const pending = (data?.items ?? []).filter((i) => i.completed == null && addDays(week, i.day) <= today && i.type !== 'descanso').length;

  return (
    <Page>
      <PageHeader
        title={isCurrent ? `¡Hola, ${firstName}!` : 'Mi semana'}
        description={`Semana del ${weekLabel(week)}`}
        actions={<WeekNav week={week} to={(w) => (w === mondayOf() ? '/' : `/?semana=${w}`)} />}
      />

      {loading && !data ? (
        <PageSkeleton rows={3} />
      ) : (
        <>
          {data?.goal?.date && (
            <Card className="flex-row items-center gap-3 px-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-orange/10 text-brand-orange">
                <TargetIcon className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm leading-tight font-medium">{data.goal.name}</span>
                <span className="text-xs text-muted-foreground">{[shortDate(data.goal.date), data.goal.target].filter(Boolean).join(' · ')}</span>
                <Badge variant="outline" className="mt-1">{countdown(data.goal.date)}</Badge>
              </div>
            </Card>
          )}

          {profile.athlete_notes && (
            <Note icon={MegaphoneIcon} title={profile.coach_name ? `Indicaciones de ${profile.coach_name}` : 'Indicaciones de tu entrenador'} text={profile.athlete_notes} />
          )}

          {!data?.plan || data.items.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia>
                  <CalendarClockIcon />
                </EmptyMedia>
                <EmptyTitle>Todavía no hay plan para esta semana</EmptyTitle>
                <EmptyDescription>Cuando tu entrenador lo cargue, lo vas a ver acá.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              {data.plan.notes && <Note icon={StickyNoteIcon} title="Nota de la semana" text={data.plan.notes} />}

              {(done > 0 || pending > 0) && (
                <p className="-mb-1 text-sm text-muted-foreground">
                  {done > 0 && <span className="font-medium text-success">{done === 1 ? '1 actividad hecha' : `${done} actividades hechas`}</span>}
                  {done > 0 && pending > 0 && ' · '}
                  {pending > 0 && <span className="font-medium text-brand-orange">{pending === 1 ? '1 para contar cómo te fue' : `${pending} para contar cómo te fue`}</span>}
                </p>
              )}

              {todayIdx >= 0 && (
                <section className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold">Hoy, {DAYS[todayIdx].toLowerCase()}</h2>
                  <DayCard items={byDay(todayIdx)} highlight ask onReport={setReporting} />
                </section>
              )}

              <section className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold">Toda la semana</h2>
                <div className="grid gap-3 lg:grid-cols-2">
                  {DAYS.map((name, d) => {
                    const iso = addDays(week, d);
                    return (
                      <DayCard
                        key={d}
                        items={byDay(d)}
                        title={
                          <>
                            {name}<span className="ml-1 font-normal text-muted-foreground">{fromISO(iso).getDate()}</span>
                            {iso === today && (
                              <Badge variant="secondary" className="ml-2">
                                Hoy
                              </Badge>
                            )}
                          </>
                        }
                        muted={iso < today && byDay(d).every((i) => i.completed != null || i.type === 'descanso')}
                        ask={iso <= today}
                        onReport={setReporting}
                      />
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </>
      )}
      <ReportDialog item={reporting} onClose={() => setReporting(null)} onSaved={(it) => data && setData({ ...data, items: data.items.map((x) => (x.id === it.id ? it : x)) })} />
    </Page>
  );
}

function Note({ icon: Icon, title, text }: { icon: typeof MegaphoneIcon; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border bg-muted/40 px-4 py-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        <span className="text-sm whitespace-pre-wrap">{text}</span>
      </div>
    </div>
  );
}

function DayCard({ items, title, highlight, muted, ask, onReport }: { items: PlanItem[]; title?: React.ReactNode; highlight?: boolean; muted?: boolean; ask?: boolean; onReport: (it: PlanItem) => void }) {
  return (
    <Card className={cn('gap-2 py-3', highlight && 'border-foreground/20 shadow-md', muted && 'opacity-70')}>
      {title && <div className="flex items-center px-4 text-sm font-semibold">{title}</div>}
      <div className="flex flex-col gap-1 px-2">
        {items.length === 0 ? (
          <span className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
            <MoonIcon className="size-4" /> Descanso
          </span>
        ) : (
          items.map((it) => (
            <button key={it.id} type="button" onClick={() => onReport(it)} className="flex items-start gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-muted/60 active:bg-muted">
              <ActivityBadge type={it.type} className={cn(it.completed === true && 'bg-success/15 text-success', it.completed === false && 'bg-destructive/10 text-destructive')} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('font-medium', highlight ? 'text-base' : 'text-sm')}>{it.title}</span>
                {extraSummary(it) && <span className="text-xs text-muted-foreground">{extraSummary(it)}</span>}
                {it.notes && <span className="mt-0.5 text-sm whitespace-pre-wrap text-muted-foreground">{it.notes}</span>}
                <ReportLine item={it} who="athlete" />
                {ask && it.completed == null && it.type !== 'descanso' && (
                  <span className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full bg-brand-orange/10 px-2.5 py-1 text-xs font-medium text-brand-orange">
                    <CircleCheckIcon className="size-3.5" /> ¿La hiciste? Contá cómo te fue
                  </span>
                )}
              </span>
            </button>
          ))
        )}
      </div>
    </Card>
  );
}
