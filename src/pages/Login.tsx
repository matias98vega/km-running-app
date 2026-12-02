import { useState } from 'react';
import { Button, Field, Input } from '../components/ui';
import { supabase } from '../lib/db';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="grid min-h-dvh place-items-center bg-slate-950 px-4 text-white">
      <form
        className="w-full max-w-sm space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const { error } = await supabase!.auth.signInWithPassword({ email, password });
          if (error) setError(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : error.message);
          setBusy(false);
        }}
      >
        <div className="mb-8 text-center">
          <img src="/icon.svg" alt="" className="mx-auto mb-4 size-20" />
          <h1 className="font-display text-4xl font-bold uppercase tracking-wide">KM Running</h1>
          <p className="text-sm text-slate-400">Planes de entrenamiento del grupo</p>
        </div>
        <div className="space-y-3 rounded-3xl bg-white p-5 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
          <Field label="Email">
            <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Contraseña">
            <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            Entrar
          </Button>
        </div>
      </form>
    </div>
  );
}
