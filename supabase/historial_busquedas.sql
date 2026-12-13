-- ============================================================
--  Chambitas - historial de busquedas
--  Va DESPUES de chambitas_supabase.sql y registro_login.sql.
--  Pegar TODO en Supabase > SQL Editor > Run.
--
--  Guarda que busca la gente y que entendio la app, para que el
--  agente de IA aprenda que se pide mas, en que zona y con que
--  urgencia, y recomiende mejor.
-- ============================================================

create table if not exists busquedas (
    id             uuid primary key default gen_random_uuid(),
    usuario_id     uuid references usuarios (id) on delete set null, -- null = sin cuenta
    texto          text not null,         -- lo que escribio la persona
    oficio         varchar(50),           -- el oficio que entendio la app
    urgencia       varchar(20),           -- hoy / esta_semana / sin_prisa
    presupuesto    varchar(20),           -- bajo / medio / alto / no_dijo
    num_resultados integer,               -- cuantos trabajadores encontro
    creado_en      timestamp without time zone default current_timestamp
);
-- Sin politicas: desde la app nadie puede leer el historial de otros.
alter table busquedas enable row level security;

-- Lo unico que la app puede hacer: guardar una busqueda.
create or replace function registrar_busqueda(
    p_google_id      text,     -- null si entro sin cuenta
    p_texto          text,
    p_oficio         text,
    p_urgencia       text,
    p_presupuesto    text,
    p_num_resultados integer
) returns void
language sql security definer set search_path = public as $$
    insert into busquedas (usuario_id, texto, oficio, urgencia, presupuesto, num_resultados)
    values (
        (select id from usuarios where google_id = p_google_id),
        left(p_texto, 300),
        p_oficio, p_urgencia, p_presupuesto, p_num_resultados
    );
$$;

grant execute on function registrar_busqueda(text, text, text, text, text, integer) to anon;

-- ------------------------------------------------------------
-- Consultas utiles (en el SQL Editor)
-- ------------------------------------------------------------
-- Lo mas buscado este mes (para recomendar y para el plan Pro):
--   select oficio, count(*) as veces,
--          count(*) filter (where urgencia = 'hoy') as urgentes,
--          count(*) filter (where num_resultados = 0) as sin_resultados
--   from busquedas
--   where creado_en > now() - interval '30 days'
--   group by oficio order by veces desc;
--
-- Historial de una persona:
--   select b.creado_en, b.texto, b.oficio
--   from busquedas b join usuarios u on u.id = b.usuario_id
--   where u.correo = 'alguien@gmail.com' order by b.creado_en desc;
