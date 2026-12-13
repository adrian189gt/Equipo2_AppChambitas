-- ============================================================
--  Chambitas - PERFILES (trabajador y cliente)
--  Va DESPUES de arreglo_chambitas.sql y resenas.sql.
--  Pegar TODO en Supabase > SQL Editor > Run.
--  Se puede correr varias veces sin romper nada.
--
--  1. publicar_trabajador: ahora pide cuenta de Google y no deja
--     registrar un WhatsApp que ya usa otro perfil (persona unica).
--     Un correo = un solo perfil: si ya existe, se EDITA.
--  2. mi_perfil_trabajador: el trabajador ve su perfil para editarlo.
--  3. registrar_contacto: cada vez que alguien abre WhatsApp de un trabajador.
--  4. mis_clientes: el trabajador ve quien lo contacto.
--  5. mi_historial: el cliente ve a quien contacto y a quien reseño.
-- ============================================================

-- La tabla de contactos (por si la base restaurada no la trae)
create table if not exists contactos (
    id            uuid primary key default gen_random_uuid(),
    trabajador_id uuid not null references trabajadores (id) on delete cascade,
    cliente_id    uuid references usuarios (id) on delete set null,
    creado_en     timestamp default current_timestamp
);
alter table contactos enable row level security;

-- ---------- 1. Publicar / editar el perfil del trabajador ----------
create or replace function publicar_trabajador(
    p_correo      text,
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
    v_correo  text := lower(nullif(trim(coalesce(p_correo, '')), ''));
    v_usuario uuid;
    v_trab    uuid;
    v_slugs   text[];
begin
    if v_correo is null then raise exception 'Para publicar tu perfil tienes que entrar con Google'; end if;
    if length(v_tel) = 12 and v_tel like '52%' then v_tel := substr(v_tel, 3); end if;
    if length(v_tel) <> 10 then raise exception 'El WhatsApp debe tener 10 numeros'; end if;
    if length(trim(coalesce(p_nombre, ''))) < 3 then raise exception 'Falta el nombre'; end if;
    if p_lat is null or p_lng is null then raise exception 'Falta tu ubicacion'; end if;

    -- Oficios de la app -> oficios de la base (todos los que eligio)
    select array_agg(distinct s) into v_slugs
    from (select case o
            when 'plomeria' then 'plomero' when 'electricidad' then 'electricista'
            when 'carpinteria' then 'carpintero' when 'albanileria' then 'albanil'
            when 'pintura' then 'pintor' when 'jardineria' then 'jardinero'
            when 'herreria' then 'herrero' else o end as s
          from unnest(p_oficios) as o) x
    where exists (select 1 from oficios where slug = x.s);
    if v_slugs is null then raise exception 'Elige al menos un oficio'; end if;

    insert into usuarios (nombre, correo, telefono)
    values (left(p_nombre, 100), left(v_correo, 150), v_tel)
    on conflict (correo) do update set telefono = excluded.telefono
    returning id into v_usuario;

    -- Persona unica: ese WhatsApp no puede estar en el perfil de otra cuenta
    if exists (select 1 from trabajadores
               where regexp_replace(telefono, '\D', '', 'g') in (v_tel, '52' || v_tel)
                 and usuario_id <> v_usuario) then
        raise exception 'Ese WhatsApp ya esta registrado en otro perfil';
    end if;

    select id into v_trab from trabajadores where usuario_id = v_usuario;
    if v_trab is null then
        insert into trabajadores (usuario_id, nombre, descripcion, telefono, municipio, colonia, radio_km, lat, lng)
        values (v_usuario, left(p_nombre, 100), p_descripcion, v_tel,
                left(coalesce(nullif(trim(p_municipio), ''), 'Oaxaca de Juarez'), 100), left(trim(p_colonia), 100),
                least(greatest(coalesce(p_radio_km, 15), 1), 150), p_lat, p_lng)
        returning id into v_trab;
    else
        update trabajadores set
            nombre = left(p_nombre, 100), descripcion = p_descripcion, telefono = v_tel,
            municipio = left(coalesce(nullif(trim(p_municipio), ''), municipio), 100),
            colonia = left(trim(p_colonia), 100),
            radio_km = least(greatest(coalesce(p_radio_km, 15), 1), 150),
            lat = p_lat, lng = p_lng, activo = true
        where id = v_trab;
    end if;

    delete from trabajador_oficios where trabajador_id = v_trab;
    insert into trabajador_oficios (trabajador_id, oficio) select v_trab, unnest(v_slugs);

    return v_trab;
end;
$$;
grant execute on function publicar_trabajador(text, text, text, text, text, text, numeric,
                                               double precision, double precision, text[]) to anon;

-- ---------- 2. Mi perfil de trabajador (para editarlo) ----------
create or replace function mi_perfil_trabajador(p_correo text)
returns json
language sql security definer set search_path = public as $$
    select json_build_object(
        'id', t.id, 'nombre', t.nombre, 'telefono', t.telefono, 'colonia', t.colonia,
        'municipio', t.municipio, 'descripcion', t.descripcion, 'radio_km', t.radio_km,
        'lat', t.lat, 'lng', t.lng, 'calificacion', t.calificacion, 'num_resenas', t.num_resenas,
        'oficios', coalesce((select json_agg(oficio) from trabajador_oficios where trabajador_id = t.id), '[]'::json),
        'contactos', (select count(*) from contactos where trabajador_id = t.id)
    )
    from trabajadores t join usuarios u on u.id = t.usuario_id
    where lower(u.correo) = lower(trim(p_correo))
    limit 1;
$$;
grant execute on function mi_perfil_trabajador(text) to anon;

-- ---------- 3. Alguien abrio el WhatsApp de un trabajador ----------
create or replace function registrar_contacto(p_trabajador uuid, p_correo text)
returns void
language sql security definer set search_path = public as $$
    insert into contactos (trabajador_id, cliente_id)
    select p_trabajador, (select id from usuarios where lower(correo) = lower(trim(p_correo)) limit 1)
    where exists (select 1 from trabajadores where id = p_trabajador);
$$;
grant execute on function registrar_contacto(uuid, text) to anon;

-- Nombre corto para mostrar: "Maria Lopez Ruiz" -> "Maria L."
create or replace function nombre_corto(p text) returns text
language sql immutable as $$
    select coalesce(nullif(split_part(p, ' ', 1), '') ||
           case when split_part(p, ' ', 2) <> '' then ' ' || left(split_part(p, ' ', 2), 1) || '.' else '' end,
           'Cliente sin cuenta');
$$;

-- ---------- 4. El trabajador ve quien lo contacto ----------
create or replace function mis_clientes(p_correo text)
returns table (cliente text, veces bigint, ultima timestamp)
language sql security definer set search_path = public as $$
    select nombre_corto(cu.nombre), count(*), max(c.creado_en)::timestamp
    from contactos c
    join trabajadores t on t.id = c.trabajador_id
    join usuarios yo on yo.id = t.usuario_id
    left join usuarios cu on cu.id = c.cliente_id
    where lower(yo.correo) = lower(trim(p_correo))
    group by c.cliente_id, cu.nombre
    order by max(c.creado_en) desc;
$$;
grant execute on function mis_clientes(text) to anon;

-- ---------- 5. El cliente ve a quien contacto y a quien reseño ----------
create or replace function mi_historial(p_correo text)
returns json
language sql security definer set search_path = public as $$
    with yo as (select id from usuarios where lower(correo) = lower(trim(p_correo)) limit 1)
    select json_build_object(
        'contactos', coalesce((
            select json_agg(x order by x.ultima desc) from (
                select t.id as trabajador_id, t.nombre, max(c.creado_en) as ultima
                from contactos c join trabajadores t on t.id = c.trabajador_id
                where c.cliente_id = (select id from yo)
                group by t.id, t.nombre) x), '[]'::json),
        'resenas', coalesce((
            select json_agg(json_build_object(
                'trabajador_id', t.id, 'nombre', t.nombre, 'estrellas', r.estrellas,
                'comentario', r.comentario, 'fecha', r.creado_en) order by r.creado_en desc)
            from resenas r join trabajadores t on t.id = r.trabajador_id
            where r.autor_id = (select id from yo)), '[]'::json)
    );
$$;
grant execute on function mi_historial(text) to anon;
