import * as React from 'react';
import { CheckCircle2Icon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon, TargetIcon } from 'lucide-react';
import { Page, PageHeader } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAsync } from '@/hooks/use-async';
import type { MyProfile } from '@/lib/account';
import { db, supabase } from '@/lib/db';
import { countdown, getSettings, saveSettings, shortDate, sportOf, type Theme } from '@/lib/helpers';
import { cn } from '@/lib/utils';

export function AthleteProfilePage({ profile, email }: { profile: MyProfile; email?: string }) {
  const [theme, setTheme] = React.useState<Theme>(getSettings().theme);
  const { data: goals } = useAsync(
    () => db.list('goals', { athlete_id: profile.id }).then((g) => g.sort((a, b) => Number(a.done) - Number(b.done) || (a.date ?? '9').localeCompare(b.date ?? '9'))),
    [profile.id],
  );

  return (
    <Page>
      <PageHeader
        title={profile.name}
        description={[sportOf(profile.sport).label, profile.level && profile.level[0].toUpperCase() + profile.level.slice(1), profile.coach_name && `Entrenador: ${profile.coach_name}`].filter(Boolean).join(' · ')}
      />

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Carreras y objetivos</CardTitle>
          <CardDescription>Los carga tu entrenador.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(goals ?? []).map((g) => (
            <div key={g.id} className={cn('flex items-center gap-3 rounded-lg border px-3 py-2.5', g.done && 'opacity-60')}>
              {g.done ? <CheckCircle2Icon className="size-4 shrink-0 text-success" /> : <TargetIcon className="size-4 shrink-0 text-brand-orange" />}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm leading-tight font-medium">{g.name}</span>
                <span className="text-xs text-muted-foreground">{[g.date && shortDate(g.date), g.target].filter(Boolean).join(' · ') || 'Sin fecha'}</span>
                {g.date && !g.done && (
                  <Badge variant="outline" className="mt-1">
                    {countdown(g.date)}
                  </Badge>
                )}
              </span>
            </div>
          ))}
          {goals && goals.length === 0 && <p className="py-2 text-sm text-muted-foreground">Todavía no hay carreras cargadas.</p>}
        </CardContent>
      </Card>

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Apariencia</CardTitle>
        </CardHeader>
        <CardContent>
          <ToggleGroup
            type="single"
            variant="outline"
            className="w-full sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none"
            value={theme}
            onValueChange={(v) => {
              if (!v) return;
              saveSettings({ ...getSettings(), theme: v as Theme });
              setTheme(v as Theme);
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

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Cuenta</CardTitle>
          <CardDescription>{email}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => supabase?.auth.signOut()}>
            <LogOutIcon /> Cerrar sesión
          </Button>
        </CardContent>
      </Card>
    </Page>
  );
}
