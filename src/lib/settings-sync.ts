// Ajustes del mensaje en Supabase (tabla coach_settings).
// La app los lee siempre de la copia local (getSettings, sincrónico); esto mantiene esa copia
// igual a la de la nube: al entrar se baja y al guardar se sube. El tema no viaja: es de cada dispositivo.
import { supabase } from './db';
import { defaultSettings, getSettings, saveSettings, type Settings } from './helpers';

interface Row {
  coach_name: string;
  country_code: string;
  greeting: string;
  closing: string;
}

const toRow = (s: Settings): Row => ({ coach_name: s.coachName, country_code: s.countryCode, greeting: s.greeting, closing: s.closing });

const isCustom = (s: Settings) => {
  const a = toRow(s);
  const b = toRow(defaultSettings);
  return (Object.keys(a) as (keyof Row)[]).some((k) => a[k] !== b[k]);
};

/** Baja los ajustes de la nube a este dispositivo. No falla nunca: si no puede, sigue con los locales. */
export async function pullSettings(): Promise<void> {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from('coach_settings').select('coach_name, country_code, greeting, closing').maybeSingle<Row>();
    if (error) throw error;
    const local = getSettings();
    if (data) {
      saveSettings({
        ...local,
        coachName: data.coach_name,
        countryCode: data.country_code || defaultSettings.countryCode,
        greeting: data.greeting || defaultSettings.greeting,
        closing: data.closing,
      });
    } else if (isCustom(local)) {
      // primera vez con la tabla: lo que ya estaba configurado en este dispositivo pasa a la nube
      await pushSettings(local);
    }
  } catch (e) {
    console.warn('No se pudieron leer los ajustes de Supabase; se usan los de este dispositivo.', e);
  }
}

/** Guarda los ajustes en este dispositivo y en la nube. Lanza error si la nube falla. */
export async function pushSettings(s: Settings): Promise<void> {
  saveSettings(s);
  if (!supabase) return;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const { error } = await supabase.from('coach_settings').upsert({ coach_id: u.user.id, ...toRow(s), updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
