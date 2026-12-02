import { useEffect, useState } from 'react';
import { WorkoutForm, emptyWorkout } from '../components/WorkoutForm';
import { Button, Card, Empty, PageHeader, Sheet, Spinner } from '../components/ui';
import { db } from '../lib/db';
import { activityOf, workoutSummary } from '../lib/helpers';
import type { WorkoutTemplate } from '../lib/types';

export default function Templates() {
  const [list, setList] = useState<WorkoutTemplate[] | null>(null);
  const [editing, setEditing] = useState<WorkoutTemplate | 'new' | null>(null);

  const load = () => db.list('workout_templates').then((t) => setList(t.sort((a, b) => a.name.localeCompare(b.name))));
  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  return (
    <div>
      <PageHeader title="Plantillas" subtitle="Entrenamientos que usás seguido" action={<Button onClick={() => setEditing('new')}>+ Nueva</Button>} />
      {!list ? (
        <Spinner />
      ) : (
        <div className="space-y-2">
          {list.map((t) => (
            <Card key={t.id} onClick={() => setEditing(t)} className="flex items-start gap-3">
              <span className="text-2xl">{activityOf(t.type).emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t.name}</div>
                {workoutSummary(t) && <div className="text-xs text-slate-500">{workoutSummary(t)}</div>}
                {t.notes && <div className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{t.notes}</div>}
              </div>
            </Card>
          ))}
          {list.length === 0 && <Empty>Creá plantillas como «Fondo largo» o «Pasadas 6×1000» para armar los planes más rápido.</Empty>}
        </div>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nueva plantilla' : 'Editar plantilla'}>
        {editing && (
          <WorkoutForm
            key={editing === 'new' ? 'new' : editing.id}
            titleLabel="Nombre de la plantilla"
            initial={editing === 'new' ? emptyWorkout() : { ...editing, title: editing.name }}
            onSubmit={async ({ title, ...w }) => {
              if (editing === 'new') await db.insert('workout_templates', [{ ...w, name: title }]);
              else await db.update('workout_templates', editing.id, { ...w, name: title });
              setEditing(null);
              load();
            }}
            onDelete={
              editing === 'new'
                ? undefined
                : async () => {
                    if (!confirm(`¿Borrar la plantilla «${editing.name}»? Los planes ya armados no cambian.`)) return;
                    await db.remove('workout_templates', editing.id);
                    setEditing(null);
                    load();
                  }
            }
          />
        )}
      </Sheet>
    </div>
  );
}
