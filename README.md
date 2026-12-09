# KM Running app

App para que un entrenador de running, ciclismo y triatlón arme el plan semanal de cada alumno y se lo mande por WhatsApp.

Es una **app web instalable (PWA)**: se abre en el celular o en la PC, se "instala" con un ícono como una app normal y se actualiza sola. Los datos viven en **Supabase**, así que la PC y el celular ven lo mismo.

## Diseño

Usa la misma estética que la app de Academia Las Piedras: componentes **shadcn/ui** (Radix), Tailwind v4 con la paleta *neutral*, el acento naranja `--brand-orange`, la fuente Inter, avisos con sonner e íconos lucide. En la PC el menú va a la izquierda y el contenido en un panel flotante con bordes redondeados. En el celular el menú pasa a una barra inferior. Tiene modo claro, oscuro y «sistema» (Ajustes → Apariencia).

Los componentes de `src/components/ui/` son copias de los de la academia. Para cambiar colores, tocar solo las variables de `src/index.css`.

## Qué hace (v0.3)

- **Semana**: todos los alumnos activos con el estado del plan (sin plan, sin enviar, enviado) y el avance de la semana.
- **Alumnos**: ficha con deporte, nivel, celular, observaciones (lesiones, disponibilidad), carreras y objetivos con cuenta regresiva, y las últimas semanas con los km planificados.
- **Plan semanal**: grilla de lunes a domingo, varias actividades por día (tipo, km, minutos, intensidad, indicaciones) y una nota general.
  - **Copiar semana anterior** y ajustar.
  - Agregar actividades desde **plantillas** o libres, y guardar cualquier actividad como plantilla.
- **Enviar por WhatsApp**: arma el mensaje con emojis por día, objetivo y cuenta regresiva. Se puede editar antes de enviar. Abre WhatsApp con el alumno y el texto ya cargados (`wa.me`) y marca el plan como enviado.
- **Ajustes**: saludo, despedida, firma y código de país del celular. Se guardan en Supabase, así la PC y el celular usan los mismos. La apariencia (claro/oscuro) es de cada dispositivo.

Sin Supabase configurado, la app arranca en **modo demo**: guarda todo en el navegador. En Ajustes se pueden cargar datos de ejemplo.

## Preparada para el futuro

Hoy solo entra el entrenador. La base ya contempla que cada alumno tenga su propia cuenta:

- `athletes.user_id`: la cuenta del alumno, vacía por ahora.
- `plan_items.completed` y `plan_items.feedback`: para que el alumno marque lo que hizo y cómo se sintió.
- Las políticas de seguridad (RLS) en `supabase/schema.sql` ya permiten que un alumno con cuenta vea solo su plan y sus objetivos.

## Actualizar un proyecto de Supabase existente

Cuando una versión agrega tablas, trae su archivo en `supabase/`. Ejecutarlo en el SQL Editor con el rol `postgres`:

- `permisos.sql`: permisos de las tablas (v0.2).
- `ajustes.sql`: ajustes del mensaje compartidos entre dispositivos (v0.3).

## Desarrollo

```bash
npm install
npm run dev
```

## Conectar Supabase

1. Crear un proyecto gratis en [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: pegar el contenido de `supabase/schema.sql` y ejecutarlo. **Antes, revisar que el selector de rol (al lado de «Run») diga `postgres`.** Si dice `authenticated`, los permisos no se aplican y la app muestra «permission denied for table …».
3. **Authentication → Users → Add user**: crear el usuario del entrenador con email y contraseña.
4. **Authentication → Sign In / Providers**: desactivar "Allow new users to sign up", para que nadie más pueda crearse una cuenta.
5. Copiar `.env.example` a `.env.local` y completar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, que están en Project Settings → API. La *anon key* es pública por diseño: la seguridad la dan las políticas RLS.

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
