// Cuentas: quién entró (entrenador o alumno), invitaciones y contraseñas.
// Todo lo del alumno pasa por funciones de Supabase (supabase/alumnos.sql) que verifican
// de quién es cada cosa; el alumno nunca lee la tabla athletes completa.
import { supabase } from './db';
import type { PlanItem, Sport } from './types';

export type Role = 'coach' | 'athlete' | 'none';

export interface MyProfile {
  id: string;
  name: string;
  sport: Sport;
  level: string | null;
  athlete_notes: string | null;
  coach_name: string;
}

const sb = () => {
  if (!supabase) throw new Error('Esta función necesita Supabase.');
  return supabase;
};

export async function myRole(): Promise<Role> {
  if (!supabase) return 'coach'; // modo demo
  const { data, error } = await supabase.rpc('my_role');
  if (error) {
    // Base sin la migración de cuentas (alumnos.sql): todas las cuentas eran de entrenadores.
    if (error.code === 'PGRST202') return 'coach';
    throw new Error(error.message);
  }
  return data as Role;
}

export async function myProfile(): Promise<MyProfile | null> {
  const { data, error } = await sb().rpc('my_profile');
  if (error) throw new Error(error.message);
  return ((data as MyProfile[] | null) ?? [])[0] ?? null;
}

export async function inviteInfo(code: string): Promise<{ first_name: string; coach_name: string } | null> {
  const { data, error } = await sb().rpc('invite_info', { p_code: code });
  if (error) throw new Error(error.message);
  return ((data as { first_name: string; coach_name: string }[] | null) ?? [])[0] ?? null;
}

export async function claimInvite(code: string): Promise<void> {
  const { error } = await sb().rpc('claim_invite', { p_code: code });
  if (error) throw new Error(error.message);
}

export interface Report {
  completed: boolean | null;
  feeling: number | null;
  skip_reason: string | null;
  feedback: string | null;
  done_km: number | null;
  done_min: number | null;
}

/** El alumno cuenta cómo le fue con una actividad (completed null = borrar lo que había dicho). */
export async function reportItem(itemId: string, r: Report): Promise<PlanItem> {
  const { data, error } = await sb().rpc('report_item', {
    p_item: itemId,
    p_completed: r.completed,
    p_feeling: r.feeling,
    p_reason: r.skip_reason,
    p_feedback: r.feedback,
    p_km: r.done_km,
    p_min: r.done_min,
  });
  if (error) throw new Error(error.message);
  return (data as PlanItem[])[0];
}

/** Código de invitación: 8 letras y números fáciles de leer (sin 0/O, 1/I/L). */
export function newInviteCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

export const inviteLink = (code: string) => `${location.origin}/unirme/${code}`;

/** Traduce los errores de Supabase Auth más comunes. */
export function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'El email o la contraseña no son correctos.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya hay una cuenta con ese email. Elegí «Ya tengo cuenta» y entrá con tu contraseña.';
  if (m.includes('password should be at least') || m.includes('weak')) return 'La contraseña tiene que tener al menos 8 caracteres.';
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Todavía no se pueden crear cuentas. Avisale a tu entrenador.';
  if (m.includes('email not confirmed')) return 'Falta confirmar el email. Avisale a tu entrenador.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.';
  if (m.includes('unable to validate email') || m.includes('invalid format')) return 'Revisá el email: no parece válido.';
  if (m.includes('same password') || m.includes('different from the old')) return 'La contraseña nueva tiene que ser distinta de la anterior.';
  return message;
}

export const MIN_PASSWORD = 8;
