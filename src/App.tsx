import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { Toaster } from 'sonner';
import { Layout } from '@/components/layout';
import { TooltipProvider } from '@/components/ui/tooltip';
import { supabase } from '@/lib/db';
import { applyTheme, getSettings } from '@/lib/helpers';
import { pullSettings } from '@/lib/settings-sync';
import { AthletePage } from '@/pages/athlete';
import { AthletesPage } from '@/pages/athletes';
import { LoginPage } from '@/pages/login';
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

export default function App() {
  const [session, setSession] = React.useState<Session | null | undefined>(supabase ? undefined : null);
  const dark = useDark();
  const mobile = useMobile();

  React.useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // al entrar, bajar los ajustes del mensaje (como mucho 3 s: sin conexión se usan los locales)
  const userId = session?.user.id;
  const [settingsFor, setSettingsFor] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!userId) return;
    let alive = true;
    Promise.race([pullSettings(), new Promise((r) => setTimeout(r, 3000))]).then(() => alive && setSettingsFor(userId));
    return () => {
      alive = false;
    };
  }, [userId]);

  if (session === undefined || (userId && settingsFor !== userId)) return null;

  return (
    <TooltipProvider delayDuration={300}>
      {supabase && !session ? (
        <LoginPage />
      ) : (
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<WeekPage />} />
              <Route path="alumnos" element={<AthletesPage />} />
              <Route path="alumnos/:id" element={<AthletePage />} />
              <Route path="plan/:athleteId/:week" element={<PlanPage />} />
              <Route path="plantillas" element={<TemplatesPage />} />
              <Route path="ajustes" element={<SettingsPage email={session?.user.email} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      )}
      {/* en el celular los avisos van arriba, para no tapar la barra ni el botón de enviar */}
      <Toaster theme={dark ? 'dark' : 'light'} position={mobile ? 'top-center' : 'bottom-right'} mobileOffset={{ top: 'calc(3.5rem + env(safe-area-inset-top))' }} />
    </TooltipProvider>
  );
}
