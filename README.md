# KM Running app

App para que un entrenador de running, ciclismo y triatlón arme el plan semanal de cada alumno y se lo mande por WhatsApp.

Es una **app web instalable (PWA)**: se abre en el celular o en la PC, se "instala" con un ícono como una app normal y se actualiza sola. Los datos viven en **Supabase**, así que la PC y el celular ven lo mismo.

## Diseño

Usa la misma estética que la app de Academia Las Piedras: componentes **shadcn/ui** (Radix), Tailwind v4 con la paleta *neutral*, el acento naranja `--brand-orange`, la fuente Inter, avisos con sonner e íconos lucide. En la PC el menú va a la izquierda y el contenido en un panel flotante con bordes redondeados. En el celular el menú pasa a una barra inferior. Tiene modo claro, oscuro y «sistema» (Ajustes → Apariencia).

Los componentes de `src/components/ui/` son copias de los de la academia. Para cambiar colores, tocar solo las variables de `src/index.css`.

## Qué hace (v0.6)

- **Semana**: todos los alumnos activos con el estado del plan (sin plan, sin enviar, enviado) y el avance de la semana.
- **Alumnos**: ficha con deporte, nivel, celular, **notas internas** (solo las ve el entrenador), **indicaciones para el alumno** (las ve en la app y se pueden sumar al mensaje), carreras y objetivos con cuenta regresiva, y las últimas semanas con los km planificados.
- **Plan semanal**: grilla de lunes a domingo, varias actividades por día (tipo, km, minutos, intensidad, indicaciones) y una nota general.
  - **Copiar semana anterior** y ajustar.
  - Agregar actividades desde **plantillas** o libres, y guardar cualquier actividad como plantilla.
- **Escribir como en WhatsApp**: cada actividad se carga con una frase ("60' de bici ritmo medio") y la app deduce el tipo, los km, los minutos y la intensidad.
- **Enviar por WhatsApp**: el mensaje sale con el estilo del entrenador: saludo y charla de esa semana, una línea por día de lunes a lunes, y la despedida que elijas. También hay un estilo detallado con fecha, emoji y km. Se puede editar antes de enviar. Abre WhatsApp con el alumno y el texto ya cargados (`wa.me`) y marca el plan como enviado.
- **Cuentas de alumnos**: desde la ficha, «Invitar por WhatsApp» manda un link que sirve una sola vez. Con ese link el alumno crea su cuenta (email y contraseña) y después entra desde cualquier dispositivo. Si se olvida la contraseña, la recupera solo por email.
- **Vista del alumno**: «Mi semana» (lo de hoy arriba y la semana completa, con su próximo objetivo, sus indicaciones y la nota de la semana) y «Perfil».
- **Lo que hizo cada alumno**: en cada actividad marca «La hice» (cómo se sintió, km, minutos y un comentario) o «No la hice» (por qué). El entrenador lo ve en el plan y en la ficha («3 de 4 hechas»).
- **Ajustes**: saludo, despedida, firma y código de país del celular. Se guardan en Supabase, así la PC y el celular usan los mismos. La apariencia (claro/oscuro) es de cada dispositivo.

Sin Supabase configurado, la app arranca en **modo demo**: guarda todo en el navegador. En Ajustes se pueden cargar datos de ejemplo.

## Preparada para el futuro

- Gráficas de evolución, notificaciones push, entrar con Google y Strava.

## Actualizar un proyecto de Supabase existente

Cuando una versión agrega tablas, trae su archivo en `supabase/`. Ejecutarlo en el SQL Editor con el rol `postgres`:

- `permisos.sql`: permisos de las tablas (v0.2).
- `ajustes.sql`: ajustes del mensaje compartidos entre dispositivos (v0.3).
- `alumnos.sql`: cuentas de alumnos (v0.4), estilo del mensaje (v0.5) y lo que hizo cada alumno (v0.6). Incluye lo de `ajustes.sql`. Se puede ejecutar más de una vez. Además, hacer los pasos 4 a 6 de «Conectar Supabase».

## Desarrollo

```bash
npm install
npm run dev
```

## Conectar Supabase

1. Crear un proyecto gratis en [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: pegar el contenido de `supabase/schema.sql` y ejecutarlo. **Antes, revisar que el selector de rol (al lado de «Run») diga `postgres`.** Si dice `authenticated`, los permisos no se aplican y la app muestra «permission denied for table …».
3. **Authentication → Users → Add user**: crear el usuario del entrenador. Después, en el SQL Editor: `insert into coaches (user_id) select id from auth.users where email = 'EMAIL DEL ENTRENADOR';`
4. **Authentication → Sign In / Providers → Email**: dejar activado "Allow new users to sign up" (los alumnos crean su cuenta con el link) y desactivar "Confirm email". Una cuenta sin invitación no ve ni puede crear nada.
5. **Authentication → URL Configuration**: *Site URL* = la dirección de la app; en *Redirect URLs* agregar `<dirección de la app>/nueva-contrasena` (el link de «Olvidé mi contraseña» vuelve ahí).
6. **Authentication → Emails → SMTP Settings**: configurar un servidor de correo propio (por ejemplo Resend, gratis). El de Supabase solo manda unos pocos emails por hora y solo a los miembros del proyecto.
7. Copiar `.env.example` a `.env.local` y completar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, que están en Project Settings → API. La *anon key* es pública por diseño: la seguridad la dan las políticas RLS.

## Publicar

Cualquier hosting estático sirve, por ejemplo Vercel, Netlify o Cloudflare Pages:

- Comando de build: `npm run build`
- Carpeta de salida: `dist`
- Variables de entorno: las dos `VITE_SUPABASE_*`
- Hace falta que todas las rutas vayan a `index.html`. En Vercel ya viene configurado en `vercel.json`.

Para instalarla en el celular, abrir la URL en Chrome (Android) o Safari (iPhone) y elegir **"Agregar a pantalla de inicio"**.

## Estructura

```
supabase/schema.sql      tablas + seguridad
src/index.css            tema shadcn (mismas variables que la academia)
src/lib/db.ts            capa de datos (Supabase o demo en localStorage)
src/lib/helpers.ts       fechas, tipos de actividad, armado del mensaje de WhatsApp
src/lib/icons.ts         íconos lucide por tipo de actividad y deporte
src/pages/               semana, alumnos, ficha, plan semanal, plantillas, ajustes, login
src/components/          layout, diálogos, formularios; ui/ = componentes shadcn
```
