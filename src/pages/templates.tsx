import * as React from 'react';
import { toast } from 'sonner';
import { ClipboardListIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { Page, PageHeader } from '@/components/layout';
import { PageSkeleton } from '@/components/page-skeleton';
import { ActivityBadge, WorkoutFieldsForm, emptyWorkout, type WorkoutDraft } from '@/components/workout-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useAsync } from '@/hooks/use-async';
import { db } from '@/lib/db';
import { activityOf, workoutSummary } from '@/lib/helpers';
import type { WorkoutTemplate } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

export function TemplatesPage() {
  const [confirm, confirmElement] = useConfirm();
  const [editing, setEditing] = React.useState<WorkoutTemplate | 'new' | null>(null);
  const [draft, setDraft] = React.useState<WorkoutDraft>(emptyWorkout());
  const { data, loading, reload } = useAsync(() => db.list('workout_templates').then((t) => t.sort((a, b) => a.name.localeCompare(b.name, 'es'))), []);

  const open = (t: WorkoutTemplate | 'new') => {
    setDraft(t === 'new' ? emptyWorkout() : { title: t.name, type: t.type, distance_km: t.distance_km, duration_min: t.duration_min, intensity: t.intensity, notes: t.notes });
    setEditing(t);
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { title, ...w } = draft;
    const name = title.trim() || activityOf(w.type).label;
    try {
      if (editing === 'new') await db.insert('workout_templates', [{ ...w, name }]);
      else if (editing) await db.update('workout_templates', editing.id, { ...w, name });
      toast.success(editing === 'new' ? `Se creó la plantilla «${name}»` : 'Plantilla guardada');
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <Page>
      <PageHeader
        title="Plantillas"
        description="Entrenamientos que usás seguido, para armar los planes más rápido. Cambiar una plantilla no cambia los planes ya armados."
        actions={
          <Button onClick={() => open('new')}>
            <PlusIcon /> Nueva plantilla
          </Button>
        }
      />
      {loading && !data ? (
        <PageSkeleton />
      ) : data!.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              <ClipboardListIcon />
            </EmptyMedia>
            <EmptyTitle>No hay plantillas</EmptyTitle>
            <EmptyDescription>Creá plantillas como «Fondo largo» o «Pasadas 6×1000».</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => open('new')}>
              <PlusIcon /> Nueva plantilla
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          {data!.map((t) => (
            <button key={t.id} onClick={() => open(t)} className="flex items-start gap-3 border-b px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/50 active:bg-muted">
              <ActivityBadge type={t.type} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium">{t.name}</span>
                <span className="text-xs text-muted-foreground">{[activityOf(t.type).label, workoutSummary(t)].filter(Boolean).join(' · ')}</span>
                {t.notes && <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground italic">{t.notes}</span>}
              </span>
            </button>
          ))}
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <form onSubmit={save} className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle>{editing === 'new' ? 'Nueva plantilla' : 'Editar plantilla'}</DialogTitle>
              <DialogDescription>Al agregarla a un plan se puede ajustar para cada alumno.</DialogDescription>
            </DialogHeader>
            <WorkoutFieldsForm value={draft} onChange={setDraft} titleLabel="Nombre" />
            <DialogFooter className="sm:justify-between">
              {editing && editing !== 'new' ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    if (!(await confirm({ title: `¿Eliminar la plantilla «${editing.name}»?`, description: 'Los planes ya armados no cambian.' }))) return;
                    await db.remove('workout_templates', editing.id);
                    toast.success('Plantilla eliminada');
                    setEditing(null);
                    reload();
                  }}
                >
                  <Trash2Icon /> Eliminar
                </Button>
              ) : (
                <span />
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancelar
                </Button>
                <Button type="submit">Guardar</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {confirmElement}
    </Page>
  );
}
