import * as React from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDaysIcon, ChevronLeftIcon, CircleUserRoundIcon, ClipboardListIcon, SettingsIcon, UsersIcon, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/db';
import { cn } from '@/lib/utils';

export type NavEntry = { to: string; label: string; icon: LucideIcon; end?: boolean; also?: string[] };

/** Menú del entrenador. */
export const COACH_NAV: NavEntry[] = [
  { to: '/', label: 'Semana', icon: CalendarDaysIcon, end: true, also: ['/plan/'] },
  { to: '/alumnos', label: 'Alumnos', icon: UsersIcon },
  { to: '/plantillas', label: 'Plantillas', icon: ClipboardListIcon },
  { to: '/ajustes', label: 'Ajustes', icon: SettingsIcon },
];

/** Menú del alumno. */
export const ATHLETE_NAV: NavEntry[] = [
  { to: '/', label: 'Mi semana', icon: CalendarDaysIcon, end: true },
  { to: '/perfil', label: 'Perfil', icon: CircleUserRoundIcon },
];

const sectionOf = (NAV: NavEntry[], path: string) => NAV.find((n) => (n.end ? path === n.to : path.startsWith(n.to)) || n.also?.some((a) => path.startsWith(a)));

/** Lugar de la cabecera del panel donde cada pantalla pone su título o breadcrumb. */
const TitleSlot = React.createContext<HTMLElement | null>(null);

/**
 * Diseño general, como la app de la academia (sidebar "inset" de shadcn): el fondo es --sidebar
 * y el contenido va en un panel flotante con bordes redondeados. En el celular el menú pasa a una
 * barra inferior y el panel ocupa toda la pantalla.
 */
export function Layout({ nav = COACH_NAV }: { nav?: NavEntry[] }) {
  const location = useLocation();
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);
  const mainRef = React.useRef<HTMLElement>(null);
  const section = sectionOf(nav, location.pathname);

  // cada pantalla nueva arranca arriba
  React.useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="flex h-full flex-col bg-sidebar md:flex-row">
      {/* menú lateral (PC y tablet) */}
      <aside className="hidden w-56 shrink-0 flex-col gap-1 px-2 pt-3 pb-3 md:flex">
        <div className="flex h-28 shrink-0 flex-col items-center justify-center gap-2">
          <img src="/icon.svg" alt="" className="size-14 rounded-2xl ring-1 ring-border" />
          <span className="text-sm font-semibold">KM Running</span>
        </div>
        <div className="mb-1 h-px shrink-0 bg-border" />
        {nav.map((n) => (
          <SideItem key={n.to} {...n} active={section?.to === n.to} />
        ))}
        <span className="mt-auto px-2 text-xs text-muted-foreground">v{__APP_VERSION__}{db.mode === 'demo' && ' · modo demo'}</span>
      </aside>

      {/* panel principal */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background md:my-2 md:mr-2 md:rounded-xl md:border md:shadow-sm">
        <div className="pt-safe shrink-0 border-b">
          <div className="flex h-12 items-center gap-2 px-3">
            <BackButton />
            <div ref={setSlot} className="peer flex min-w-0 flex-1 items-center empty:hidden" />
            <span className="hidden flex-1 pl-1 text-sm font-medium peer-empty:inline">{section?.label}</span>
            {db.mode === 'demo' && (
              <Link to="/ajustes" className="shrink-0 rounded-md border border-brand-orange/30 bg-brand-orange/10 px-2 py-0.5 text-xs font-medium text-brand-orange md:hidden">
                Demo
              </Link>
            )}
          </div>
        </div>
        <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
          <div key={location.pathname} className="animate-enter">
            <TitleSlot.Provider value={slot}>
              <Outlet />
            </TitleSlot.Provider>
          </div>
        </main>
      </div>

      {/* barra inferior (celular) */}
      <nav className="pb-safe shrink-0 border-t bg-sidebar md:hidden">
        <div className="grid h-14" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => {
            const active = section?.to === n.to;
            return (
              <NavLink key={n.to} to={n.to} end={n.end} className={cn('flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors', active ? 'text-foreground' : 'text-muted-foreground')}>
                <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-accent')}>
                  <n.icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                </span>
                {n.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function SideItem({ to, label, icon: Icon, end, active }: { to: string; label: string; icon: LucideIcon; end?: boolean; active: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={cn(
        'flex h-8 items-center gap-2 rounded-md px-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground [&_svg]:size-4',
        active ? 'bg-accent font-medium text-accent-foreground' : 'text-foreground/80',
      )}
    >
      <Icon />
      {label}
    </NavLink>
  );
}

/** "Volver": solo en las pantallas internas (ficha, plan). */
function BackButton() {
  const navigate = useNavigate();
  const location = useLocation();
  const inner = location.pathname.startsWith('/plan/') || /^\/alumnos\/[^/]+/.test(location.pathname);
  if (!inner) return null;
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
  return (
    <Button variant="ghost" size="icon" className="-ml-1 size-8 shrink-0 text-muted-foreground" aria-label="Volver" onClick={() => (canGoBack ? navigate(-1) : navigate(location.pathname.startsWith('/plan/') ? '/' : '/alumnos'))}>
      <ChevronLeftIcon className="size-5" />
    </Button>
  );
}

/** Título de la pantalla. El "dónde estoy" corto va en la cabecera del panel. */
export function PageHeader({ title, description, actions, crumb }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; crumb?: React.ReactNode }) {
  const slot = React.useContext(TitleSlot);
  return (
    <div className="flex flex-col gap-3">
      {crumb && slot && createPortal(<span className="truncate pl-1 text-sm font-medium">{crumb}</span>, slot)}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h1>
          {description && <div className="text-sm text-muted-foreground">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Contenedor de cada pantalla (mismo ancho y márgenes en todas). */
export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mx-auto flex max-w-4xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8', className)}>{children}</div>;
}
