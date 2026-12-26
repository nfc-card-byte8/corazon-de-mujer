-- Entre Voces y Soluciones: base de datos.
-- Se pega completo en Supabase, SQL Editor, y se ejecuta una vez.
-- Todos pueden leer la programación, los videos, las noticias, las fotos, el equipo, la publicidad y los ajustes.
-- Solo las personas de la tabla "equipo" pueden cambiarlos o ver las suscripciones.

-- "soporte" da acceso a Soporte técnico además de Administrador.
create table public.equipo (
  usuario uuid primary key references auth.users (id) on delete cascade,
  soporte boolean not null default false
);

create table public.transmisiones (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 140),
  descripcion text not null default '' check (char_length(descripcion) <= 1000),
  invitada text not null default '' check (char_length(invitada) <= 140),
  inicio timestamptz not null,
  duracion_min int not null default 60 check (duracion_min between 5 and 720),
  plataforma text not null default '' check (char_length(plataforma) <= 100),
  imagen text not null default '' check (imagen = '' or imagen like 'https://%'),
  enlace text not null default '' check (enlace = '' or enlace like 'https://%')
);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 140),
  tema text not null default '' check (char_length(tema) <= 40),
  enlace text not null check (enlace like 'https://%'),
  fecha date not null default current_date
);

create table public.noticias (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 140),
  texto text not null default '' check (char_length(texto) <= 1000),
  fecha date not null default current_date,
  imagen text not null default '' check (imagen = '' or imagen like 'https://%'),
  enlace text not null default '' check (enlace = '' or enlace like 'https://%')
);
insert into public.noticias (titulo, texto, fecha, enlace) values
  ('Nuevo reglamento de la ley contra la violencia hacia las mujeres', 'El Decreto 5.456 desarrolla la ley principal y organiza cómo deben coordinarse las instituciones y la comunidad.', '2026-11-02', 'https://accesoalajusticia.org/nuevo-reglamento-contra-violencia-hacia-mujeres-venezuela-avances-y-deudas-pendientes/'),
  ('36 Puntos Violeta en el país', 'Ofrecen orientación legal y acompañamiento psicológico. La línea 0800-MUJERES atiende las 24 horas.', '2026-11-11', 'https://rnv.gob.ve/puntos-violeta-nuevo-despliegue-nacional-minmujer/');

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 140),
  descripcion text not null default '' check (char_length(descripcion) <= 1000),
  imagen text not null check (imagen like 'https://%'),
  orden int not null default 1
);

-- Personas del equipo. Las que tienen "area" salen también en Asesorías.
create table public.personas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 100),
  cargo text not null default '' check (char_length(cargo) <= 100),
  area text not null default '' check (area in ('', 'Legal', 'Psicológica', 'Emocional', 'Emprendimiento')),
  perfil text not null default '' check (char_length(perfil) <= 3000),
  foto text not null default '' check (foto = '' or foto like 'https://%'),
  orden int not null default 1
);
insert into public.personas (nombre, cargo, area) values ('Yasmar Nuñez', 'Asesoría legal', 'Legal');

create table public.anuncios (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 100),
  imagen text not null default '' check (imagen = '' or imagen like 'https://%'),
  enlace text not null default '' check (enlace = '' or enlace like 'https://%'),
  orden int not null default 1 check (orden between 1 and 3)
);

create table public.ajustes (
  id int primary key default 1 check (id = 1),
  datos jsonb not null default '{}'
);
insert into public.ajustes (id) values (1);

create table public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  correo text not null check (char_length(correo) <= 254 and correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  nombre text not null default '' check (char_length(nombre) <= 100),
  creada timestamptz not null default now()
);
create unique index suscripciones_correo on public.suscripciones (lower(correo));

create function public.es_equipo() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.equipo where usuario = (select auth.uid())) $$;

-- El contacto y el aviso general solo los cambia soporte técnico.
create function public.cuidar_ajustes() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  if (new.datos -> 'contacto', new.datos -> 'aviso') is distinct from (old.datos -> 'contacto', old.datos -> 'aviso')
    and auth.uid() is not null
    and not exists (select 1 from public.equipo where usuario = auth.uid() and soporte)
  then raise exception 'Solo soporte técnico puede cambiar esto';
  end if;
  return new;
end $$;
create trigger cuidar_ajustes before update on public.ajustes for each row execute function public.cuidar_ajustes();

revoke execute on function public.cuidar_ajustes() from public, anon, authenticated;
revoke execute on function public.es_equipo() from public, anon;
grant execute on function public.es_equipo() to authenticated;

-- Suscribe sin revelar si un correo ya estaba en la lista.
create function public.suscribir(correo text, nombre text default '') returns void
language sql security definer set search_path = ''
as $$ insert into public.suscripciones (correo, nombre) values (trim(suscribir.correo), trim(suscribir.nombre)) on conflict do nothing $$;
revoke execute on function public.suscribir from public;
grant execute on function public.suscribir to anon, authenticated;

alter table public.equipo enable row level security;
alter table public.transmisiones enable row level security;
alter table public.videos enable row level security;
alter table public.ajustes enable row level security;
alter table public.noticias enable row level security;
alter table public.fotos enable row level security;
alter table public.personas enable row level security;
alter table public.anuncios enable row level security;
alter table public.suscripciones enable row level security;

create policy "ver mi acceso" on public.equipo for select to authenticated using (usuario = (select auth.uid()));

create policy "leer transmisiones" on public.transmisiones for select to anon, authenticated using (true);
create policy "equipo edita transmisiones" on public.transmisiones for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer videos" on public.videos for select to anon, authenticated using (true);
create policy "equipo edita videos" on public.videos for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer noticias" on public.noticias for select to anon, authenticated using (true);
create policy "equipo edita noticias" on public.noticias for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer fotos" on public.fotos for select to anon, authenticated using (true);
create policy "equipo edita fotos" on public.fotos for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer personas" on public.personas for select to anon, authenticated using (true);
create policy "equipo edita personas" on public.personas for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer anuncios" on public.anuncios for select to anon, authenticated using (true);
create policy "equipo edita anuncios" on public.anuncios for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer ajustes" on public.ajustes for select to anon, authenticated using (true);
create policy "equipo edita ajustes" on public.ajustes for update to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "equipo ve suscripciones" on public.suscripciones for select to authenticated using (public.es_equipo());
create policy "equipo borra suscripciones" on public.suscripciones for delete to authenticated using (public.es_equipo());

grant select on public.equipo to authenticated;
grant select on public.transmisiones, public.videos, public.noticias, public.fotos, public.personas, public.anuncios, public.ajustes to anon, authenticated;
grant insert, update, delete on public.transmisiones, public.videos, public.noticias, public.fotos, public.personas, public.anuncios to authenticated;
grant update on public.ajustes to authenticated;
grant select, delete on public.suscripciones to authenticated;

-- Fotos que sube el equipo desde el panel. Cualquiera puede verlas, solo el equipo puede subirlas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('imagenes', 'imagenes', true, 5242880, array['image/jpeg']);
create policy "equipo sube imagenes" on storage.objects for insert to authenticated with check (bucket_id = 'imagenes' and public.es_equipo());
