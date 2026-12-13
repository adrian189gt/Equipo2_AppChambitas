-- ============================================================
--  Chambitas - SISTEMA DE RESEÑAS
--  Va DESPUES de arreglo_chambitas.sql.
--  Pegar TODO en Supabase > SQL Editor > Run.
--  Se puede correr varias veces sin romper nada.
--
--  1. dejar_resena: la app guarda una reseña (1 por persona y trabajador;
--     si vuelve a reseñar, se actualiza la suya) y recalcula
--     la calificacion y el numero de reseñas del trabajador.
--  2. resenas_de: la app lee las reseñas con el nombre del autor
--     (solo nombre e inicial, nunca el correo).
-- ============================================================

create or replace function dejar_resena(
    p_trabajador uuid,
    p_correo     text,      -- correo de Google de quien reseña
    p_nombre     text,
    p_estrellas  integer,
    p_comentario text,
    p_oficio     text       -- como lo nombra la app (plomeria, cocina...)
) returns void
language plpgsql security definer set search_path = public as $$
declare
    v_autor  uuid;
    v_oficio text;
    v_existe uuid;
begin
    if coalesce(trim(p_correo), '') = '' then
        raise exception 'Para dejar una reseña tienes que entrar con Google';
    end if;
    if p_estrellas is null or p_estrellas not between 1 and 5 then
        raise exception 'Las estrellas van de 1 a 5';
    end if;
    if not exists (select 1 from trabajadores where id = p_trabajador) then
        raise exception 'Ese trabajador no existe';
    end if;

    -- Quien reseña (si no existia, se crea)
    insert into usuarios (nombre, correo)
    values (left(coalesce(nullif(trim(p_nombre), ''), 'Cliente'), 100), left(trim(p_correo), 150))
    on conflict (correo) do update set nombre = usuarios.nombre
    returning id into v_autor;

    -- No se vale reseñarse a uno mismo
    if exists (select 1 from trabajadores where id = p_trabajador and usuario_id = v_autor) then
        raise exception 'No puedes reseñar tu propio perfil';
    end if;

    -- Oficio: el de la app pasado al de la base; si no viene, el primero del trabajador
    v_oficio := case p_oficio
        when 'plomeria' then 'plomero' when 'electricidad' then 'electricista'
        when 'carpinteria' then 'carpintero' when 'albanileria' then 'albanil'
        when 'pintura' then 'pintor' when 'jardineria' then 'jardinero'
        when 'herreria' then 'herrero' else p_oficio end;
    if v_oficio is null or not exists (select 1 from oficios where slug = v_oficio) then
        select oficio into v_oficio from trabajador_oficios where trabajador_id = p_trabajador limit 1;
    end if;

    select id into v_existe from resenas where trabajador_id = p_trabajador and autor_id = v_autor;
    if v_existe is null then
        insert into resenas (trabajador_id, autor_id, estrellas, comentario, oficio)
        values (p_trabajador, v_autor, p_estrellas, left(trim(p_comentario), 500), v_oficio);
    else
        update resenas set estrellas = p_estrellas, comentario = left(trim(p_comentario), 500),
                           oficio = v_oficio, creado_en = current_timestamp
        where id = v_existe;
    end if;

    -- Calificacion y numero de reseñas al dia
    update trabajadores t set
        calificacion = coalesce((select round(avg(estrellas)::numeric, 1) from resenas where trabajador_id = t.id), 0),
        num_resenas  = (select count(*) from resenas where trabajador_id = t.id)
    where t.id = p_trabajador;
end;
$$;
grant execute on function dejar_resena(uuid, text, text, integer, text, text) to anon;

create or replace function resenas_de(p_trabajador uuid)
returns table (id uuid, estrellas integer, comentario text, oficio text, creado_en timestamp, autor text)
language sql security definer set search_path = public as $$
    select r.id, r.estrellas::integer, r.comentario, r.oficio::text, r.creado_en::timestamp,
           -- "Maria Lopez Ruiz" -> "Maria L."
           coalesce(split_part(u.nombre, ' ', 1) ||
                    case when split_part(u.nombre, ' ', 2) <> '' then ' ' || left(split_part(u.nombre, ' ', 2), 1) || '.' else '' end,
                    'Cliente')
    from resenas r left join usuarios u on u.id = r.autor_id
    where r.trabajador_id = p_trabajador
    order by r.creado_en desc;
$$;
grant execute on function resenas_de(uuid) to anon;

-- Para revisar (en el SQL Editor):
--   select t.nombre, t.calificacion, t.num_resenas from trabajadores t order by num_resenas desc;
