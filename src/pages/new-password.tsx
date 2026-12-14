import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MIN_PASSWORD, authError } from '@/lib/account';
import { supabase } from '@/lib/db';
import { AuthShell } from './login';

/**
 * /nueva-contrasena — adonde lleva el link de "Olvidé mi contraseña".
 * Supabase inicia la sesión con el link; acá se elige la contraseña nueva.
 */
export function NewPasswordPage({ session }: { session: Session | null }) {
  const navigate = useNavigate();
  const [password, setPassword] = React.useState('');
  const [password2, setPassword2] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  // el link trae la sesión en la dirección; supabase-js la lee al cargar (puede tardar un instante)
  const [waited, setWaited] = React.useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => setWaited(true), 2500);
    return () => clearTimeout(t);
  }, []);

  if (!session)
    return (
      <AuthShell
        title={waited ? 'El link venció' : 'Un momento…'}
        description={waited ? 'El link para cambiar la contraseña ya se usó o venció. Pedí uno nuevo desde «Olvidé mi contraseña».' : 'Estamos verificando el link.'}
      >
        {waited && (
          <Button className="w-full" onClick={() => navigate('/', { replace: true })}>
            Ir a entrar
          </Button>
        )}
      </AuthShell>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(`La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres.`);
    if (password !== password2) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    const { error } = await supabase!.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authError(error.message));
    toast.success('Listo, ya tenés tu contraseña nueva');
    navigate('/', { replace: true });
  }

  return (
    <AuthShell title="Contraseña nueva" description={`Para la cuenta ${session.user.email}.`}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Contraseña nueva" hint={`Al menos ${MIN_PASSWORD} caracteres.`} htmlFor="n-pass">
          <Input id="n-pass" type="password" autoComplete="new-password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Repetila" htmlFor="n-pass2" error={error}>
          <Input id="n-pass2" type="password" autoComplete="new-password" required value={password2} onChange={(e) => setPassword2(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>
          Guardar y entrar
        </Button>
      </form>
    </AuthShell>
  );
}
