-- ============================================================
--  Chambitas - PRECIO "desde $" del trabajador
--  Va DESPUES de perfiles.sql.
--  Pegar TODO en Supabase > SQL Editor > Run.
--
--  El trabajador pone desde cuanto cobra al publicar o editar su perfil.
--  Vacio (null) = "precio a convenir".
-- ============================================================

create or replace function guardar_precio(p_correo text, p_precio integer)
returns void
language plpgsql security definer set search_path = public as $$
begin
    if p_precio is not null and (p_precio < 0 or p_precio > 100000) then
        raise exception 'El precio debe estar entre 0 y 100,000';
    end if;
    update trabajadores t set precio_desde = p_precio
    from usuarios u
    where u.id = t.usuario_id and lower(u.correo) = lower(trim(p_correo));
end;
$$;
grant execute on function guardar_precio(text, integer) to anon;
