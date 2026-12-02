import * as React from 'react';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/db';

export function LoginPage() {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase!.auth.signInWithPassword({ email, password });
    if (error) setError(error.message === 'Invalid login credentials' ? 'El email o la contraseña no son correctos.' : error.message);
    setBusy(false);
  }

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto bg-sidebar p-4">
      <div className="flex w-full max-w-sm animate-enter flex-col items-center gap-6">
        <img src="/icon.svg" alt="" className="size-16 rounded-2xl ring-1 ring-border" />
        <Card className="w-full">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">KM Running</CardTitle>
            <CardDescription>Entrá con tu email y contraseña.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <Field label="Email" htmlFor="l-email">
                <Input id="l-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Contraseña" htmlFor="l-pass" error={error}>
                <Input id="l-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <Button type="submit" disabled={busy}>
                Entrar
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
