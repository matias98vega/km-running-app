import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { cx } from './components/ui';
import { db, supabase } from './lib/db';
import AthleteDetail from './pages/AthleteDetail';
import Athletes from './pages/Athletes';
import Login from './pages/Login';
import PlanEditor from './pages/PlanEditor';
import SettingsPage from './pages/Settings';
import Templates from './pages/Templates';
import Week from './pages/Week';

const NAV = [
  { to: '/', label: 'Semana', icon: '📅', end: true },
  { to: '/alumnos', label: 'Alumnos', icon: '👥' },
  { to: '/plantillas', label: 'Plantillas', icon: '📋' },
  { to: '/ajustes', label: 'Ajustes', icon: '⚙️' },
];

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (supabase && !session) return <Login />;

  return (
    <BrowserRouter>
      <div className="mx-auto min-h-dvh max-w-3xl px-4 pb-24 sm:pb-8 sm:pt-16">
        {db.mode === 'demo' && (
          <div className="-mx-4 bg-brand-600 px-4 py-1 text-center text-xs font-semibold text-white sm:fixed sm:inset-x-0 sm:top-0 sm:z-50 sm:mx-0">
            Modo demo: los datos se guardan solo en este navegador
          </div>
        )}
        <Routes>
          <Route path="/" element={<Week />} />
          <Route path="/alumnos" element={<Athletes />} />
          <Route path="/alumnos/:id" element={<AthleteDetail />} />
          <Route path="/plan/:athleteId/:week" element={<PlanEditor />} />
          <Route path="/plantillas" element={<Templates />} />
          <Route path="/ajustes" element={<SettingsPage email={session?.user.email} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {/* Barra inferior en el celular, barra superior en la PC */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur sm:bottom-auto sm:top-6 sm:border-b sm:border-t-0 sm:pb-0 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx('flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold sm:h-10 sm:flex-row sm:gap-2 sm:text-sm', isActive ? 'text-brand-600' : 'text-slate-500')
              }
            >
              <span className="text-xl sm:text-base">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </BrowserRouter>
  );
}
