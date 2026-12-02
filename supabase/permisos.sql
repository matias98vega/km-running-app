-- Para proyectos donde ya se ejecutó schema.sql antes de que tuviera esta parte.
-- Ejecutar en: Supabase > SQL Editor > New query > Run
grant usage on schema public to authenticated;
grant select, insert, update, delete on athletes, goals, workout_templates, week_plans, plan_items to authenticated;
revoke all on athletes, goals, workout_templates, week_plans, plan_items from anon;
