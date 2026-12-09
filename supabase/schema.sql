-- KM Running app — esquema de base de datos para Supabase
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- con el rol "postgres" elegido al lado del botón Run (no "authenticated").
--
-- Modelo:
--   Cada fila pertenece a un entrenador (coach_id = usuario de Supabase Auth).
--   Hoy solo entra el entrenador. Para el futuro, cada alumno tiene una columna
--   user_id (vacía por ahora): cuando el alumno tenga su propia cuenta, se completa
--   y las políticas "athlete_*" de abajo ya le dejan ver su plan y marcar lo que hizo.

create extension if not exists "pgcrypto";

-- ───────────────────────── Tablas ─────────────────────────

create table if not exists athletes (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  user_id     uuid unique references auth.users(id) on delete set null, -- cuenta propia del alumno (futuro)
  name        text not null,
  phone       text,
  sport       text not null default 'running',   -- running | ciclismo | triatlon | natacion | otro
  level       text,                               -- principiante | intermedio | avanzado
  notes       text,                               -- lesiones, disponibilidad, etc.
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists goals (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  athlete_id  uuid not null references athletes(id) on delete cascade,
  name        text not null,        -- "10K Montevideo"
  date        date,
  target      text,                 -- "bajar de 50 min"
  notes       text,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists workout_templates (
  id            uuid primary key default gen_random_uuid(),
  coach_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null,      -- "Pasadas 6x1000"
  type          text not null default 'rodaje',
  distance_km   numeric,
  duration_min  integer,
  intensity     text,               -- "Z2", "ritmo 4:30", etc.
  notes         text,
  created_at    timestamptz not null default now()
);

create table if not exists week_plans (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  athlete_id  uuid not null references athletes(id) on delete cascade,
  week_start  date not null,        -- siempre un lunes
  notes       text,
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (athlete_id, week_start)
);

create table if not exists plan_items (
  id            uuid primary key default gen_random_uuid(),
  coach_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_id       uuid not null references week_plans(id) on delete cascade,
  day           smallint not null check (day between 0 and 6), -- 0 = lunes
  position      integer not null default 0,
  type          text not null default 'rodaje',
  title         text not null,
  distance_km   numeric,
  duration_min  integer,
  intensity     text,
  notes         text,
  -- Para cuando el alumno registre lo que hizo (futuro):
  completed     boolean,
  feedback      text,
  created_at    timestamptz not null default now()
);

create index if not exists athletes_coach_idx   on athletes(coach_id);
create index if not exists goals_athlete_idx    on goals(athlete_id);
create index if not exists plans_week_idx       on week_plans(coach_id, week_start);
create index if not exists items_plan_idx       on plan_items(plan_id);

-- ───────────────────── Seguridad (RLS) ─────────────────────

alter table athletes          enable row level security;
alter table goals             enable row level security;
alter table workout_templates enable row level security;
alter table week_plans        enable row level security;
alter table plan_items        enable row level security;

-- El entrenador puede todo sobre sus propias filas.
do $$
declare t text;
begin
  foreach t in array array['athletes','goals','workout_templates','week_plans','plan_items'] loop
    execute format('drop policy if exists coach_all on %I', t);
    execute format(
      'create policy coach_all on %I for all using (coach_id = auth.uid()) with check (coach_id = auth.uid())', t);
  end loop;
end $$;

-- Futuro: el alumno con cuenta propia ve sus datos y su plan.
drop policy if exists athlete_read_self on athletes;
create policy athlete_read_self on athletes for select using (user_id = auth.uid());

drop policy if exists athlete_read_goals on goals;
create policy athlete_read_goals on goals for select
  using (athlete_id in (select id from athletes where user_id = auth.uid()));

drop policy if exists athlete_read_plans on week_plans;
create policy athlete_read_plans on week_plans for select
  using (athlete_id in (select id from athletes where user_id = auth.uid()));

drop policy if exists athlete_read_items on plan_items;
create policy athlete_read_items on plan_items for select
  using (plan_id in (select wp.id from week_plans wp join athletes a on a.id = wp.athlete_id
                     where a.user_id = auth.uid()));

-- Futuro: el alumno solo puede marcar "completed" y "feedback" en sus actividades.
-- (Se aplica cuando haya app de alumno; la restricción de columnas va por GRANT.)
drop policy if exists athlete_update_items on plan_items;
create policy athlete_update_items on plan_items for update
  using (plan_id in (select wp.id from week_plans wp join athletes a on a.id = wp.athlete_id
                     where a.user_id = auth.uid()));

-- ───────────────────── Permisos de tabla ─────────────────────
-- Los proyectos nuevos de Supabase no dan permisos automáticos sobre las tablas.
-- Solo los usuarios con sesión iniciada pueden usarlas, y las políticas de arriba
-- deciden qué filas ve cada uno. Los visitantes sin sesión (anon) no tienen acceso.
grant usage on schema public to authenticated;
grant select, insert, update, delete on athletes, goals, workout_templates, week_plans, plan_items to authenticated;
revoke all on athletes, goals, workout_templates, week_plans, plan_items from anon;
-- TRUNCATE saltea las políticas: nadie de la app lo necesita.
revoke truncate, references, trigger on athletes, goals, workout_templates, week_plans, plan_items from authenticated;

-- ───────────────────── Ajustes del entrenador ─────────────────────
-- Saludo, despedida, firma y código de país del mensaje de WhatsApp.
-- Una fila por entrenador, así la PC y el celular usan los mismos.
-- (El tema claro/oscuro queda en cada dispositivo.)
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
