-- Entre Voces y Soluciones: base de datos.
-- Se pega completo en Supabase, SQL Editor, y se ejecuta una vez.
-- Todos pueden leer el calendario, los videos y los ajustes.
-- Solo las personas de la tabla "equipo" pueden cambiarlos o ver las suscripciones.

create table public.equipo (
  usuario uuid primary key references auth.users (id) on delete cascade
);

create table public.transmisiones (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 140),
  descripcion text not null default '' check (char_length(descripcion) <= 1000),
  invitada text not null default '' check (char_length(invitada) <= 140),
  inicio timestamptz not null,
  duracion_min int not null default 60 check (duracion_min between 5 and 720),
  enlace text not null default '' check (enlace = '' or enlace like 'https://%')
);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 140),
  tema text not null default '' check (char_length(tema) <= 40),
  enlace text not null check (enlace like 'https://%'),
  fecha date not null default current_date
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
alter table public.suscripciones enable row level security;

create policy "ver mi acceso" on public.equipo for select to authenticated using (usuario = (select auth.uid()));

create policy "leer transmisiones" on public.transmisiones for select to anon, authenticated using (true);
create policy "equipo edita transmisiones" on public.transmisiones for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer videos" on public.videos for select to anon, authenticated using (true);
create policy "equipo edita videos" on public.videos for all to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "leer ajustes" on public.ajustes for select to anon, authenticated using (true);
create policy "equipo edita ajustes" on public.ajustes for update to authenticated using (public.es_equipo()) with check (public.es_equipo());

create policy "equipo ve suscripciones" on public.suscripciones for select to authenticated using (public.es_equipo());
create policy "equipo borra suscripciones" on public.suscripciones for delete to authenticated using (public.es_equipo());

grant select on public.equipo to authenticated;
grant select on public.transmisiones, public.videos, public.ajustes to anon, authenticated;
grant insert, update, delete on public.transmisiones, public.videos to authenticated;
grant update on public.ajustes to authenticated;
grant select, delete on public.suscripciones to authenticated;
