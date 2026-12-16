// Ajustes del mensaje en Supabase (tabla coach_settings).
// La app los lee siempre de la copia local (getSettings, sincrónico); esto mantiene esa copia
// igual a la de la nube: al entrar se baja y al guardar se sube. El tema no viaja: es de cada dispositivo.
import { supabase } from './db';
import { OLD_DEFAULTS, defaultSettings, getSettings, saveSettings, type MessageStyle, type Settings } from './helpers';

interface Row {
  coach_name: string;
  country_code: string;
  greeting: string;
  closing: string;
  // v0.5 (columnas nuevas en alumnos.sql): pueden faltar si no se ejecutó
  intro?: string;
  message_style?: string;
}

const toRow = (s: Settings): Row => ({ coach_name: s.coachName, country_code: s.countryCode, greeting: s.greeting, closing: s.closing, intro: s.intro, message_style: s.style });

const isCustom = (s: Settings) => {
  const a = toRow(s);
  const b = toRow(defaultSettings);
  return (Object.keys(a) as (keyof Row)[]).some((k) => a[k] !== b[k]);
};

/** Baja los ajustes de la nube a este dispositivo. No falla nunca: si no puede, sigue con los locales. */
export async function pullSettings(): Promise<void> {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from('coach_settings').select('*').maybeSingle<Row>();
    if (error) throw error;
    const local = getSettings();
    if (data) {
      saveSettings({
        ...local,
        coachName: data.coach_name,
        countryCode: data.country_code || defaultSettings.countryCode,
        greeting: !data.greeting || data.greeting === OLD_DEFAULTS.greeting ? defaultSettings.greeting : data.greeting,
        closing: data.closing === OLD_DEFAULTS.closing ? defaultSettings.closing : data.closing,
        intro: data.intro ?? local.intro,
        style: (data.message_style as MessageStyle | undefined) ?? local.style,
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
  const row = { coach_id: u.user.id, ...toRow(s), updated_at: new Date().toISOString() };
  let { error } = await supabase.from('coach_settings').upsert(row);
  if (error?.code === 'PGRST204') {
    // la base todavía no tiene las columnas nuevas: se guarda lo demás
    const old = { coach_id: row.coach_id, coach_name: row.coach_name, country_code: row.country_code, greeting: row.greeting, closing: row.closing, updated_at: row.updated_at };
    ({ error } = await supabase.from('coach_settings').upsert(old));
  }
  if (error) throw new Error(error.message);
}
