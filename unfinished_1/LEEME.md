# UNFINISHED: página del álbum

## 1. Abrirla en Visual Studio Code
1. Descomprime el .zip y en VS Code usa **Archivo > Abrir carpeta**.
2. Instala la extensión **Live Server**.
3. Clic derecho en `index.html` > **Open with Live Server**.

## 2. Poner tus canciones
Tus 8 canciones ya están en la carpeta `canciones` (`01.mp3` a `08.mp3`).
Los títulos, el artista y la cantidad de temas se cambian en `config.js`.
Usa MP3: los WAV pesan mucho y cargan lento.

## 3. Comentarios compartidos (obligatorio antes de publicar)
Sin este paso cada persona solo ve sus propios comentarios.
1. Crea un proyecto en https://supabase.com
2. En **SQL Editor**, pega el contenido de `supabase.sql` y ejecútalo.
3. Copia la **Project URL** y la clave pública (**anon** o **publishable**)
   en `supabaseUrl` y `supabaseKey` de `config.js`.
   Nunca pongas la clave `secret` ni `service_role`.

Los nombres de quienes entran aparecen en **Table Editor > visitas**.
Para borrar un comentario ofensivo: **Table Editor > comentarios**.

## 4. Publicarla
Arrastra la carpeta a https://app.netlify.com/drop

## Ten en cuenta
- Sin contraseña, cualquiera puede usar el nombre de otro.
- Quien sepa de programación podría descargar los audios o alterar reacciones.
  Si las canciones son inéditas, sube solo adelantos o baja calidad.
