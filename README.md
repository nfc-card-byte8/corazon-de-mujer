# Entre Voces y Soluciones

App web de orientación para mujeres en Venezuela. Apartados: inicio con el directo o el último video, programación, leyes, quiénes somos, asesorías, contacto, galería, suscripción y donaciones, y canales de ayuda. Se puede instalar en el móvil desde el navegador.

La web pública usa el proyecto `entre-voces-y-soluciones` de Supabase.

No necesita compilación. Para verla en local: `npx serve .` y abrir la dirección que indique.

## Qué hay en cada sitio

| Archivo | Contenido |
| --- | --- |
| `js/config.js` | Teléfono, correo, canales de YouTube, Twitch y TikTok, y conexión con Supabase |
| `js/datos.js` | Leyes, formas de violencia y directorio de ayuda, con su fuente |
| `index.html`, `css/estilos.css`, `js/app.js` | La web pública |
| `js/panel.js` | El panel del equipo (`#panel`): directo, programación, videos, noticias, fotos, personas, publicidad, textos, donaciones y suscripciones |
| `js/soporte.js` | Soporte técnico (`#soporte`): estado de la web, datos de contacto, aviso general, copias y arreglos |
| `manifest.webmanifest`, `sw.js` | Instalación en el móvil y uso sin conexión. Si añades archivos a la web, ponlos en la lista de `sw.js` |
| `supabase/esquema.sql` | La base de datos y sus permisos |

## Modo de prueba

Mientras `js/config.js` no tenga los datos de Supabase, la web muestra ejemplos marcados como "Ejemplo", avisos "Falta: …" en lo que aún no se ha entregado, y los cambios del panel solo se guardan en ese navegador. No la anuncies al público en este modo. Los paneles se abren sin cuenta, porque no hay datos reales que proteger. Si añades `clavesPrueba: { administrador: "…", soporte: "…" }` a `js/config.js`, pedirán esas claves.

## Conectar la base de datos

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En SQL Editor, pega `supabase/esquema.sql` y ejecútalo. También crea el depósito `imagenes` para las fotos del panel.
3. En Authentication, crea un usuario por cada persona del equipo y desactiva el registro público.
   Quien tenga usuario entra por "Iniciar sesión". Para una suscriptora, créalo igual, pero sin el paso 4: solo ese paso da acceso al panel.
4. Da acceso a los paneles en SQL Editor. Con `true` abre también Soporte técnico; con `false`, solo Administrador:
   `insert into public.equipo (usuario, soporte) select id, true from auth.users where email = 'correo@ejemplo.com';`
5. Copia la URL del proyecto y la clave pública (`sb_publishable_…`, o `anon` en proyectos antiguos) en `js/config.js`. Nunca uses ahí la clave secreta (`sb_secret_…` o `service_role`).

## Mantener los datos de ayuda

Los usan mujeres en riesgo. Llama a cada número antes de publicar y al menos cada tres meses, corrige `js/datos.js` y actualiza el campo `revisado`.

El formulario de asesoría no guarda nada: abre WhatsApp o el correo con el texto escrito.
