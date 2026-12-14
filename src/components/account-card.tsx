import * as React from 'react';
import { toast } from 'sonner';
import { CheckCircle2Icon, CopyIcon, LinkIcon, SendIcon, UnlinkIcon } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { inviteLink, newInviteCode } from '@/lib/account';
import { db } from '@/lib/db';
import { getSettings, shortDate, toISO, waLink, waNumber } from '@/lib/helpers';
import type { Athlete } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

/** Estado de la cuenta del alumno en la app: invitarlo por WhatsApp, copiar el link o desvincularlo. */
export function AccountCard({ athlete, onChange }: { athlete: Athlete; onChange: (a: Athlete) => void }) {
  const [confirm, confirmElement] = useConfirm();
  const [busy, setBusy] = React.useState(false);
  const linked = !!athlete.user_id;
  const pending = !linked && !!athlete.invite_code;

  /**
   * Código de invitación: el que ya tiene o uno nuevo. El nuevo se arma acá mismo (sin esperar a la base)
   * para poder abrir WhatsApp en el mismo clic, si no el navegador bloquea la ventana.
   */
  function ensureCode(): { code: string; saved: Promise<void> } {
    if (athlete.invite_code) return { code: athlete.invite_code, saved: Promise.resolve() };
    const code = newInviteCode();
    return { code, saved: db.update('athletes', athlete.id, { invite_code: code, invited_at: new Date().toISOString() }).then(onChange) };
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const invite = () => {
    const { code, saved } = ensureCode();
    const s = getSettings();
    const first = athlete.name.trim().split(/\s+/)[0];
    const text = [
      `¡Hola ${first}! 👋`,
      '',
      'Ahora vas a poder ver tu plan de entrenamiento en la app de KM Running.',
      'Entrá a este link para crear tu cuenta (es solo para vos y se usa una vez):',
      inviteLink(code),
      '',
      'Después entrás con tu email y contraseña desde cualquier celular o compu.',
      s.coachName.trim() ? `— ${s.coachName.trim()}` : '',
    ]
      .join('\n')
      .trim();
    window.open(waLink(waNumber(athlete.phone, s.countryCode), text), '_blank');
    return run(() => saved);
  };

  const copy = () => {
    const { code, saved } = ensureCode();
    const link = inviteLink(code);
    navigator.clipboard.writeText(link).then(
      () => toast.success('Link copiado'),
      () => toast.info(link, { duration: 10000 }),
    );
    return run(() => saved);
  };

  const newCode = () =>
    run(async () => {
      if (!(await confirm({ title: '¿Generar un link nuevo?', description: 'El link anterior deja de funcionar.', action: 'Generar', destructive: false }))) return;
      onChange(await db.update('athletes', athlete.id, { invite_code: newInviteCode(), invited_at: new Date().toISOString() }));
      toast.success('Link nuevo listo');
    });

  const unlink = () =>
    run(async () => {
      if (!(await confirm({ title: `¿Desvincular la cuenta de ${athlete.name}?`, description: 'Ya no va a ver su plan en la app. Para volver a vincularla, mandale una invitación nueva.', action: 'Desvincular' }))) return;
      onChange(await db.update('athletes', athlete.id, { user_id: null, invite_code: null, invited_at: null }));
      toast.success('Cuenta desvinculada');
    });

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>Cuenta en la app</CardTitle>
        <CardDescription>
          {linked
            ? 'Ve su plan y sus indicaciones con su email y contraseña.'
            : pending
              ? `Invitación enviada${athlete.invited_at ? ` el ${shortDate(toISO(new Date(athlete.invited_at)))}` : ''}: todavía no creó la cuenta.`
              : 'Invitalo para que vea su plan en el celular. El link sirve una sola vez.'}
        </CardDescription>
        <CardAction>
          {linked ? (
            <Badge className="bg-success/15 text-success">
              <CheckCircle2Icon /> Vinculada
            </Badge>
          ) : pending ? (
            <Badge variant="secondary">Pendiente</Badge>
          ) : null}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {linked ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={unlink}>
            <UnlinkIcon /> Desvincular
          </Button>
        ) : (
          <>
            <Button size="sm" className="bg-whatsapp text-black hover:bg-whatsapp/90" disabled={busy} onClick={invite}>
              <SendIcon /> {pending ? 'Reenviar invitación' : 'Invitar por WhatsApp'}
            </Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={copy}>
              <CopyIcon /> Copiar link
            </Button>
            {pending && (
              <Button variant="ghost" size="sm" disabled={busy} onClick={newCode}>
                <LinkIcon /> Link nuevo
              </Button>
            )}
          </>
        )}
      </CardContent>
      {confirmElement}
    </Card>
  );
}
