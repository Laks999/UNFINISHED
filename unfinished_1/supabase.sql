-- Pega todo esto en Supabase > SQL Editor > Run
create table comentarios (
  id bigint generated always as identity primary key,
  cancion text not null check (char_length(cancion) <= 20),
  nombre  text not null check (char_length(nombre) between 1 and 24),
  texto   text not null check (char_length(texto) between 1 and 300),
  creado  timestamptz not null default now()
);
create table reacciones (
  cancion text not null check (char_length(cancion) <= 20),
  emoji   text not null check (emoji in ('🔥','👍','🧌')),
  usuario text not null check (char_length(usuario) <= 40),
  primary key (cancion, emoji, usuario)
);
create table visitas (
  id bigint generated always as identity primary key,
  nombre text not null check (char_length(nombre) between 1 and 24),
  creado timestamptz not null default now()
);

alter table comentarios enable row level security;
alter table reacciones  enable row level security;
alter table visitas     enable row level security;

grant select, insert on comentarios to anon;
grant select, insert, delete on reacciones to anon;
grant insert on visitas to anon;          -- los nombres solo los ves tú

create policy leer_c   on comentarios for select to anon using (true);
create policy crear_c  on comentarios for insert to anon with check (true);
create policy leer_r   on reacciones  for select to anon using (true);
create policy crear_r  on reacciones  for insert to anon with check (true);
-- Sin contraseña no se puede comprobar el dueño de una reacción.
create policy borrar_r on reacciones  for delete to anon using (true);
create policy crear_v  on visitas     for insert to anon with check (true);
