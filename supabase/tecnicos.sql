-- ShopFlow — PORTAL DEL TÉCNICO (la puerta de cada técnico)
-- =============================================================================
-- QUÉ RESUELVE (10-dic-2026, pedido de Roberto): Michael y Solimar trabajan carros que
-- Roberto les pasa. Necesitan ver la orden en SU iPad (cliente, carro, queja, qué hacer),
-- subir fotos, escribir lo que encontraron y marcar "terminado". Pero NO pueden ver el
-- dinero del taller, los otros clientes, ni borrar nada.
--
-- POR QUÉ NO SE LES DA LA CUENTA DEL TALLER: `shops` guarda TODA la base en una fila.
-- Quien entra con ese login lo ve todo. Aquí cada técnico tiene un TOKEN de 128 bits
-- (va en su enlace) y solo puede usar dos puertas:
--   tec_listar(token)            -> sus órdenes asignadas (lo que el taller publicó)
--   tec_reportar(token, ro, ...) -> escribe SU reporte en una orden SUYA
-- No hay listado de otros técnicos, ni búsqueda, ni acceso a `shops`.
--
-- CÓMO SE PEGA: Supabase → SQL Editor → New query → pegar TODO → Run.
-- Es idempotente: se puede correr otra vez sin romper nada. No toca `shops` ni `aprobaciones`.
-- =============================================================================

-- ============ ACCESOS: un token por técnico ============
create table if not exists public.tec_accesos (
  token    text primary key,                         -- 16 bytes al azar en hex; vive en el enlace del técnico
  owner    uuid not null references auth.users(id) on delete cascade,
  tec_id   text not null,                            -- TEC-1, TEC-2 ...
  nombre   text,
  activo   boolean not null default true,
  creado   timestamptz not null default now()
);
alter table public.tec_accesos drop constraint if exists tec_token_largo;
alter table public.tec_accesos add constraint tec_token_largo check (token ~ '^[0-9a-f]{32}$');
create index if not exists tec_accesos_owner_idx on public.tec_accesos(owner, tec_id);
-- Codex 10-dic (#13): un solo acceso ACTIVO por técnico. Al dar uno nuevo, la app apaga el viejo primero.
update public.tec_accesos a set activo = false
 where a.activo and exists (select 1 from public.tec_accesos b
                             where b.owner = a.owner and b.tec_id = a.tec_id and b.activo
                               and (b.creado > a.creado or (b.creado = a.creado and b.token > a.token)));
drop index if exists public.tec_accesos_uno_activo;
create unique index tec_accesos_uno_activo on public.tec_accesos(owner, tec_id) where activo;
-- Resumen de lo que lleva ganado ESE técnico (su parte), lo pone el dueño al publicar.
alter table public.tec_accesos add column if not exists resumen jsonb;

-- ============ TRABAJOS: lo que el taller le publica a cada técnico ============
create table if not exists public.tec_trabajos (
  owner       uuid not null references auth.users(id) on delete cascade,
  ro          text not null,                         -- RO-18
  tec_id      text not null,                         -- a quién está asignada AHORA
  datos       jsonb not null default '{}'::jsonb,    -- lo que el técnico necesita ver (sin dinero del taller)
  estado      text not null default 'asignado',      -- asignado | camino | trabajando | terminado | quitado
  reporte     jsonb,                                 -- lo que escribe el técnico (hallazgos, recomendaciones, fotos, reloj)
  reporte_at  timestamptz,                           -- hora del SERVIDOR del último reporte
  aplicado_at timestamptz,                           -- cuando la app del taller lo bajó a la orden
  publicado   timestamptz not null default now(),
  primary key (owner, ro)
);
alter table public.tec_trabajos drop constraint if exists tec_estado_ok;
alter table public.tec_trabajos add constraint tec_estado_ok
  check (estado in ('asignado','camino','trabajando','terminado','quitado'));
create index if not exists tec_trab_tec_idx on public.tec_trabajos(owner, tec_id);

-- ============ SEGURIDAD: el dueño ve y maneja lo suyo; el técnico NO toca las tablas ============
alter table public.tec_accesos  enable row level security;
alter table public.tec_trabajos enable row level security;
revoke all on public.tec_accesos  from anon;
revoke all on public.tec_trabajos from anon;
grant select, insert, update, delete on public.tec_accesos  to authenticated;
-- Codex 10-dic (#2 #5): el dueño NO escribe directo en tec_trabajos. Publica SOLO por tec_publicar()
-- (allowlist de campos, limpia el reporte si cambia el técnico, retira lo que ya no toca) y solo
-- puede marcar el acuse `aplicado_at`. Así "nunca dinero" lo garantiza el servidor, no el JavaScript.
revoke insert, update, delete on public.tec_trabajos from authenticated;
grant select on public.tec_trabajos to authenticated;
grant update (aplicado_at) on public.tec_trabajos to authenticated;

drop policy if exists "tec_acc_owner" on public.tec_accesos;
create policy "tec_acc_owner" on public.tec_accesos for all
  using (auth.uid() = owner) with check (auth.uid() = owner);
drop policy if exists "tec_trab_owner" on public.tec_trabajos;
create policy "tec_trab_owner" on public.tec_trabajos for all
  using (auth.uid() = owner) with check (auth.uid() = owner);

-- ============ FRENO DE INTENTOS (por IP) ============
create table if not exists public.tec_rl (
  k       text primary key,
  ventana timestamptz not null default now(),
  n       int not null default 0
);
alter table public.tec_rl enable row level security;      -- sin policies = nadie desde afuera
revoke all on public.tec_rl from anon, authenticated;

create or replace function public.tec_ip() returns text
language sql stable as $$
  select left(coalesce(
    nullif(trim(split_part(
      coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''),
      ',', 1)), ''),
    'anon'), 64);
$$;

create or replace function public.tec_rate_ok(p_k text, p_max int, p_win interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.tec_rl%rowtype;
begin
  if random() < 0.01 then delete from public.tec_rl where ventana < now() - interval '1 day'; end if;
  insert into public.tec_rl(k) values (p_k) on conflict (k) do nothing;
  select * into r from public.tec_rl where k = p_k for update;
  if r.ventana < now() - p_win then
    update public.tec_rl set ventana = now(), n = 1 where k = p_k;
    return true;
  end if;
  if r.n >= p_max then return false; end if;
  update public.tec_rl set n = n + 1 where k = p_k;
  return true;
end $$;

-- ============ PUERTA 1: el técnico ve SUS órdenes ============
create or replace function public.tec_listar(p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare acc public.tec_accesos%rowtype; lista json;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return json_build_object('ok', false, 'err', 'token'); end if;
  if not public.tec_rate_ok('l:' || md5(p_token), 300, interval '10 minutes')
     or not public.tec_rate_ok('li:' || public.tec_ip(), 2000, interval '10 minutes') then
    return json_build_object('ok', false, 'err', 'rate');
  end if;
  select * into acc from public.tec_accesos where token = p_token;
  if not found or not acc.activo then return json_build_object('ok', false, 'err', 'no'); end if;
  select coalesce(json_agg(json_build_object(
           'ro', t.ro, 'datos', t.datos, 'estado', t.estado, 'reporte', t.reporte,
           'reporte_at', t.reporte_at, 'publicado', t.publicado) order by t.publicado desc), '[]'::json)
    into lista
    from public.tec_trabajos t
   where t.owner = acc.owner and t.tec_id = acc.tec_id
     and t.estado <> 'quitado'
     and (t.estado <> 'terminado' or coalesce(t.reporte_at, t.publicado) > now() - interval '7 days');
  return json_build_object('ok', true, 'nombre', acc.nombre, 'tec_id', acc.tec_id, 'trabajos', lista,
                           'resumen', coalesce(acc.resumen, '{}'::jsonb));
end $$;

-- ============ PUERTA 2: el técnico escribe SU reporte en una orden SUYA ============
-- p_reporte = {"hallazgos":"...", "recomendaciones":[{"nombre":"...","nota":"...","urgencia":"..."}],
--              "fotos":["data:image/jpeg;base64,..."], "reloj_seg": 1234}
create or replace function public.tec_reportar(p_token text, p_ro text, p_reporte jsonb, p_estado text) returns json
language plpgsql security definer set search_path = '' as $$
declare acc public.tec_accesos%rowtype; t public.tec_trabajos%rowtype; f jsonb; v_rep jsonb; v_recs jsonb; v_seg numeric;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return json_build_object('ok', false, 'err', 'token'); end if;
  if not public.tec_rate_ok('r:' || md5(p_token), 120, interval '10 minutes')
     or not public.tec_rate_ok('ri:' || public.tec_ip(), 1000, interval '10 minutes') then
    return json_build_object('ok', false, 'err', 'rate');
  end if;
  select * into acc from public.tec_accesos where token = p_token;
  if not found or not acc.activo then return json_build_object('ok', false, 'err', 'no'); end if;
  if p_estado is null or p_estado not in ('asignado','camino','trabajando','terminado') then
    return json_build_object('ok', false, 'err', 'estado');
  end if;
  if p_reporte is not null and jsonb_typeof(p_reporte) <> 'object' then
    return json_build_object('ok', false, 'err', 'reporte');
  end if;
  if p_reporte is not null and octet_length(p_reporte::text) > 3000000 then
    return json_build_object('ok', false, 'err', 'grande');
  end if;
  if p_reporte ? 'fotos' then
    if jsonb_typeof(p_reporte -> 'fotos') <> 'array' or jsonb_array_length(p_reporte -> 'fotos') > 10 then
      return json_build_object('ok', false, 'err', 'fotos');
    end if;
    for f in select * from jsonb_array_elements(p_reporte -> 'fotos') loop
      if jsonb_typeof(f) <> 'string' or left(f #>> '{}', 23) <> 'data:image/jpeg;base64,'
         or length(f #>> '{}') > 300000 or substr(f #>> '{}', 24) !~ '^[A-Za-z0-9+/]+=*$' then
        return json_build_object('ok', false, 'err', 'fotos');
      end if;
    end loop;
  end if;
  select * into t from public.tec_trabajos where owner = acc.owner and ro = p_ro for update;
  if not found or t.tec_id <> acc.tec_id or t.estado = 'quitado' then
    return json_build_object('ok', false, 'err', 'no');
  end if;
  -- Codex 10-dic (#14): se guarda SOLO lo conocido, con tope de largo por campo. Nada de claves extra.
  if p_reporte is not null then
    if p_reporte ? 'recomendaciones' and jsonb_typeof(p_reporte -> 'recomendaciones') <> 'array' then
      return json_build_object('ok', false, 'err', 'reporte');
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
             'nombre',   left(coalesce(r ->> 'nombre', ''), 140),
             'nota',     left(coalesce(r ->> 'nota', ''), 400),
             'urgencia', case when r ->> 'urgencia' in ('recomendado','importante','urgente') then r ->> 'urgencia' else 'recomendado' end)), '[]'::jsonb)
      into v_recs
      from (select r from jsonb_array_elements(coalesce(p_reporte -> 'recomendaciones', '[]'::jsonb)) r
             where jsonb_typeof(r) = 'object' and coalesce(btrim(r ->> 'nombre'), '') <> '' limit 30) x;
    v_seg := case when jsonb_typeof(p_reporte -> 'reloj_seg') = 'number'
                  then least(greatest((p_reporte ->> 'reloj_seg')::numeric, 0), 864000) else 0 end;
    v_rep := jsonb_build_object(
      'hallazgos', left(coalesce(case when jsonb_typeof(p_reporte -> 'hallazgos') = 'string' then p_reporte ->> 'hallazgos' end, ''), 4000),
      'recomendaciones', v_recs,
      'fotos', coalesce(p_reporte -> 'fotos', '[]'::jsonb),
      'reloj_seg', round(v_seg));
  end if;
  update public.tec_trabajos set
    reporte     = coalesce(v_rep, t.reporte),
    estado      = p_estado,
    reporte_at  = now(),
    aplicado_at = null
  where owner = acc.owner and ro = p_ro;
  return json_build_object('ok', true, 'estado', p_estado, 'reporte_at', now());
end $$;

-- ============ PUBLICAR (solo el DUEÑO, con su sesión) ============
-- La app manda la lista COMPLETA de órdenes abiertas asignadas a técnicos con enlace. El servidor:
--   * guarda SOLO los campos permitidos (allowlist): nunca precios, totales ni pagos;
--   * si la orden cambió de técnico, borra el estado y el reporte del anterior (no se filtra);
--   * retira ('quitado') todo lo que ya no está en la lista (cerrada, borrada, desasignada).
-- La lista es la fuente de verdad, no una caché del iPad (Codex 10-dic #1 #2 #5).
create or replace function public.tec_lista_txt(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(left(x, 140)), '[]'::jsonb)
    from (select e #>> '{}' as x
            from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) e
           where jsonb_typeof(e) = 'string' limit 40) s;
$$;

drop function if exists public.tec_publicar(jsonb);
create or replace function public.tec_publicar(p_trabajos jsonb, p_resumen jsonb default null) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); it jsonb; d jsonb; v jsonb; v_ro text; v_tec text; ros text[] := '{}'; n int := 0; q int := 0;
        k text; rs jsonb;
begin
  if uid is null then return json_build_object('ok', false, 'err', 'sesion'); end if;
  if p_trabajos is null or jsonb_typeof(p_trabajos) <> 'array' or jsonb_array_length(p_trabajos) > 300 then
    return json_build_object('ok', false, 'err', 'lista');
  end if;
  -- Codex 2da pasada (#9): se valida TODA la lista antes de tocar nada. Una lista mala no retira nada.
  for it in select * from jsonb_array_elements(p_trabajos) loop
    if jsonb_typeof(it) <> 'object' or jsonb_typeof(it -> 'ro') <> 'string' or jsonb_typeof(it -> 'tec_id') <> 'string'
       or length(it ->> 'ro') not between 1 and 40 or length(it ->> 'tec_id') not between 1 and 20 then
      return json_build_object('ok', false, 'err', 'item');
    end if;
    if (it ->> 'ro') = any(ros) then return json_build_object('ok', false, 'err', 'repetida'); end if;
    ros := ros || (it ->> 'ro');
  end loop;
  -- (#2) un dueño publica de a uno: dos equipos a la vez no se pisan a medias ni se trancan
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('tec_publicar:' || uid::text));
  for it in select * from jsonb_array_elements(p_trabajos) loop
    v_ro  := it ->> 'ro';
    v_tec := it ->> 'tec_id';
    d := coalesce(it -> 'datos', '{}'::jsonb);
    v := case when jsonb_typeof(d -> 'vehiculo') = 'object' then d -> 'vehiculo' else '{}'::jsonb end;
    d := jsonb_build_object(
      'cliente',   left(coalesce(d ->> 'cliente', ''), 80),
      'tel',       left(coalesce(d ->> 'tel', ''), 30),
      'vehiculo',  jsonb_build_object('year', left(coalesce(v ->> 'year', ''), 6), 'make', left(coalesce(v ->> 'make', ''), 40),
                     'model', left(coalesce(v ->> 'model', ''), 60), 'color', left(coalesce(v ->> 'color', ''), 30),
                     'tag', left(coalesce(v ->> 'tag', ''), 15), 'vin', left(coalesce(v ->> 'vin', ''), 20),
                     'odoIn', left(coalesce(v ->> 'odoIn', ''), 12)),
      'queja',     left(coalesce(d ->> 'queja', ''), 1500),
      'servicios', public.tec_lista_txt(d -> 'servicios'),
      'recomendados', public.tec_lista_txt(d -> 'recomendados'),
      'notas',     left(coalesce(d ->> 'notas', ''), 1500),
      'fecha',     left(coalesce(d ->> 'fecha', ''), 40),
      'taller',    left(coalesce(d ->> 'taller', ''), 60),
      'tallerTel', left(coalesce(d ->> 'tallerTel', ''), 30),
      -- lo que le toca al técnico en ESTA orden (su parte). Nunca el precio de la orden.
      'pago',      case when jsonb_typeof(d -> 'pago') = 'number'
                        then round(least(greatest((d ->> 'pago')::numeric, 0), 100000), 2) else null end);
    insert into public.tec_trabajos as t (owner, ro, tec_id, datos, estado, publicado)
    values (uid, v_ro, v_tec, d, 'asignado', now())
    on conflict (owner, ro) do update set
      datos       = excluded.datos,
      publicado   = case when t.tec_id <> excluded.tec_id or t.estado = 'quitado' or t.datos is distinct from excluded.datos
                         then now() else t.publicado end,
      estado      = case when t.tec_id <> excluded.tec_id or t.estado = 'quitado' then 'asignado' else t.estado end,
      -- (#6) cambio de técnico O reabrir una retirada = asignación nueva: sin el reporte viejo
      reporte     = case when t.tec_id <> excluded.tec_id or t.estado = 'quitado' then null else t.reporte end,
      reporte_at  = case when t.tec_id <> excluded.tec_id or t.estado = 'quitado' then null else t.reporte_at end,
      aplicado_at = case when t.tec_id <> excluded.tec_id or t.estado = 'quitado' then null else t.aplicado_at end,
      tec_id      = excluded.tec_id;
    n := n + 1;
  end loop;
  -- resumen por técnico: {"TEC-1":{"semana":120.5,"semana_n":2,"mes":300,"mes_n":5}} -> solo números
  if p_resumen is not null and jsonb_typeof(p_resumen) = 'object' then
    for k, rs in select * from jsonb_each(p_resumen) loop
      if jsonb_typeof(rs) <> 'object' then continue; end if;
      update public.tec_accesos set resumen = jsonb_build_object(
          'semana',   case when jsonb_typeof(rs -> 'semana') = 'number' then round((rs ->> 'semana')::numeric, 2) else 0 end,
          'semana_n', case when jsonb_typeof(rs -> 'semana_n') = 'number' then (rs ->> 'semana_n')::numeric::int else 0 end,
          'mes',      case when jsonb_typeof(rs -> 'mes') = 'number' then round((rs ->> 'mes')::numeric, 2) else 0 end,
          'mes_n',    case when jsonb_typeof(rs -> 'mes_n') = 'number' then (rs ->> 'mes_n')::numeric::int else 0 end,
          'al',       now())
       where owner = uid and tec_id = left(k, 20) and activo;
    end loop;
  end if;
  update public.tec_trabajos set estado = 'quitado'
   where owner = uid and estado <> 'quitado' and not (ro = any(ros));
  get diagnostics q = row_count;
  return json_build_object('ok', true, 'publicados', n, 'quitados', q);
end $$;
revoke all on function public.tec_lista_txt(jsonb) from public, anon;
revoke all on function public.tec_publicar(jsonb, jsonb) from public, anon;
grant execute on function public.tec_publicar(jsonb, jsonb) to authenticated;

-- solo las dos puertas quedan abiertas; el freno de intentos no
revoke all on function public.tec_rate_ok(text, int, interval) from public, anon, authenticated;
revoke all on function public.tec_listar(text) from public;
revoke all on function public.tec_reportar(text, text, jsonb, text) from public;
grant execute on function public.tec_listar(text) to anon, authenticated;
grant execute on function public.tec_reportar(text, text, jsonb, text) to anon, authenticated;

-- ============ REALTIME (el taller se entera al instante del reporte) ============
do $$
begin
  alter publication supabase_realtime add table public.tec_trabajos;
exception when duplicate_object then null;
end $$;

-- ============ COMPROBACIÓN RÁPIDA ============
-- select public.tec_listar('00000000000000000000000000000000');   -- {"ok":false,"err":"no"}
