import * as React from 'react';
import { toast } from 'sonner';
import { DatabaseIcon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { Field } from '@/components/field';
import { Page, PageHeader } from '@/components/layout';
import { WhatsAppPreview } from '@/components/whatsapp-preview';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { db, supabase } from '@/lib/db';
import { addDays, buildPlanMessage, defaultSettings, getSettings, mondayOf, saveSettings, type MessageStyle, type Settings, type Theme } from '@/lib/helpers';
import type { Athlete, PlanItem } from '@/lib/types';
import { seedDemo } from '@/lib/seed';
import { pushSettings } from '@/lib/settings-sync';
import { errorMessage } from '@/lib/utils';

export function SettingsPage({ email }: { email?: string }) {
  const [confirm, confirmElement] = useConfirm();
  const [s, setS] = React.useState<Settings>(getSettings());
  const [saving, setSaving] = React.useState(false);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(getSettings());

  const preview = buildPlanMessage({ athlete: SAMPLE_ATHLETE, weekStart: mondayOf(), items: SAMPLE_ITEMS, planNotes: null, goal: undefined, settings: s, nextMonday: SAMPLE_NEXT, today: addDays(mondayOf(), 1) });

  return (
    <Page>
      <PageHeader title="Ajustes" description={db.mode === 'demo' ? 'En modo demo los ajustes se guardan en este dispositivo.' : 'Los textos del mensaje se comparten entre la PC y el celular. La apariencia es de cada dispositivo.'} />

      <Card>
        <CardHeader>
          <CardTitle>Mensaje de WhatsApp</CardTitle>
          <CardDescription>Cómo se arma el mensaje del plan. Usá {'{nombre}'} para el nombre del alumno y {'{semana}'} para las fechas.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <Field label="Estilo de los días" hint="Simple: «Martes 60' de bici», como en WhatsApp. Detallado: con fecha, emoji y km.">
              <ToggleGroup type="single" variant="outline" className="w-full [&>*]:flex-1" value={s.style} onValueChange={(v) => v && set('style', v as MessageStyle)}>
                <ToggleGroupItem value="simple" className="px-1.5 text-[13px] sm:px-3 sm:text-sm">
                  Simple
                </ToggleGroupItem>
                <ToggleGroupItem value="detallado" className="px-1.5 text-[13px] sm:px-3 sm:text-sm">
                  Detallado
                </ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <Field label="Saludo" hint="Arranca la charla. Al enviar lo podés cambiar o agregarle lo de esa semana." htmlFor="s-greet">
              <Textarea id="s-greet" rows={2} value={s.greeting} onChange={(e) => set('greeting', e.target.value)} />
            </Field>
            <Field label="Frase antes de los días" htmlFor="s-intro">
              <Input id="s-intro" value={s.intro} onChange={(e) => set('intro', e.target.value)} />
            </Field>
            <Field label="Despedidas" hint="Una por línea. Al enviar elegís cuál." htmlFor="s-close">
              <Textarea id="s-close" rows={3} value={s.closing} onChange={(e) => set('closing', e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Firma" htmlFor="s-name">
                <Input id="s-name" placeholder="Profe" value={s.coachName} onChange={(e) => set('coachName', e.target.value)} />
              </Field>
              <Field label="Código de país" hint="Uruguay 598, Argentina 549" htmlFor="s-cc">
                <Input id="s-cc" inputMode="numeric" value={s.countryCode} onChange={(e) => set('countryCode', e.target.value.replace(/\D/g, ''))} />
              </Field>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Vista previa</span>
            <WhatsAppPreview text={preview} className="max-w-none" />
          </div>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button variant="ghost" onClick={() => setS({ ...defaultSettings, coachName: s.coachName, countryCode: s.countryCode, theme: s.theme })}>
            Restablecer textos
          </Button>
          <Button
            disabled={!dirty || saving}
            onClick={async () => {
              setSaving(true);
              try {
                await pushSettings(s);
                setS({ ...s });
                toast.success(db.mode === 'demo' ? 'Ajustes guardados' : 'Ajustes guardados en la PC y el celular');
              } catch (e) {
                toast.error(`Se guardaron solo en este dispositivo: ${errorMessage(e)}`);
              } finally {
                setSaving(false);
              }
            }}
          >
            Guardar
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Apariencia</CardTitle>
          <CardDescription>«Sistema» sigue la configuración del celular o la PC.</CardDescription>
        </CardHeader>
        <CardContent>
          <ToggleGroup
            type="single"
            variant="outline"
            className="w-full sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none"
            value={s.theme}
            onValueChange={(v) => {
              if (!v) return;
              const next = { ...getSettings(), theme: v as Theme };
              saveSettings(next);
              set('theme', v as Theme);
            }}
          >
            <ToggleGroupItem value="system" className="gap-1.5 px-1.5 text-[13px] sm:gap-2 sm:px-3 sm:text-sm">
              <MonitorIcon /> Sistema
            </ToggleGroupItem>
            <ToggleGroupItem value="light" className="gap-1.5 px-1.5 text-[13px] sm:gap-2 sm:px-3 sm:text-sm">
              <SunIcon /> Claro
            </ToggleGroupItem>
            <ToggleGroupItem value="dark" className="gap-1.5 px-1.5 text-[13px] sm:gap-2 sm:px-3 sm:text-sm">
              <MoonIcon /> Oscuro
            </ToggleGroupItem>
          </ToggleGroup>
        </CardContent>
      </Card>

      {db.mode === 'demo' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseIcon className="size-4" /> Modo demo
            </CardTitle>
            <CardDescription>
              La app todavía no está conectada a Supabase: los datos se guardan solo en este navegador. Cuando se conecte, la PC y el celular van a compartir los mismos datos.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                await seedDemo();
                toast.success('Se cargaron 4 alumnos y 6 plantillas de ejemplo');
              }}
            >
              Cargar datos de ejemplo
            </Button>
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={async () => {
                if (!(await confirm({ title: '¿Borrar todos los datos de este navegador?', description: 'Se borran alumnos, planes, objetivos y plantillas.', action: 'Borrar todo' }))) return;
                localStorage.removeItem('km-running-demo-v1');
                location.assign('/');
              }}
            >
              Borrar todo
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Cuenta</CardTitle>
            <CardDescription>Conectado como {email}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => supabase!.auth.signOut()}>
              <LogOutIcon /> Cerrar sesión
            </Button>
          </CardFooter>
        </Card>
      )}
      {confirmElement}
    </Page>
  );
}

// Ejemplo para la vista previa (mirado un martes: el lunes sale en pasado)
const SAMPLE_ATHLETE: Athlete = { id: '', created_at: '', name: 'Ana', phone: null, sport: 'running', level: null, notes: null, athlete_notes: null, active: true, user_id: null, invite_code: null, invited_at: null };
const sample = (day: number, type: string, title: string, distance_km: number | null = null): PlanItem => ({ id: String(day) + title, created_at: '', plan_id: '', day, position: 0, type, title, distance_km, duration_min: null, intensity: null, notes: null, completed: null, feedback: null });
const SAMPLE_ITEMS = [sample(0, 'natacion', 'Natación'), sample(1, 'clase', 'Km'), sample(2, 'bici', "60' de bici ritmo medio"), sample(4, 'fuerza', 'Sala'), sample(5, 'rodaje', '15k de corrida continua ritmo medio', 15)];
const SAMPLE_NEXT = [sample(0, 'rodaje', '8k de corrida continua ritmo suave', 8)];
