import type { PerfilGoogle } from './google/tipos';
import type { ResultadoBusqueda } from './tipos';

const URL_SUPABASE = process.env.EXPO_PUBLIC_SUPABASE_URL;
const LLAVE_SUPABASE = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Llama a una funcion de la base de datos (supabase/*.sql).
 * Si no hay base configurada o falla, la app sigue funcionando igual.
 */
async function llamar(funcion: string, datos: object) {
  if (!URL_SUPABASE || !LLAVE_SUPABASE) return;
  try {
    await fetch(`${URL_SUPABASE}/rest/v1/rpc/${funcion}`, {
      method: 'POST',
      headers: {
        apikey: LLAVE_SUPABASE,
        Authorization: `Bearer ${LLAVE_SUPABASE}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(datos),
    });
  } catch {
    console.warn(`No se pudo guardar en la base de datos (${funcion})`);
  }
}

/** Guarda quien entro con Google (registro_login.sql). */
export const registrarIngreso = (p: PerfilGoogle) =>
  llamar('registrar_ingreso', { p_google_id: p.id, p_nombre: p.nombre, p_correo: p.correo, p_foto_url: p.fotoUrl });

/** Guarda que se busco y que entendio la app (historial_busquedas.sql). */
export const registrarBusqueda = (googleId: string | null, texto: string, r: ResultadoBusqueda) =>
  llamar('registrar_busqueda', {
    p_google_id: googleId,
    p_texto: texto,
    p_oficio: r.interpretacion.oficio,
    p_urgencia: r.interpretacion.urgencia,
    p_presupuesto: r.interpretacion.presupuesto,
    p_num_resultados: r.sugerencias.length,
  });
