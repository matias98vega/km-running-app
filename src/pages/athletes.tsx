import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRightIcon, PlusIcon, SearchIcon, UsersIcon } from 'lucide-react';
import { AthleteDialog } from '@/components/athlete-dialog';
import { Page, PageHeader } from '@/components/layout';
import { PageSkeleton } from '@/components/page-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAsync } from '@/hooks/use-async';
import { db } from '@/lib/db';
import { SPORTS, countdown, nextGoal, sportOf } from '@/lib/helpers';
import { sportIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

export function AthletesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = React.useState('');
  const [sport, setSport] = React.useState('all');
  const [status, setStatus] = React.useState<'active' | 'inactive' | 'all'>('active');
  const creating = params.get('nuevo') === '1';

  const { data, loading } = useAsync(async () => {
    const [athletes, goals] = await Promise.all([db.list('athletes'), db.list('goals', { done: false })]);
    return { athletes: athletes.sort((a, b) => a.name.localeCompare(b.name, 'es')), goals };
  }, []);

  const q = search.trim().toLowerCase();
  const visible = (data?.athletes ?? []).filter(
    (a) => (status === 'all' || a.active === (status === 'active')) && (sport === 'all' || a.sport === sport) && a.name.toLowerCase().includes(q),
  );
  const activeCount = data?.athletes.filter((a) => a.active).length ?? 0;

  return (
    <Page>
      <PageHeader
        title="Alumnos"
        description={data ? `${activeCount} ${activeCount === 1 ? 'alumno activo' : 'alumnos activos'}` : undefined}
        actions={
          <Button onClick={() => setParams({ nuevo: '1' })}>
            <PlusIcon /> Nuevo alumno
          </Button>
        }
      />

      {loading && !data ? (
        <PageSkeleton />
      ) : data!.athletes.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>Todavía no hay alumnos</EmptyTitle>
            <EmptyDescription>Cargá a cada alumno con su celular, deporte y observaciones.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => setParams({ nuevo: '1' })}>
              <PlusIcon /> Nuevo alumno
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <InputGroup className="sm:flex-1">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput placeholder="Buscar por nombre…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </InputGroup>
            <div className="grid grid-cols-[3fr_2fr] gap-3 sm:flex">
              <Select value={sport} onValueChange={setSport}>
                <SelectTrigger className="sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los deportes</SelectItem>
                  {SPORTS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger className="sm:w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activos</SelectItem>
                  <SelectItem value="inactive">Inactivos</SelectItem>
                  <SelectItem value="all">Todos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Card className="gap-0 overflow-hidden py-0">
            {visible.map((a) => {
              const g = nextGoal(data!.goals, a.id);
              const Icon = sportIcon(a.sport);
              return (
                <Link key={a.id} to={`/alumnos/${a.id}`} className={cn('flex items-center gap-3 border-b px-4 py-3 transition-colors last:border-b-0 hover:bg-muted/50 active:bg-muted', !a.active && 'opacity-60')}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{a.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {[sportOf(a.sport).label, a.level && a.level[0].toUpperCase() + a.level.slice(1), g?.date && `${g.name} (${countdown(g.date)})`].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {!a.active && <Badge variant="secondary">Inactivo</Badge>}
                  {!a.phone && <Badge variant="warning">Sin celular</Badge>}
                  <ChevronRightIcon className="hidden size-4 text-muted-foreground sm:block" />
                </Link>
              );
            })}
            {visible.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No hay alumnos que coincidan.</p>}
          </Card>
        </>
      )}

      <AthleteDialog open={creating} onOpenChange={(o) => !o && setParams({}, { replace: true })} onSaved={(a) => navigate(`/alumnos/${a.id}`, { replace: true })} />
    </Page>
  );
}
