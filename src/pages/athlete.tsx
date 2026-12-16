import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CalendarDaysIcon, CheckCircle2Icon, MessageCircleIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, TargetIcon, Trash2Icon } from 'lucide-react';
import { AccountCard } from '@/components/account-card';
import { AthleteDialog } from '@/components/athlete-dialog';
import { useConfirm } from '@/components/confirm';
import { Field } from '@/components/field';
import { Page, PageHeader } from '@/components/layout';
import { PageSkeleton } from '@/components/page-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAsync } from '@/hooks/use-async';
import { db } from '@/lib/db';
import { countdown, getSettings, mondayOf, shortDate, sportOf, waLink, waNumber, weekLabel } from '@/lib/helpers';
import type { Goal } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';

type GoalDraft = Omit<Goal, 'id' | 'created_at'> & { id?: string };

export function AthletePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [confirm, confirmElement] = useConfirm();
  const [editing, setEditing] = React.useState(false);
  const [goal, setGoal] = React.useState<GoalDraft | null>(null);

  const { data, loading, reload } = useAsync(async () => {
    const [athlete, goals, plans] = await Promise.all([db.get('athletes', id), db.list('goals', { athlete_id: id }), db.list('week_plans', { athlete_id: id })]);
    const recent = plans.sort((a, b) => b.week_start.localeCompare(a.week_start)).slice(0, 8);
    const items = await db.listIn('plan_items', 'plan_id', recent.map((p) => p.id));
    return {
      athlete,
      goals: goals.sort((a, b) => Number(a.done) - Number(b.done) || (a.date ?? '9').localeCompare(b.date ?? '9')),
      weeks: recent.map((plan) => {
        const its = items.filter((i) => i.plan_id === plan.id);
        const real = its.filter((i) => i.type !== 'descanso');
        return { plan, count: its.length, km: its.reduce((s, i) => s + (Number(i.distance_km) || 0), 0), done: real.filter((i) => i.completed).length, skipped: real.filter((i) => i.completed === false).length, total: real.length };
      }),
    };
  }, [id]);

  if (loading && !data) return <Page><PageSkeleton rows={3} /></Page>;
  const athlete = data?.athlete;
  if (!athlete)
    return (
      <Page>
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Ese alumno no existe</EmptyTitle>
            <EmptyDescription>
              <Link to="/alumnos">Volver a la lista</Link>
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Page>
    );

  const wa = waNumber(athlete.phone, getSettings().countryCode);
  const maxKm = Math.max(1, ...data!.weeks.map((w) => w.km));

  async function remove() {
    if (!(await confirm({ title: `¿Eliminar a ${athlete!.name}?`, description: 'Se borran también sus planes y objetivos. Si solo dejó de entrenar, mejor marcalo como inactivo.' }))) return;
    await db.remove('athletes', athlete!.id);
    toast.success(`${athlete!.name} fue eliminado`);
    navigate('/alumnos', { replace: true });
  }

  return (
    <Page>
      <PageHeader
        crumb={athlete.name}
        title={athlete.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {[sportOf(athlete.sport).label, athlete.level && athlete.level[0].toUpperCase() + athlete.level.slice(1), athlete.phone].filter(Boolean).join(' · ')}
            {!athlete.active && <Badge variant="secondary">Inactivo</Badge>}
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <PencilIcon /> Editar
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Más opciones">
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {wa && (
                  <DropdownMenuItem asChild>
                    <a href={waLink(wa, '')} target="_blank" rel="noreferrer">
                      <MessageCircleIcon /> Abrir chat de WhatsApp
                    </a>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setGoal({ athlete_id: athlete.id, name: '', date: null, target: null, notes: null, done: false })}>
                  <TargetIcon /> Agregar objetivo
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={remove}>
                  <Trash2Icon /> Eliminar alumno
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <Button asChild size="lg" className="sm:self-start">
        <Link to={`/plan/${athlete.id}/${mondayOf()}`}>
          <CalendarDaysIcon /> Plan de esta semana
        </Link>
      </Button>

      {athlete.notes && (
        <Card className="gap-2 py-4">
          <CardHeader className="px-4">
            <CardDescription>Notas internas · solo las ves vos</CardDescription>
          </CardHeader>
          <CardContent className="px-4 text-sm whitespace-pre-wrap">{athlete.notes}</CardContent>
        </Card>
      )}
      {athlete.athlete_notes && (
        <Card className="gap-2 py-4">
          <CardHeader className="px-4">
            <CardDescription>Indicaciones para el alumno · las ve en la app</CardDescription>
          </CardHeader>
          <CardContent className="px-4 text-sm whitespace-pre-wrap">{athlete.athlete_notes}</CardContent>
        </Card>
      )}

      <AccountCard athlete={athlete} onChange={reload} />

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Carreras y objetivos</CardTitle>
          <CardDescription>La próxima aparece en el mensaje del plan con la cuenta regresiva.</CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => setGoal({ athlete_id: athlete.id, name: '', date: null, target: null, notes: null, done: false })}>
              <PlusIcon /> Agregar
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {data!.goals.map((g) => (
            <button key={g.id} onClick={() => setGoal(g)} className={cn('flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted/50', g.done && 'opacity-60')}>
              {g.done ? <CheckCircle2Icon className="size-4 shrink-0 text-success" /> : <TargetIcon className="size-4 shrink-0 text-brand-orange" />}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{g.name}</span>
                <span className="truncate text-xs text-muted-foreground">{[g.date && shortDate(g.date), g.target].filter(Boolean).join(' · ') || 'Sin fecha'}</span>
              </span>
              {g.date && !g.done && <Badge variant="outline">{countdown(g.date)}</Badge>}
            </button>
          ))}
          {data!.goals.length === 0 && <p className="py-2 text-sm text-muted-foreground">Sin carreras ni objetivos cargados.</p>}
        </CardContent>
      </Card>

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Últimas semanas</CardTitle>
          <CardDescription>{athlete.user_id ? 'Kilómetros planificados y lo que marcó como hecho.' : 'Kilómetros planificados por semana.'}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1">
          {data!.weeks.map(({ plan, count, km, done, skipped, total }) => (
            <Link key={plan.id} to={`/plan/${athlete.id}/${plan.week_start}`} className="-mx-2 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-md px-2 py-2 transition-colors hover:bg-muted/50">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm">{weekLabel(plan.week_start)}</span>
                {total > 0 && (done > 0 || skipped > 0) && (
                  <span className="truncate text-xs">
                    <span className="text-success">{done} de {total} hechas</span>
                    {skipped > 0 && <span className="text-destructive"> · {skipped} sin hacer</span>}
                  </span>
                )}
              </span>
              <span className="text-right text-xs text-muted-foreground tabular-nums">
                {count} act. · {Math.round(km * 10) / 10} km
              </span>
              <div className="col-span-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-chart-1" style={{ width: `${(km / maxKm) * 100}%` }} />
                </div>
                <span className={cn('size-1.5 rounded-full', plan.sent_at ? 'bg-success' : count ? 'bg-warning' : 'bg-muted-foreground/40')} title={plan.sent_at ? 'Enviado' : 'Sin enviar'} />
              </div>
            </Link>
          ))}
          {data!.weeks.length === 0 && <p className="py-2 text-sm text-muted-foreground">Todavía no tiene planes.</p>}
        </CardContent>
      </Card>

      <AthleteDialog open={editing} onOpenChange={setEditing} athlete={athlete} onSaved={reload} />
      <GoalDialog goal={goal} onClose={() => setGoal(null)} onSaved={reload} confirm={confirm} />
      {confirmElement}
    </Page>
  );
}

function GoalDialog({ goal, onClose, onSaved, confirm }: { goal: GoalDraft | null; onClose: () => void; onSaved: () => void; confirm: ReturnType<typeof useConfirm>[0] }) {
  const [g, setG] = React.useState<GoalDraft | null>(goal);
  React.useEffect(() => {
    if (goal) setG(goal);
  }, [goal]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!g || !g.name.trim()) return;
    try {
      const { id, ...draft } = g;
      if (id) await db.update('goals', id, draft);
      else await db.insert('goals', [draft]);
      toast.success(id ? 'Objetivo guardado' : 'Objetivo agregado');
      onClose();
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <Dialog open={!!goal} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {g && (
          <form onSubmit={save} className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle>{g.id ? 'Editar objetivo' : 'Nuevo objetivo'}</DialogTitle>
              <DialogDescription>Una carrera o una meta del alumno.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <Field label="Carrera u objetivo" htmlFor="g-name">
                <Input id="g-name" required autoFocus={!g.id} placeholder="10K Montevideo" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha" htmlFor="g-date">
                  <Input id="g-date" type="date" value={g.date ?? ''} onChange={(e) => setG({ ...g, date: e.target.value || null })} />
                </Field>
                <Field label="Meta" htmlFor="g-target">
                  <Input id="g-target" placeholder="Bajar de 50 min" value={g.target ?? ''} onChange={(e) => setG({ ...g, target: e.target.value || null })} />
                </Field>
              </div>
              <Field label="Notas" htmlFor="g-notes">
                <Textarea id="g-notes" rows={2} value={g.notes ?? ''} onChange={(e) => setG({ ...g, notes: e.target.value || null })} />
              </Field>
              {g.id && (
                <label className="flex items-center justify-between gap-4 rounded-lg border p-3">
                  <span className="text-sm font-medium">Ya se corrió o se cumplió</span>
                  <Switch checked={g.done} onCheckedChange={(v) => setG({ ...g, done: v })} />
                </label>
              )}
            </div>
            <DialogFooter className="sm:justify-between">
              {g.id ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    if (!(await confirm({ title: '¿Eliminar este objetivo?' }))) return;
                    await db.remove('goals', g.id!);
                    toast.success('Objetivo eliminado');
                    onClose();
                    onSaved();
                  }}
                >
                  <Trash2Icon /> Eliminar
                </Button>
              ) : (
                <span />
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={!g.name.trim()}>
                  Guardar
                </Button>
              </div>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
