-- =========================================================
-- BIXI — Base de datos en Supabase
-- Cómo usarlo: en Supabase, abrí "SQL Editor" > "New query",
-- pegá TODO este archivo y tocá "Run". Se corre una sola vez.
-- =========================================================

-- ---------- Administradores ----------
-- Solo los emails de esta tabla pueden editar productos y ver pedidos.
create table if not exists public.administradores (
  email text primary key
);

-- ⚠️ CAMBIÁ este email por el que vas a usar para entrar al panel:
insert into public.administradores (email) values (lower('miabauducco08@gmail.com'))
on conflict do nothing;

create or replace function public.es_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.administradores
    where email = lower(auth.jwt() ->> 'email')
  );
$$;

alter table public.administradores enable row level security;
create policy "admins se ven a sí mismos" on public.administradores
  for select using (public.es_admin());

-- ---------- Productos ----------
create table if not exists public.productos (
  id          bigint generated always as identity primary key,
  nombre      text    not null,
  categoria   text    not null default 'Collares',
  precio      integer not null check (precio >= 0),
  descripcion text    not null default '',
  imagen_url  text    not null default '',
  stock       boolean not null default true,
  nuevo       boolean not null default false,
  activo      boolean not null default true,   -- false = oculto en la tienda
  orden       integer not null default 0,
  creado_en   timestamptz not null default now()
);

alter table public.productos enable row level security;

create policy "todos ven los productos activos" on public.productos
  for select using (activo or public.es_admin());
create policy "admins crean productos" on public.productos
  for insert with check (public.es_admin());
create policy "admins editan productos" on public.productos
  for update using (public.es_admin()) with check (public.es_admin());
create policy "admins borran productos" on public.productos
  for delete using (public.es_admin());

-- ---------- Pedidos ----------
-- Los crea el servidor (Vercel) al iniciar un pago. Solo admins los leen.
create table if not exists public.pedidos (
  id            uuid primary key default gen_random_uuid(),
  items         jsonb   not null,
  total         integer not null,
  estado        text    not null default 'pendiente', -- pendiente | pagado | rechazado
  mp_preferencia text,
  mp_pago       text,
  comprador     jsonb,
  creado_en     timestamptz not null default now()
);

alter table public.pedidos enable row level security;
create policy "admins ven pedidos" on public.pedidos
  for select using (public.es_admin());
create policy "admins editan pedidos" on public.pedidos
  for update using (public.es_admin());

-- ---------- Fotos de productos (Storage) ----------
insert into storage.buckets (id, name, public)
values ('productos', 'productos', true)
on conflict (id) do nothing;

create policy "fotos públicas" on storage.objects
  for select using (bucket_id = 'productos');
create policy "admins suben fotos" on storage.objects
  for insert with check (bucket_id = 'productos' and public.es_admin());
create policy "admins cambian fotos" on storage.objects
  for update using (bucket_id = 'productos' and public.es_admin());
create policy "admins borran fotos" on storage.objects
  for delete using (bucket_id = 'productos' and public.es_admin());

-- ---------- Productos de ejemplo (podés borrarlos desde el panel) ----------
insert into public.productos (nombre, categoria, precio, descripcion, nuevo, stock, orden) values
  ('Collar Cadena Heart', 'Collares', 12900, 'Cadena eslabón con dije de corazón, como el de nuestro logo.', true,  true,  1),
  ('Collar Medalla',      'Collares', 11500, 'Cadena fina con medalla redonda en acero dorado. No se oscurece.', false, true, 2),
  ('Collar Doble Cadena', 'Collares', 14200, 'Dos cadenas de distinto largo en un solo collar, listo para usar.', false, false, 3),
  ('Choker Perlitas',     'Chokers',   9800, 'Choker de perlas sintéticas con cierre dorado ajustable.', true, true, 4),
  ('Choker Eslabones',    'Chokers',  10500, 'Choker de eslabones gruesos en acero dorado.', false, true, 5),
  ('Choker Corazón Rosa', 'Chokers',   8900, 'Choker fino con mini corazón esmaltado en rosa.', false, true, 6);
