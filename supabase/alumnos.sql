-- Versión 0.4–0.6: cuentas de alumnos, estilo del mensaje y lo que hizo cada alumno.
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run, con el rol "postgres".
-- Se puede ejecutar más de una vez sin problema.
--
-- Quién es quién:
--   · Entrenador: su usuario está en la tabla coaches. Es dueño de sus filas (coach_id).
--   · Alumno: su usuario está en athletes.user_id (se vincula con el link de invitación).
--   · Una cuenta nueva sin invitación no ve ni puede crear nada.
-- El alumno nunca lee la tabla athletes directamente (tiene las notas internas):
-- lee su perfil con my_profile(), que devuelve solo lo que le corresponde.

-- ───────────── Ajustes del mensaje (v0.3, por si no se ejecutó ajustes.sql) ─────────────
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

-- v0.5: estilo del mensaje y frase antes de los días
alter table coach_settings add column if not exists intro text not null default 'Vamos con tu planificación semanal 💪';
alter table coach_settings add column if not exists message_style text not null default 'simple';

-- ───────────────────── Entrenadores ─────────────────────
create table if not exists coaches (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table coaches enable row level security;
drop policy if exists coach_self on coaches;
create policy coach_self on coaches for select using (user_id = auth.uid());
grant select on coaches to authenticated;
revoke all on coaches from anon;

-- Hasta ahora el registro estaba cerrado: todas las cuentas que existen son de entrenadores.
-- Solo la primera vez (tabla vacía): si se vuelve a ejecutar, los alumnos no pasan a ser entrenadores.
insert into coaches (user_id)
select id from auth.users where not exists (select 1 from coaches)
on conflict do nothing;

create or replace function is_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from coaches where user_id = auth.uid());
$$;

-- El entrenador solo puede crear filas si está en coaches (así una cuenta nueva no se vuelve entrenador).
do $$
declare t text;
begin
  foreach t in array array['athletes','goals','workout_templates','week_plans','plan_items','coach_settings'] loop
    continue when to_regclass('public.' || t) is null; -- coach_settings existe desde la v0.3 (ajustes.sql)
    execute format('drop policy if exists coach_all on %I', t);
    execute format(
      'create policy coach_all on %I for all using (coach_id = auth.uid()) with check (coach_id = auth.uid() and is_coach())', t);
  end loop;
end $$;

-- ───────────────────── Datos nuevos del alumno ─────────────────────
alter table athletes add column if not exists athlete_notes text;        -- indicaciones que ve el alumno
alter table athletes add column if not exists invite_code text unique;   -- link de invitación pendiente
alter table athletes add column if not exists invited_at timestamptz;

-- ───────────────────── Qué ve el alumno ─────────────────────
create or replace function my_athlete_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from athletes where user_id = auth.uid() limit 1;
$$;

-- Fuera las políticas viejas: dejaban leer la fila completa (con notas internas)
-- y editar cualquier campo de las actividades.
drop policy if exists athlete_read_self on athletes;
drop policy if exists athlete_update_items on plan_items;

drop policy if exists athlete_read_goals on goals;
create policy athlete_read_goals on goals for select using (athlete_id = my_athlete_id());

drop policy if exists athlete_read_plans on week_plans;
create policy athlete_read_plans on week_plans for select using (athlete_id = my_athlete_id());

drop policy if exists athlete_read_items on plan_items;
create policy athlete_read_items on plan_items for select
  using (plan_id in (select id from week_plans where athlete_id = my_athlete_id()));

-- "coach" | "athlete" | "none"
create or replace function my_role() returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from coaches where user_id = auth.uid()) then 'coach'
    when exists (select 1 from athletes where user_id = auth.uid()) then 'athlete'
    else 'none'
  end;
$$;

-- Perfil del alumno, sin las notas internas.
create or replace function my_profile()
returns table (id uuid, name text, sport text, level text, athlete_notes text, coach_name text)
language sql stable security definer set search_path = public as $$
  select a.id, a.name, a.sport, a.level, a.athlete_notes, coalesce(cs.coach_name, '')
  from athletes a left join coach_settings cs on cs.coach_id = a.coach_id
  where a.user_id = auth.uid()
  limit 1;
$$;

-- ───────────────────── Invitaciones ─────────────────────
-- Para la pantalla del link, antes de crear la cuenta: solo el nombre de pila y el del entrenador.
create or replace function invite_info(p_code text)
returns table (first_name text, coach_name text)
language sql stable security definer set search_path = public as $$
  select split_part(a.name, ' ', 1), coalesce(cs.coach_name, '')
  from athletes a left join coach_settings cs on cs.coach_id = a.coach_id
  where a.invite_code = upper(trim(p_code)) and a.user_id is null
  limit 1;
$$;

-- Vincula la cuenta con la que se inició sesión a la ficha del alumno. El link sirve una sola vez.
create or replace function claim_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión primero.';
  end if;
  if exists (select 1 from coaches where user_id = auth.uid()) then
    raise exception 'Esta cuenta es de un entrenador. Para entrar como alumno usá otro email.';
  end if;
  select id into v_id from athletes where user_id = auth.uid();
  if v_id is not null then
    return v_id; -- ya estaba vinculada
  end if;
  update athletes set user_id = auth.uid(), invite_code = null
    where invite_code = upper(trim(p_code)) and user_id is null
    returning id into v_id;
  if v_id is null then
    raise exception 'El link de invitación no es válido o ya se usó. Pedile uno nuevo a tu entrenador.';
  end if;
  return v_id;
end $$;

revoke all on function is_coach(), my_athlete_id(), my_role(), my_profile(), claim_invite(text) from public, anon;
grant execute on function is_coach(), my_athlete_id(), my_role(), my_profile(), claim_invite(text) to authenticated;
revoke all on function invite_info(text) from public;
grant execute on function invite_info(text) to anon, authenticated;

-- ───────────────────── v0.6: el alumno cuenta cómo le fue ─────────────────────
-- completed: true = la hizo, false = no la hizo, null = todavía no dijo nada.
alter table plan_items add column if not exists feeling     smallint check (feeling between 1 and 5); -- 1 muy duro … 5 excelente
alter table plan_items add column if not exists skip_reason text;        -- si no la hizo: lesión, clima, trabajo…
alter table plan_items add column if not exists done_km     numeric;     -- lo que hizo de verdad (opcional)
alter table plan_items add column if not exists done_min    integer;
alter table plan_items add column if not exists reported_at timestamptz;

-- El alumno no puede editar plan_items (cambiaría el plan): solo cuenta cómo le fue con esta función,
-- que verifica que la actividad sea suya. p_completed null = borrar lo que había dicho.
create or replace function report_item(p_item uuid, p_completed boolean, p_feeling smallint, p_reason text, p_feedback text, p_km numeric, p_min integer)
returns setof plan_items
language plpgsql security definer set search_path = public as $$
begin
  return query
  update plan_items set
    completed   = p_completed,
    feeling     = case when p_completed then p_feeling end,
    skip_reason = case when p_completed = false then nullif(trim(p_reason), '') end,
    feedback    = case when p_completed is not null then nullif(trim(p_feedback), '') end,
    done_km     = case when p_completed then p_km end,
    done_min    = case when p_completed then p_min end,
    reported_at = case when p_completed is not null then now() end
  where id = p_item
    and plan_id in (select id from week_plans where athlete_id = my_athlete_id())
  returning *;
  if not found then
    raise exception 'Esa actividad no es tuya o ya no existe.';
  end if;
end $$;
revoke all on function report_item(uuid, boolean, smallint, text, text, numeric, integer) from public, anon;
grant execute on function report_item(uuid, boolean, smallint, text, text, numeric, integer) to authenticated;
