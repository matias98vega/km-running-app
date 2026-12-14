import * as React from 'react';
import { MailCheckIcon } from 'lucide-react';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { authError } from '@/lib/account';
import { supabase } from '@/lib/db';

/** Marco común de las pantallas sin sesión: logo y una tarjeta centrada. */
export function AuthShell({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex h-full justify-center overflow-y-auto bg-sidebar p-4">
      <div className="my-auto flex w-full max-w-sm animate-enter flex-col items-center gap-6 py-6">
        <img src="/icon.svg" alt="" className="size-16 rounded-2xl ring-1 ring-border" />
        <Card className="w-full">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </div>
    </div>
  );
}

export function LoginPage() {
  const [mode, setMode] = React.useState<'login' | 'forgot' | 'sent'>('login');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError(authError(error.message));
    setBusy(false);
  }

  async function forgot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/nueva-contrasena` });
    setBusy(false);
    if (error) setError(authError(error.message));
    else setMode('sent');
  }

  if (mode === 'sent')
    return (
      <AuthShell title="Revisá tu email" description={`Si hay una cuenta con ${email.trim()}, te llegó un link para elegir una contraseña nueva.`}>
        <div className="flex flex-col items-center gap-4 text-center">
          <MailCheckIcon className="size-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Abrilo desde este mismo dispositivo. Si no lo ves, buscá en «Spam» o «Promociones».</p>
          <Button variant="outline" className="w-full" onClick={() => setMode('login')}>
            Volver a entrar
          </Button>
        </div>
      </AuthShell>
    );

  if (mode === 'forgot')
    return (
      <AuthShell title="Olvidé mi contraseña" description="Te mandamos un link por email para elegir una nueva.">
        <form onSubmit={forgot} className="flex flex-col gap-4">
          <Field label="Email" htmlFor="f-email" error={error}>
            <Input id="f-email" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy}>
            Mandarme el link
          </Button>
          <Button type="button" variant="ghost" onClick={() => (setMode('login'), setError(null))}>
            Volver
          </Button>
        </form>
      </AuthShell>
    );

  return (
    <AuthShell title="KM Running" description="Entrá con tu email y contraseña.">
      <form onSubmit={login} className="flex flex-col gap-4">
        <Field label="Email" htmlFor="l-email">
          <Input id="l-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña" htmlFor="l-pass" error={error}>
          <Input id="l-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>
          Entrar
        </Button>
        <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => (setMode('forgot'), setError(null))}>
          Olvidé mi contraseña
        </Button>
      </form>
      <p className="mt-5 border-t pt-4 text-center text-xs text-muted-foreground">¿Sos alumno y todavía no tenés cuenta? Pedile a tu entrenador el link de invitación.</p>
    </AuthShell>
  );
}
