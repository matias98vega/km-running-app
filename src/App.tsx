import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { Toaster } from 'sonner';
import { Button } from '@/components/ui/button';
import { ATHLETE_NAV, Layout } from '@/components/layout';
import { TooltipProvider } from '@/components/ui/tooltip';
import { myProfile, myRole, type MyProfile, type Role } from '@/lib/account';
import { supabase } from '@/lib/db';
import { applyTheme, getSettings } from '@/lib/helpers';
import { pullSettings } from '@/lib/settings-sync';
import { AthletePage } from '@/pages/athlete';
import { AthleteProfilePage } from '@/pages/athlete-profile';
import { AthleteWeekPage } from '@/pages/athlete-week';
import { AthletesPage } from '@/pages/athletes';
import { JoinPage } from '@/pages/join';
import { AuthShell, LoginPage } from '@/pages/login';
import { NewPasswordPage } from '@/pages/new-password';
import { PlanPage } from '@/pages/plan';
import { SettingsPage } from '@/pages/settings';
import { TemplatesPage } from '@/pages/templates';
import { WeekPage } from '@/pages/week';

function useDark() {
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'));
  React.useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    // con "Sistema", seguir los cambios del celular o la PC
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => getSettings().theme === 'system' && applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => {
      obs.disconnect();
      mq.removeEventListener('change', onChange);
    };
  }, []);
  return dark;
}

function useMobile() {
  const query = '(max-width: 767px)';
  const [mobile, setMobile] = React.useState(() => matchMedia(query).matches);
  React.useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}

type Account = { role: Role; profile: MyProfile | null; error?: string };

/** Quién entró: entrenador, alumno o una cuenta sin vincular. En modo demo, siempre entrenador. */
async function loadAccount(): Promise<Account> {
  const role = await myRole();
  if (role === 'coach') {
    // ajustes del mensaje (como mucho 3 s: sin conexión se usan los locales)
    await Promise.race([pullSettings(), new Promise((r) => setTimeout(r, 3000))]);
    return { role, profile: null };
  }
  if (role === 'athlete') return { role, profile: await myProfile() };
  return { role, profile: null };
}

export default function App() {
  const [session, setSession] = React.useState<Session | null | undefined>(supabase ? undefined : null);
  const dark = useDark();
  const mobile = useMobile();

  React.useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // link de "Olvidé mi contraseña": si Supabase lo mandó al inicio, ir a elegir la nueva
      if (event === 'PASSWORD_RECOVERY' && location.pathname !== '/nueva-contrasena') location.replace('/nueva-contrasena');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // cada vez que cambia la cuenta, ver qué rol tiene
  const userId = session === null ? null : session?.user.id;
  const [account, setAccount] = React.useState<{ for: string | null; value: Account } | null>(null);
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => {
    if (session === undefined) return;
    let alive = true;
    const forId = userId ?? null;
    (supabase && !forId ? Promise.resolve<Account>({ role: 'none', profile: null }) : loadAccount())
      .catch((e): Account => ({ role: 'none', profile: null, error: e instanceof Error ? e.message : String(e) }))
      .then((value) => alive && setAccount({ for: forId, value }));
    return () => {
      alive = false;
    };
  }, [userId, session === undefined, version]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined) return null;
  const ready = account && account.for === (userId ?? null);

  return (
    <TooltipProvider delayDuration={300}>
      <BrowserRouter>
        <Routes>
          {/* pantallas que funcionan con o sin sesión */}
          <Route path="unirme/:code" element={<JoinPage session={session} onJoined={() => setVersion((v) => v + 1)} />} />
          <Route path="nueva-contrasena" element={<NewPasswordPage session={session} />} />
          <Route
            path="*"
            element={
              supabase && !session ? (
                <LoginPage />
              ) : !ready ? null : account.value.role === 'coach' ? (
                <CoachRoutes email={session?.user.email} />
              ) : account.value.role === 'athlete' && account.value.profile ? (
                <AthleteRoutes profile={account.value.profile} email={session?.user.email} />
              ) : (
                <NoAccess email={session?.user.email} error={account.value.error} onRetry={() => setVersion((v) => v + 1)} />
              )
            }
          />
        </Routes>
      </BrowserRouter>
      {/* en el celular los avisos van arriba, para no tapar la barra ni el botón de enviar */}
      <Toaster theme={dark ? 'dark' : 'light'} position={mobile ? 'top-center' : 'bottom-right'} mobileOffset={{ top: 'calc(3.5rem + env(safe-area-inset-top))' }} />
    </TooltipProvider>
  );
}

function CoachRoutes({ email }: { email?: string }) {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<WeekPage />} />
        <Route path="alumnos" element={<AthletesPage />} />
        <Route path="alumnos/:id" element={<AthletePage />} />
        <Route path="plan/:athleteId/:week" element={<PlanPage />} />
        <Route path="plantillas" element={<TemplatesPage />} />
        <Route path="ajustes" element={<SettingsPage email={email} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function AthleteRoutes({ profile, email }: { profile: MyProfile; email?: string }) {
  return (
    <Routes>
      <Route element={<Layout nav={ATHLETE_NAV} />}>
        <Route index element={<AthleteWeekPage profile={profile} />} />
        <Route path="perfil" element={<AthleteProfilePage profile={profile} email={email} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

/** Cuenta que no es de entrenador ni está vinculada a un alumno. */
function NoAccess({ email, error, onRetry }: { email?: string; error?: string; onRetry: () => void }) {
  return (
    <AuthShell
      title={error ? 'No pudimos cargar tu cuenta' : 'Tu cuenta no está vinculada'}
      description={error ? error : `La cuenta ${email ?? ''} todavía no está unida a ningún alumno. Pedile a tu entrenador el link de invitación y abrilo desde este dispositivo.`}
    >
      <div className="flex flex-col gap-2">
        {error && <Button onClick={onRetry}>Reintentar</Button>}
        <Button variant="outline" onClick={() => supabase?.auth.signOut()}>
          Cerrar sesión
        </Button>
      </div>
    </AuthShell>
  );
}
