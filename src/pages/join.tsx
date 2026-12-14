import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { LinkIcon } from 'lucide-react';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem, TOGGLE_ON_PRIMARY } from '@/components/ui/toggle-group';
import { MIN_PASSWORD, authError, claimInvite, inviteInfo } from '@/lib/account';
import { supabase } from '@/lib/db';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/utils';
import { AuthShell } from './login';

/**
 * /unirme/:code — el link que el entrenador manda por WhatsApp.
 * El alumno crea su cuenta (email y contraseña) o entra con una que ya tenga,
 * y la cuenta queda vinculada a su ficha. El link sirve una sola vez.
 */
export function JoinPage({ session, onJoined }: { session: Session | null; onJoined: () => void }) {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const [info, setInfo] = React.useState<{ first_name: string; coach_name: string } | null | undefined>(undefined);
  const [mode, setMode] = React.useState<'new' | 'existing'>('new');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [password2, setPassword2] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!supabase) return setInfo(null);
    inviteInfo(code)
      .then(setInfo)
      .catch(() => setInfo(null));
  }, [code]);

  async function link() {
    await claimInvite(code);
    onJoined();
    navigate('/', { replace: true });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === 'new' && password.length < MIN_PASSWORD) return setError(`La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres.`);
    if (mode === 'new' && password !== password2) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    try {
      const res =
        mode === 'new'
          ? await supabase!.auth.signUp({ email: email.trim(), password })
          : await supabase!.auth.signInWithPassword({ email: email.trim(), password });
      if (res.error) throw new Error(authError(res.error.message));
      if (!res.data.session) throw new Error('La cuenta se creó, pero falta confirmar el email. Avisale a tu entrenador.');
      await link();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!supabase)
    return (
      <AuthShell title="Invitación" description="Las cuentas de alumnos funcionan solo con la app conectada a Supabase (no en modo demo).">
        <Button className="w-full" onClick={() => navigate('/')}>
          Ir al inicio
        </Button>
      </AuthShell>
    );

  if (info === undefined)
    return (
      <AuthShell title="Invitación">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </AuthShell>
    );

  if (info === null)
    return (
      <AuthShell title="El link no sirve" description="Esta invitación no existe o ya se usó. Pedile a tu entrenador que te mande una nueva.">
        <div className="flex flex-col items-center gap-4">
          <LinkIcon className="size-8 text-muted-foreground" />
          <Button variant="outline" className="w-full" onClick={() => navigate('/', { replace: true })}>
            Ya tengo cuenta: entrar
          </Button>
        </div>
      </AuthShell>
    );

  const coach = info.coach_name ? info.coach_name : 'Tu entrenador';

  // ya hay sesión (por ejemplo, abrió el link desde la app): solo falta vincular
  if (session)
    return (
      <AuthShell title={`¡Hola, ${info.first_name}!`} description={`${coach} te invitó a ver tus entrenamientos en KM Running.`}>
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm text-muted-foreground">
            Estás con la cuenta <strong className="text-foreground">{session.user.email}</strong>.
          </p>
          {error && <p className="text-center text-sm text-destructive">{error}</p>}
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await link();
              } catch (err) {
                setError(errorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            Usar esta cuenta
          </Button>
          <Button variant="ghost" onClick={() => supabase!.auth.signOut()}>
            Usar otra cuenta
          </Button>
        </div>
      </AuthShell>
    );

  return (
    <AuthShell title={`¡Hola, ${info.first_name}!`} description={`${coach} te invitó a ver tus entrenamientos en KM Running. Creá tu cuenta para entrar desde cualquier celular o computadora.`}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <ToggleGroup type="single" variant="outline" value={mode} onValueChange={(v) => v && (setMode(v as typeof mode), setError(null))} className="w-full [&>*]:flex-1">
          <ToggleGroupItem value="new" className={cn(TOGGLE_ON_PRIMARY, 'px-1.5 text-[13px] sm:px-3 sm:text-sm')}>
            Crear cuenta
          </ToggleGroupItem>
          <ToggleGroupItem value="existing" className={cn(TOGGLE_ON_PRIMARY, 'px-1.5 text-[13px] sm:px-3 sm:text-sm')}>
            Ya tengo cuenta
          </ToggleGroupItem>
        </ToggleGroup>
        <Field label="Email" htmlFor="j-email">
          <Input id="j-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña" hint={mode === 'new' ? `Al menos ${MIN_PASSWORD} caracteres.` : undefined} htmlFor="j-pass">
          <Input id="j-pass" type="password" autoComplete={mode === 'new' ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {mode === 'new' && (
          <Field label="Repetí la contraseña" htmlFor="j-pass2">
            <Input id="j-pass2" type="password" autoComplete="new-password" required value={password2} onChange={(e) => setPassword2(e.target.value)} />
          </Field>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy}>
          {mode === 'new' ? 'Crear cuenta y entrar' : 'Entrar'}
        </Button>
      </form>
    </AuthShell>
  );
}
