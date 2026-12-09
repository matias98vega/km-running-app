-- Versión 0.3: los ajustes del mensaje se guardan en Supabase.
-- Para proyectos donde ya se ejecutó schema.sql antes de esta versión.
-- Ejecutar en: Supabase > SQL Editor > New query > Run, con el rol "postgres".
create table if not exists coach_settings (
  coach_id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  coach_name    text not null default '',
  country_code  text not null default '598',
  greeting      text not null default '',
  closing       text not null default '',
  updated_at    timestamptz not null default now()
);
alter table coach_settings enable row level security;
drop policy if exists coach_all on coach_settings;
create policy coach_all on coach_settings for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
grant select, insert, update, delete on coach_settings to authenticated;
revoke all on coach_settings from anon;
