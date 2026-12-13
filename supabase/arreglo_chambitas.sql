-- ============================================================
--  Chambitas - ARREGLO despues de restaurar Supabase
--  Pegar TODO en Supabase > SQL Editor > Run (una sola vez).
--  Se puede correr varias veces sin romper nada.
--
--  Arregla:
--   1. Ubicacion (lat/lng) de los trabajadores, para el mapa.
--   2. Los oficios que faltaban.
--   3. El registro de quien entra con Google (registrar_ingreso).
--   4. El historial de busquedas (registrar_busqueda).
--   5. "Publicar mi perfil" desde la app (publicar_trabajador).
-- ============================================================

-- ---------- 1. Ubicacion aproximada (centro de la colonia) ----------
alter table trabajadores add column if not exists lat double precision;
alter table trabajadores add column if not exists lng double precision;

update trabajadores t set lat = c.lat, lng = c.lng
from (values
  ('reforma',             17.0810, -96.7150),
  ('san felipe del agua', 17.1000, -96.7100),
  ('volcanes',            17.0740, -96.7180),
  ('centro',              17.0610, -96.7253),
  ('san antonio',         17.0290, -96.7010),
  ('santa lucia',         17.0640, -96.6920),
  ('trinidad de viguera', 17.0950, -96.7400),
  ('santa rosa',          17.0780, -96.7330),
  ('santa cruz',          17.0270, -96.7350)
) as c(colonia, lat, lng)
where t.lat is null and lower(t.colonia) like c.colonia || '%';

-- Los que no coincidieron: centro de Oaxaca
update trabajadores set lat = 17.0654, lng = -96.7237 where lat is null;

-- ---------- 2. Oficios que faltaban ----------
insert into oficios (slug, nombre, icono) values
  ('impermeabilizacion', 'Impermeabilizacion', 'home-roof'),
  ('cerrajeria',         'Cerrajeria',         'key'),
  ('mudanzas',           'Mudanzas y fletes',  'truck'),
  ('cocina',             'Cocina y banquetes', 'pot'),
  ('costura',            'Costura',            'needle'),
  ('mecanica',           'Mecanica',           'car'),
  ('cuidados',           'Cuidado de personas','heart'),
  ('computo',            'Computo y redes',    'laptop')
on conflict (slug) do nothing;

-- ---------- 3. Registro de quien entra con Google ----------
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_name = 'usuarios' and column_name = 'password') then
    alter table usuarios alter column password drop not null;
  end if;
end $$;

create table if not exists ingresos (
    id         uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios (id) on delete cascade,
    creado_en  timestamp without time zone default current_timestamp
);
alter table ingresos enable row level security;

create or replace function registrar_ingreso(
    p_google_id text, p_nombre text, p_correo text, p_foto_url text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
    insert into usuarios (google_id, nombre, correo, foto_url)
    values (p_google_id, p_nombre, p_correo, p_foto_url)
    on conflict (correo) do update
        set google_id = excluded.google_id,
            nombre    = excluded.nombre,
            foto_url  = coalesce(excluded.foto_url, usuarios.foto_url)
    returning id into v_id;
    insert into ingresos (usuario_id) values (v_id);
    return v_id;
end;
$$;
grant execute on function registrar_ingreso(text, text, text, text) to anon;

-- ---------- 4. Historial de busquedas ----------
create table if not exists busquedas (
    id             uuid primary key default gen_random_uuid(),
    usuario_id     uuid references usuarios (id) on delete set null,
    texto          text not null,
    oficio         varchar(50),
    urgencia       varchar(20),
    presupuesto    varchar(20),
    num_resultados integer,
    creado_en      timestamp without time zone default current_timestamp
);
alter table busquedas enable row level security;

create or replace function registrar_busqueda(
    p_google_id text, p_texto text, p_oficio text,
    p_urgencia text, p_presupuesto text, p_num_resultados integer
) returns void
language sql security definer set search_path = public as $$
    insert into busquedas (usuario_id, texto, oficio, urgencia, presupuesto, num_resultados)
    values ((select id from usuarios where google_id = p_google_id),
            left(p_texto, 300), p_oficio, p_urgencia, p_presupuesto, p_num_resultados);
$$;
grant execute on function registrar_busqueda(text, text, text, text, text, integer) to anon;

-- ---------- 5. Publicar mi perfil (desde la app) ----------
-- La app manda los oficios con sus nombres (plomeria, electricidad...);
-- aqui se pasan a los de la base (plomero, electricista...).
create or replace function publicar_trabajador(
    p_correo      text,     -- correo de Google; vacio si entro sin cuenta
    p_nombre      text,
    p_telefono    text,
    p_colonia     text,
    p_municipio   text,
    p_descripcion text,
    p_radio_km    numeric,
    p_lat         double precision,
    p_lng         double precision,
    p_oficios     text[]
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
    v_tel     text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
    v_correo  text := nullif(trim(coalesce(p_correo, '')), '');
    v_usuario uuid;
    v_trab    uuid;
begin
    if length(v_tel) < 10 then raise exception 'Telefono invalido'; end if;
    if length(trim(coalesce(p_nombre, ''))) < 3 then raise exception 'Falta el nombre'; end if;
    -- Sin cuenta: se identifica por su WhatsApp
    if v_correo is null then v_correo := 'tel' || v_tel || '@chambitas.app'; end if;

    insert into usuarios (nombre, correo, telefono)
    values (left(p_nombre, 100), left(v_correo, 150), left(v_tel, 20))
    on conflict (correo) do update set telefono = excluded.telefono
    returning id into v_usuario;

    select id into v_trab from trabajadores where usuario_id = v_usuario;
    if v_trab is null then
        insert into trabajadores (usuario_id, nombre, descripcion, telefono, municipio, colonia,
                                  radio_km, lat, lng)
        values (v_usuario, left(p_nombre, 100), p_descripcion, left(v_tel, 20),
                left(coalesce(nullif(p_municipio, ''), 'Oaxaca de Juarez'), 100), left(p_colonia, 100),
                least(greatest(coalesce(p_radio_km, 15), 1), 150), p_lat, p_lng)
        returning id into v_trab;
    else
        update trabajadores set
            nombre = left(p_nombre, 100), descripcion = p_descripcion, telefono = left(v_tel, 20),
            municipio = left(coalesce(nullif(p_municipio, ''), municipio), 100),
            colonia = left(p_colonia, 100),
            radio_km = least(greatest(coalesce(p_radio_km, 15), 1), 150),
            lat = p_lat, lng = p_lng, activo = true
        where id = v_trab;
    end if;

    delete from trabajador_oficios where trabajador_id = v_trab;
    insert into trabajador_oficios (trabajador_id, oficio)
    select distinct v_trab, case o
        when 'plomeria'     then 'plomero'
        when 'electricidad' then 'electricista'
        when 'carpinteria'  then 'carpintero'
        when 'albanileria'  then 'albanil'
        when 'pintura'      then 'pintor'
        when 'jardineria'   then 'jardinero'
        when 'herreria'     then 'herrero'
        else o end
    from unnest(p_oficios) as o
    where exists (select 1 from oficios where slug = case o
        when 'plomeria' then 'plomero' when 'electricidad' then 'electricista'
        when 'carpinteria' then 'carpintero' when 'albanileria' then 'albanil'
        when 'pintura' then 'pintor' when 'jardineria' then 'jardinero'
        when 'herreria' then 'herrero' else o end);

    return v_trab;
end;
$$;
grant execute on function publicar_trabajador(text, text, text, text, text, text, numeric,
                                               double precision, double precision, text[]) to anon;

-- Para revisar (en el SQL Editor):
--   select nombre, colonia, lat, lng from trabajadores order by creado_en desc;
