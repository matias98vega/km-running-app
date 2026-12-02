import { useState } from 'react';
import { Button, Card, Field, Input, PageHeader, Textarea } from '../components/ui';
import { db, supabase } from '../lib/db';
import { buildPlanMessage, defaultSettings, getSettings, mondayOf, saveSettings } from '../lib/helpers';
import { seedDemo } from '../lib/seed';

export default function SettingsPage({ email }: { email?: string }) {
  const [s, setS] = useState(getSettings());
  const [saved, setSaved] = useState(false);
  const set = (k: keyof typeof s, v: string) => {
    setS({ ...s, [k]: v });
    setSaved(false);
  };

  const preview = buildPlanMessage({
    athlete: { id: '', name: 'Ana Pereira', phone: null, sport: 'running', level: null, notes: null, active: true, created_at: '' },
    weekStart: mondayOf(),
    items: [],
    planNotes: null,
    goal: undefined,
    settings: s,
  })
    .split('\n')
    .filter((_l, i, a) => i < 2 || i >= a.length - 2)
    .join('\n');

  return (
    <div>
      <PageHeader title="Ajustes" />
      <div className="space-y-4">
        <Card className="space-y-3">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">Mensaje de WhatsApp</h2>
          <Field label="Tu nombre (firma)">
            <Input value={s.coachName} onChange={(e) => set('coachName', e.target.value)} placeholder="Profe Vega" />
          </Field>
          <Field label="Saludo" hint="{nombre} = nombre del alumno · {semana} = fechas de la semana">
            <Textarea rows={2} value={s.greeting} onChange={(e) => set('greeting', e.target.value)} />
          </Field>
          <Field label="Despedida">
            <Textarea rows={2} value={s.closing} onChange={(e) => set('closing', e.target.value)} />
          </Field>
          <Field label="Código de país" hint="Se agrega a los celulares que no empiezan con +. Uruguay 598, Argentina 549.">
            <Input inputMode="numeric" value={s.countryCode} onChange={(e) => set('countryCode', e.target.value.replace(/\D/g, ''))} />
          </Field>
          <pre className="whitespace-pre-wrap rounded-xl bg-[#e7ffdb] p-3 font-sans text-sm text-slate-800">{preview.replace('😴 Descanso', '…')}</pre>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setS({ ...defaultSettings, coachName: s.coachName })}>
              Restablecer
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                saveSettings(s);
                setSaved(true);
              }}
            >
              {saved ? 'Guardado ✓' : 'Guardar'}
            </Button>
          </div>
        </Card>

        {db.mode === 'demo' ? (
          <Card className="space-y-3">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">Modo demo</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              La app todavía no está conectada a Supabase: los datos se guardan solo en este navegador. Cuando se configure Supabase, la PC y el celular van a compartir los mismos datos.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={async () => (await seedDemo(), location.assign('/'))}>
                Cargar ejemplo
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (!confirm('¿Borrar todos los datos de este navegador?')) return;
                  localStorage.removeItem('km-running-demo-v1');
                  location.assign('/');
                }}
              >
                Borrar todo
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="space-y-3">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">Cuenta</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">Conectado como {email}</p>
            <Button variant="secondary" className="w-full" onClick={() => supabase!.auth.signOut()}>
              Cerrar sesión
            </Button>
          </Card>
        )}
        <p className="text-center text-xs text-slate-400">KM Running · v0.1</p>
      </div>
    </div>
  );
}
