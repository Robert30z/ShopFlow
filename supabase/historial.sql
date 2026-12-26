-- ShopFlow: HISTORIAL DEL CARRO para el cliente (solo lectura). BORRADOR 25-dic-2026. NO CORRIDO EN SUPABASE.
-- Requiere aprobaciones.sql (aprob_ip y aprob_rate_ok). Se puede correr dos veces.
-- Puerta 1, historial_ver: VIN + telefono COMPLETO -> trabajos, fechas y millas. Nunca nombre, precio ni recibo.
-- Puerta 2, historial_enlace: enlace privado (122 bits al azar) -> lo mismo + bajar los recibos en PDF.
-- Las tablas no las lee ni escribe nadie directo: todo pasa por las funciones.
create table if not exists public.historial_taller (
  slug   text primary key check (slug ~ '^[a-z0-9-]{3,40}$'),     -- lo pone el administrador a mano
  owner  uuid not null unique references auth.users(id) on delete cascade,
  activo boolean not null default false
);
create table if not exists public.historial_carro (
  owner    uuid not null references auth.users(id) on delete cascade,
  ro       text not null check (ro ~ '^[A-Za-z0-9_-]{1,40}$'),
  vin      text not null check (vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  tel      text not null check (tel ~ '^[0-9]{10}$'),
  vehiculo text not null default '' check (length(vehiculo) <= 60),
  fecha    date not null,
  millas   int check (millas between 0 and 2000000),
  trabajos text[] not null check (cardinality(trabajos) between 1 and 60 and length(array_to_string(trabajos, '')) <= 7200),
  h        text not null check (length(h) between 1 and 40),        -- huella de la orden: si cambia, su recibo viejo se borra
  primary key (owner, ro)
);
create index if not exists hist_vin_idx on public.historial_carro(owner, vin, tel);
create table if not exists public.historial_enlaces (
  token text primary key default replace(gen_random_uuid()::text, '-', '') check (token ~ '^[0-9a-f]{32}$'),
  owner uuid not null references auth.users(id) on delete cascade,
  vin   text not null, tel text not null, creado timestamptz not null default now(),
  unique (owner, vin, tel)                                          -- otro dueno = otro telefono = otro enlace
);
create table if not exists public.historial_recibos (
  owner uuid not null, ro text not null, h text not null,
  pdf   text not null check (length(pdf) <= 4000000 and pdf ~ '^JVBER'),   -- base64 de %PDF
  subido timestamptz not null default now(),
  primary key (owner, ro),
  foreign key (owner, ro) references public.historial_carro(owner, ro) on delete cascade deferrable initially deferred
);
alter table public.historial_taller  enable row level security;
alter table public.historial_carro   enable row level security;
alter table public.historial_enlaces enable row level security;
alter table public.historial_recibos enable row level security;
revoke all on public.historial_taller, public.historial_carro, public.historial_enlaces, public.historial_recibos from public, anon, authenticated;

create or replace function public._hist_visitas(p_owner uuid, p_vin text, p_tel text, p_recibo boolean) returns json
language sql stable security definer set search_path = public as $$
  select json_agg(json_build_object('fecha', x.fecha, 'millas', x.millas, 'trabajos', x.trabajos, 'vehiculo', x.vehiculo)::jsonb
         || case when p_recibo then jsonb_build_object('ro', x.ro, 'recibo', x.rec) else '{}'::jsonb end order by x.fecha desc, x.ro desc)
  from (select h.*, exists(select 1 from historial_recibos r where r.owner = h.owner and r.ro = h.ro and r.h = h.h) rec
        from historial_carro h where h.owner = p_owner and h.vin = p_vin and h.tel = p_tel order by h.fecha desc, h.ro desc limit 200) x;
$$;

create or replace function public.historial_ver(p_taller text, p_vin text, p_tel text) returns json
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_vin text; v_tel text; r json; k text;
begin
  if coalesce(length(p_taller), 0) > 40 or coalesce(length(p_vin), 99) > 40 or coalesce(length(p_tel), 99) > 25 then
    return json_build_object('ok', false, 'err', 'largo'); end if;
  if not public.aprob_rate_ok('hi:' || public.aprob_ip(), 30, interval '1 hour') then return json_build_object('ok', false, 'err', 'rate'); end if;
  v_vin := upper(regexp_replace(p_vin, '[^A-Za-z0-9]', '', 'g')); v_tel := right(regexp_replace(p_tel, '[^0-9]', '', 'g'), 10);
  if v_vin !~ '^[A-HJ-NPR-Z0-9]{17}$' then return json_build_object('ok', false, 'err', 'vin'); end if;
  if v_tel !~ '^[0-9]{10}$' then return json_build_object('ok', false, 'err', 'tel'); end if;
  -- Freno por carro: cuenta aparte de la IP (que se puede falsear). Es alto para que un extrano no deje fuera al cliente;
  -- y si lo lograra, el enlace privado le sigue abriendo.
  k := 'hv:' || md5(coalesce(p_taller, '') || '|' || v_vin);
  if not public.aprob_rate_ok(k, 200, interval '1 day') then return json_build_object('ok', false, 'err', 'rate'); end if;
  select owner into v_owner from historial_taller where slug = p_taller and activo;
  r := public._hist_visitas(v_owner, v_vin, v_tel, false);
  -- misma respuesta si el carro no existe o el telefono no cuadra
  if r is null then return json_build_object('ok', false, 'err', 'no'); end if;
  return json_build_object('ok', true, 'visitas', r);
end $$;

create or replace function public.historial_enlace(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare e historial_enlaces%rowtype; r json;
begin
  if coalesce(length(p_token), 0) <> 32 then return json_build_object('ok', false, 'err', 'no'); end if;
  if not public.aprob_rate_ok('he:' || public.aprob_ip(), 120, interval '1 hour') then return json_build_object('ok', false, 'err', 'rate'); end if;
  select l.* into e from historial_enlaces l join historial_taller t on t.owner = l.owner and t.activo where l.token = p_token;
  if not found then return json_build_object('ok', false, 'err', 'no'); end if;
  r := public._hist_visitas(e.owner, e.vin, e.tel, true);
  if r is null then return json_build_object('ok', false, 'err', 'no'); end if;
  return json_build_object('ok', true, 'visitas', r);
end $$;

create or replace function public.historial_recibo(p_token text, p_ro text) returns json
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if coalesce(length(p_token), 0) <> 32 or coalesce(length(p_ro), 0) not between 1 and 40 then return json_build_object('ok', false, 'err', 'no'); end if;
  if not public.aprob_rate_ok('hr:' || public.aprob_ip(), 60, interval '1 hour') then return json_build_object('ok', false, 'err', 'rate'); end if;
  select r.pdf into v from historial_enlaces l join historial_taller t on t.owner = l.owner and t.activo
    join historial_carro c on c.owner = l.owner and c.vin = l.vin and c.tel = l.tel and c.ro = p_ro
    join historial_recibos r on r.owner = c.owner and r.ro = c.ro and r.h = c.h where l.token = p_token;
  if v is null then return json_build_object('ok', false, 'err', 'no'); end if;
  return json_build_object('ok', true, 'pdf', v);
end $$;

-- ===== lo que usa la app del taller (con su cuenta) =====
-- Manda la lista completa; reemplaza la anterior en una sola transaccion. Devuelve los enlaces y que recibos faltan.
create or replace function public.historial_publicar(p_filas jsonb, p_activo boolean, p_rev bigint) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then return json_build_object('ok', false, 'err', 'sesion'); end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 20000 then return json_build_object('ok', false, 'err', 'filas'); end if;
  perform pg_advisory_xact_lock(hashtext('hist:' || u::text));
  -- Primero la version, antes de tocar nada: un aparato atrasado no pisa la lista ni prende o apaga el historial
  if p_rev is distinct from (select s.rev from shops s where s.owner = u for share) then return json_build_object('ok', false, 'err', 'atrasado'); end if;
  update historial_taller set activo = coalesce(p_activo, false) where owner = u;
  if not found then return json_build_object('ok', false, 'err', 'taller'); end if;
  if not coalesce(p_activo, false) then return json_build_object('ok', true, 'n', 0); end if;   -- apagar no borra nada
  create temp table if not exists _hf (ro text, vin text, tel text, vehiculo text, fecha date, millas int, trabajos text[], h text) on commit drop;
  truncate _hf;
  insert into _hf select * from jsonb_to_recordset(p_filas) as f(ro text, vin text, tel text, vehiculo text, fecha date, millas int, trabajos text[], h text);
  delete from historial_carro c where c.owner = u and not exists (select 1 from _hf f where f.ro = c.ro);
  insert into historial_carro(owner, ro, vin, tel, vehiculo, fecha, millas, trabajos, h)
    select u, ro, vin, tel, coalesce(vehiculo, ''), fecha, millas, trabajos, h from _hf
    on conflict (owner, ro) do update set vin = excluded.vin, tel = excluded.tel, vehiculo = excluded.vehiculo, fecha = excluded.fecha,
      millas = excluded.millas, trabajos = excluded.trabajos, h = excluded.h;
  delete from historial_recibos r where r.owner = u and not exists (select 1 from historial_carro c where c.owner = u and c.ro = r.ro and c.h = r.h);
  insert into historial_enlaces(owner, vin, tel) select distinct u, vin, tel from historial_carro where owner = u on conflict (owner, vin, tel) do nothing;
  return json_build_object('ok', true, 'n', (select count(*) from historial_carro where owner = u),
    'faltan', (select coalesce(json_agg(c.ro), '[]'::json) from historial_carro c where c.owner = u and not exists (select 1 from historial_recibos r where r.owner = u and r.ro = c.ro)));
end $$;

create or replace function public.historial_subir_recibo(p_ro text, p_h text, p_pdf text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then return json_build_object('ok', false, 'err', 'sesion'); end if;
  if length(p_pdf) > 4000000 then return json_build_object('ok', false, 'err', 'grande'); end if;
  perform pg_advisory_xact_lock(hashtext('hist:' || u::text));
  if not exists (select 1 from historial_carro where owner = u and ro = p_ro and h = p_h) then return json_build_object('ok', false, 'err', 'cambio'); end if;
  insert into historial_recibos(owner, ro, h, pdf) values (u, p_ro, p_h, p_pdf)
    on conflict (owner, ro) do update set h = excluded.h, pdf = excluded.pdf, subido = now();
  return json_build_object('ok', true);
end $$;

-- El enlace del carro de una orden. Con p_nuevo, el viejo deja de abrir al momento (se vendio el carro, se mando a quien no era).
create or replace function public.historial_token(p_ro text, p_nuevo boolean) returns json
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  update historial_enlaces l set token = case when p_nuevo then replace(gen_random_uuid()::text, '-', '') else l.token end
    from historial_carro c where c.owner = auth.uid() and c.ro = p_ro and l.owner = c.owner and l.vin = c.vin and l.tel = c.tel returning l.token into t;
  return json_build_object('ok', t is not null, 'token', t);
end $$;

revoke all on function public.aprob_ip() from public, anon, authenticated;   -- solo la usan las puertas, que corren como su dueno
revoke all on function public._hist_visitas(uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.historial_ver(text, text, text), public.historial_enlace(text), public.historial_recibo(text, text) from public;
grant execute on function public.historial_ver(text, text, text), public.historial_enlace(text), public.historial_recibo(text, text) to anon, authenticated;
revoke all on function public.historial_publicar(jsonb, boolean, bigint), public.historial_subir_recibo(text, text, text), public.historial_token(text, boolean) from public, anon;
grant execute on function public.historial_publicar(jsonb, boolean, bigint), public.historial_subir_recibo(text, text, text), public.historial_token(text, boolean) to authenticated;
