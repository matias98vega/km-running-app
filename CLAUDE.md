# KM Running — contexto para Claude

App para el **grupo de entrenamiento** del padre de Matías (running, ciclismo, triatlón). El entrenador arma el **plan semanal** de cada alumno y se lo manda por **WhatsApp**.
Tiene 20 a 60 alumnos. **Prioridad actual: la versión de PC** (el entrenador carga los planes los lunes en una notebook). Primero se terminan las funciones pensando en pantalla grande; la adaptación al celular se revisa después, sin romper lo que ya anda en el celular (el alumno sí la usa en el teléfono). El dueño del proyecto es Matías (GitHub: `matias98vega`).
Toda la interfaz, los textos y los mensajes están en **español rioplatense** (voseo: "Agregá", "Elegí").

Publicada en **https://km-running-app.vercel.app** (Vercel publica solo cada push a `main`).

## Qué hace

- **Semana** (`/`, `pages/week.tsx`): alumnos activos con el estado del plan de la semana (sin plan / sin enviar / enviado), contadores, barra de avance, buscador y filtro. Se navega por semanas (`?semana=YYYY-MM-DD`, siempre un lunes).
- **Alumnos** (`/alumnos`, `pages/athletes.tsx`) y **ficha** (`/alumnos/:id`, `pages/athlete.tsx`): celular, deporte, nivel, observaciones (lesiones, disponibilidad), activo/inactivo; **carreras y objetivos** con cuenta regresiva; últimas 8 semanas con km planificados.
- **Plan semanal** (`/plan/:athleteId/:week`, `pages/plan.tsx`): lunes a domingo **más el lunes siguiente** (tarjeta punteada, día 7 en pantalla: se guarda en el plan de la semana que viene, día 0, así al pasar de semana ya está cargado; "Copiar semana anterior" respeta ese lunes), varias actividades por día (tipo, título, km, minutos, intensidad, indicaciones) y una nota de la semana.
  - **Copiar semana anterior** (reemplaza, con confirmación), agregar desde **plantilla** o libre, **guardar como plantilla**, vaciar la semana.
  - El plan (`week_plans`) se crea recién con la primera actividad o la nota. Si se edita un plan ya enviado, vuelve a "sin enviar".
- **Cargar actividades como en WhatsApp** (`components/activity-dialog.tsx`): una caja de texto ("60' de bici ritmo medio"; primera línea = título, el resto = indicaciones). `lib/parse.ts` deduce tipo, km, minutos e intensidad mientras no se cambien a mano. Con tramos ("3k z2 1k z3 2k z3…") la distancia es la suma y la intensidad guarda cada tramo **en orden, sin agrupar** ("3k Z2 · 1k Z3 · 1k Z2 · 2k Z3…": el entrenador intercala ritmos) (`extractSegments`/`formatSegments`/`parseSegments`; se editan como filas «Km a cada intensidad»); si empieza con un total ("15k de running donde metés 5k…"), vale el total. Las reglas se probaron con mensajes reales del entrenador: si se tocan, volver a probar con frases como "Martes km" (= clase del grupo), "8k Running a z2", "ritmo 4'30''" (es ritmo, no minutos).
- **Enviar por WhatsApp**: `buildPlanMessage` (`lib/helpers.ts`). Estilo **simple** (por defecto, como escribe él): saludo y charla de ese envío, frase antes de los días, una línea por día con viñeta, día en negrita y punto final automático ("- *Martes*: 60' de bici ritmo medio.", "- *Sábado*: Descanso.", los días que ya pasaron en pasado: "- *Lunes*: Tenías natación."; las indicaciones van debajo, con sangría), **de lunes a lunes** (el lunes siguiente sale del plan de la semana que viene), nota, indicaciones opcionales, objetivo y una despedida elegida entre varias. Estilo **detallado**: fecha, emoji y km por día. Km/min/intensidad se agregan solo si el texto no habla ya de distancia, tiempo o intensidad (`mentions`, `extraSummary`). Abre `wa.me` con el texto (sin API) y marca el plan como enviado.
- **Plantillas** (`/plantillas`): entrenamientos que se usan seguido. Cambiarlas no toca los planes ya armados (se copian los valores).
- **Ajustes** (`/ajustes`): estilo del mensaje, saludo, frase antes de los días, despedidas (una por línea) con `{nombre}` y `{semana}`, firma, código de país (598 por defecto: `099 123 456` → `59899123456`), apariencia (sistema/claro/oscuro).
  - Los textos se guardan en Supabase (`coach_settings`, `lib/settings-sync.ts`) y además en una copia local que la app lee de forma sincrónica (`getSettings`). Al entrar se bajan (máx. 3 s; sin conexión se usan los locales) y al guardar se suben. **La apariencia es de cada dispositivo** (solo localStorage).
- **Cuentas** (v0.4, `supabase/alumnos.sql`): tabla `coaches` = quién es entrenador (`is_coach()`); el alumno se vincula con `athletes.user_id`. `my_role()` decide qué app se muestra (`App.tsx`: entrenador, alumno o «cuenta no vinculada»).
  - Invitación: la ficha del alumno (`components/account-card.tsx`) genera `athletes.invite_code` y manda `/unirme/:code` por WhatsApp (`pages/join.tsx`: crear cuenta o entrar, y `claim_invite`). El código se borra al usarse.
  - Olvidé mi contraseña: `resetPasswordForEmail` → `/nueva-contrasena` (`pages/new-password.tsx`). Necesita SMTP propio en Supabase.
  - Dos tipos de notas: `athletes.notes` (internas, solo el entrenador) y `athletes.athlete_notes` (las ve el alumno; opcionales en el mensaje).
  - El alumno **nunca lee la tabla `athletes`** (tiene las notas internas): usa `my_profile()`. Lee sus `week_plans`, `plan_items` y `goals` por RLS (`my_athlete_id()`). Las funciones del alumno están en `lib/account.ts`; sus pantallas son `pages/athlete-week.tsx` y `pages/athlete-profile.tsx` con `ATHLETE_NAV`.
  - En modo demo siempre se entra como entrenador.
- **Lo que hizo el alumno** (v0.6): en «Mi semana», cada actividad de hoy o días anteriores muestra «¿La hiciste?». `components/report.tsx` (`ReportDialog`): «La hice» (cómo se sintió 1–5 `FEELINGS`, km, minutos, comentario) o «No la hice» (motivo `SKIP_REASONS` + comentario). Se guarda en `plan_items` (`completed`, `feeling`, `skip_reason`, `done_km`, `done_min`, `feedback`, `reported_at`) con la RPC `report_item` (security definer, solo actividades propias; el alumno **no** tiene política de update en `plan_items`). El entrenador lo ve en el plan (`ReportLine`) y en la ficha ("3 de 4 hechas · 1 sin hacer"). Al crear actividades usar `...NO_REPORT`.
- **Modo demo**: sin variables de Supabase la app guarda todo en `localStorage` (`lib/db.ts`, `demoDb`), con un aviso "Demo". Ajustes → "Cargar datos de ejemplo" (`lib/seed.ts`).

## Próximas etapas (cuentas de alumnos)

3. Gráficas de progreso (planificado vs. hecho, ya están los datos). 4. Notificaciones push (Web Push; en iPhone requiere la app en la pantalla de inicio). 5. Google y Strava.

## Stack

- **PWA**: Vite + React 19 + TypeScript + react-router (BrowserRouter) + `vite-plugin-pwa` (se actualiza sola, `registerType: 'autoUpdate'`). Íconos en `public/` (se generaron desde `public/icon.svg`).
- **Estética igual a la app de la academia** (`matias98vega/academia-las-piedras`): Tailwind v4 con el tema shadcn **neutral** y acento `--brand-orange` (`#dc712d`), fuente Inter local, componentes **shadcn/ui** (Radix) copiados de la academia en `src/components/ui/`, avisos con **sonner**, íconos **lucide**, confirmaciones con `useConfirm` (`components/confirm.tsx`, AlertDialog). Nada de `alert()`/`confirm()` del navegador.
- **Supabase**: Postgres + Auth (email y contraseña; el entrenador se crea a mano en el panel y se agrega a `coaches`; los alumnos se registran con el link de invitación). La *publishable/anon key* es pública por diseño; la seguridad la dan RLS y los `grant`.

## Diseño de pantallas

- `components/layout.tsx`: en la PC, menú lateral y el contenido en un **panel flotante** (`md:rounded-xl md:border md:shadow-sm`) con cabecera de 48 px (Volver + título); en el celular, **barra inferior** y el panel a pantalla completa. Solo `<main>` hace scroll.
- Cada pantalla: `<Page>` + `<PageHeader title description actions crumb>` (`crumb` va a la cabecera del panel).
- Se probó en anchos de **320, 360 y 384 px** (iPhone SE, Galaxy S20/S24): nada puede quedar cortado. Los selects recortan con "…" (`SelectValue` tiene `data-slot="select-value"`; sin eso no se recorta). Los avisos van arriba en el celular para no tapar la barra ni el botón de enviar.
- Iconos de la interfaz: `lib/icons.ts` (lucide). En el mensaje de WhatsApp se usan los emojis de `ACTIVITY_TYPES` (`lib/helpers.ts`).

## Estructura

```
supabase/schema.sql      tablas, RLS, grants (proyecto nuevo)
supabase/permisos.sql    grants para un proyecto que ya tenía las tablas
supabase/ajustes.sql     tabla coach_settings (v0.3) para un proyecto existente
supabase/alumnos.sql     cuentas de alumnos (v0.4–0.6) para un proyecto existente; se puede re-ejecutar
src/lib/db.ts            capa de datos: Supabase o demo en localStorage (misma interfaz Db)
src/lib/helpers.ts       fechas (lunes = día 0), tipos de actividad, WhatsApp, ajustes locales, tema
src/lib/parse.ts         texto libre → tipo, km, minutos, intensidad
src/lib/settings-sync.ts ajustes del mensaje ↔ Supabase
src/lib/types.ts         tipos de las filas (TableMap)
src/lib/account.ts       roles, perfil del alumno, invitaciones (RPC de alumnos.sql)
src/pages/               week, athletes, athlete, plan, templates, settings, login, join, new-password, athlete-week, athlete-profile
src/components/          layout, diálogos, formularios, error-boundary; ui/ = shadcn
```

## Convenciones

- **Datos**: todo pasa por `db` (`list`, `listIn`, `get`, `insert`, `update`, `remove`, `removeWhere`). Una función nueva tiene que andar igual en Supabase y en demo (en demo los borrados en cascada están en `children`).
- **Cambios de esquema**: agregarlos al final de `supabase/schema.sql` **y** en un archivo nuevo `supabase/<nombre>.sql` para proyectos existentes, con `create ... if not exists`, RLS (`coach_id = auth.uid()`), `grant ... to authenticated` y `revoke ... from anon`. Cada tabla nueva necesita su `grant`: el proyecto **no da permisos automáticos**.
- **Ejecutar SQL en Supabase**: en el SQL Editor, el selector de rol (al lado de Run) tiene que decir **`postgres`**. Con `authenticated` los `grant` no hacen nada y no dan error (pasó una vez: la app mostraba "permission denied for table week_plans").
- Fechas siempre locales en `YYYY-MM-DD` (`toISO`, `fromISO`), nunca `toISOString()` para días.
- Después de guardar en un diálogo: primero `onOpenChange(false)` y después `onSaved(...)`, así la pantalla puede navegar (al revés, el cierre pisaba la navegación).

## Comandos

```
npm install
npm run dev      # con .env.local usa Supabase; sin él, modo demo
npm run build    # tsc + vite build (lo mismo que corre Vercel)
npx eslint src
```

`.env.local` (no se sube) tiene `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`; en Vercel están como Environment Variables. Para probar el modo demo con `npm run build`/`preview`, mover `.env.local` a otro lado mientras se compila.

El entorno de la nube **km-running-app** permite conectarse al proyecto de Supabase (`stuxpwhmwahsvmlhrsac.supabase.co`) y corre `npm ci` al empezar.

## Publicar

Push a `main` → Vercel compila y publica en 1–2 minutos. La PWA instalada se actualiza sola la próxima vez que se abre (a veces hay que cerrarla del todo). Si el cambio necesita SQL, avisarle a Matías qué archivo ejecutar **antes** de que se publique.

## Ideas pendientes (no pedidas todavía)

- Evolución por alumno (km por semana) con Chart de shadcn, como las Estadísticas de la academia.
- Asignar una actividad a varios alumnos a la vez.
- Importar actividades desde Strava o Garmin.
