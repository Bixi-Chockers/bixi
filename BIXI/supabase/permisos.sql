-- BIXI — Permisos para que la tienda y el panel puedan leer y escribir.
-- (Las reglas de seguridad de esquema.sql siguen decidiendo QUIÉN puede hacer qué.)

grant usage on schema public to anon, authenticated, service_role;

grant select on public.productos to anon, authenticated;
grant insert, update, delete on public.productos to authenticated;
grant select, update on public.pedidos to authenticated;
grant select on public.administradores to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant all on public.productos, public.pedidos, public.administradores to service_role;
grant usage, select on all sequences in schema public to service_role;

grant execute on function public.es_admin() to anon, authenticated, service_role;
