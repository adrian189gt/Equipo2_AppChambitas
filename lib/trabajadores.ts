import { useEffect, useState } from 'react';
import { TRABAJADORES, RESENAS } from './mock';
import type { Trabajador, Resena, Coordenada } from './tipos';

/**
 * Lista de trabajadores de la app: los de la base de Supabase (reales)
 * + los de demo. Si no hay internet o falla la base, quedan los de demo.
 */
const URL_SUPABASE = process.env.EXPO_PUBLIC_SUPABASE_URL;
const LLAVE_SUPABASE = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const ENCABEZADOS = {
  apikey: LLAVE_SUPABASE ?? '',
  Authorization: `Bearer ${LLAVE_SUPABASE ?? ''}`,
  'Content-Type': 'application/json',
};

/** La base usa "plomero", la app usa "plomeria". */
const DE_BASE: Record<string, string> = {
  plomero: 'plomeria', electricista: 'electricidad', carpintero: 'carpinteria',
  albanil: 'albanileria', pintor: 'pintura', jardinero: 'jardineria', herrero: 'herreria',
};

/** Centro aproximado de colonias, por si la base todavia no trae lat/lng. */
const COLONIAS: [string, number, number][] = [
  ['reforma', 17.081, -96.715], ['san felipe', 17.1, -96.71], ['volcanes', 17.074, -96.718],
  ['centro', 17.061, -96.7253], ['san antonio', 17.029, -96.701], ['santa lucia', 17.064, -96.692],
  ['trinidad', 17.095, -96.74], ['santa rosa', 17.078, -96.733], ['santa cruz', 17.027, -96.735],
];

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function ubicarColonia(colonia: string): Coordenada {
  const c = sinAcentos(colonia ?? '');
  const hallada = COLONIAS.find(([n]) => c.startsWith(n));
  return hallada ? { lat: hallada[1], lng: hallada[2] } : { lat: 17.0654, lng: -96.7237 };
}

/** Telefono listo para wa.me: 10 digitos -> le pone el 52 de Mexico. */
function telefonoWhatsapp(t: string): string {
  const d = (t ?? '').replace(/\D/g, '');
  return d.length === 10 ? `52${d}` : d;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function deBase(f: any): Trabajador {
  const pos = f.lat != null && f.lng != null ? { lat: Number(f.lat), lng: Number(f.lng) } : ubicarColonia(f.colonia);
  return {
    id: f.id,
    nombre: f.nombre,
    oficios: (f.trabajador_oficios ?? []).map((o: { oficio: string }) => DE_BASE[o.oficio] ?? o.oficio),
    descripcion: f.descripcion ?? '',
    municipio: f.municipio ?? '',
    colonia: f.colonia ?? '',
    lat: pos.lat,
    lng: pos.lng,
    radioKm: Number(f.radio_km ?? 15),
    telefono: telefonoWhatsapp(f.telefono),
    fotoUrl: f.foto_url ?? null,
    calificacion: Number(f.calificacion ?? 0),
    numResenas: f.num_resenas ?? 0,
    trabajosHechos: f.trabajos_hechos ?? 0,
    minRespuesta: f.min_respuesta ?? 30,
    precioDesde: f.precio_desde ?? null,
    verificado: Boolean(f.verificado),
    plan: 'gratis',
    disponibleHoy: f.disponible_hoy !== false,
  };
}

let lista: Trabajador[] = TRABAJADORES;
let cargando: Promise<void> | null = null;
const avisar = new Set<(l: Trabajador[]) => void>();

/** La lista que hay ahorita (sin esperar). */
export const todosLosTrabajadores = () => lista;

/** Baja los trabajadores de la base. forzar = volver a bajarlos (despues de publicar). */
export function cargarTrabajadores(forzar = false): Promise<void> {
  if (!URL_SUPABASE || !LLAVE_SUPABASE) return Promise.resolve();
  if (cargando && !forzar) return cargando;
  cargando = (async () => {
    try {
      const r = await fetch(`${URL_SUPABASE}/rest/v1/trabajadores?select=*,trabajador_oficios(oficio)&activo=eq.true`, {
        headers: ENCABEZADOS,
      });
      if (!r.ok) return;
      const filas = await r.json();
      if (!Array.isArray(filas)) return;
      const nueva = [...filas.map(deBase), ...TRABAJADORES];
      // Solo avisa si algo cambio, para no repetir busquedas de balde.
      if (JSON.stringify(nueva) === JSON.stringify(lista)) return;
      lista = nueva;
      avisar.forEach((f) => f(lista));
    } catch {
      // sin internet: se quedan los de demo
    }
  })();
  return cargando;
}

/** Hook: la lista de trabajadores, y se actualiza cuando llegan los de la base. */
export function useTrabajadores(): Trabajador[] {
  const [l, setL] = useState(lista);
  useEffect(() => {
    avisar.add(setL);
    cargarTrabajadores();
    // Casi en tiempo real: cada 20 s revisa si alguien nuevo se dio de alta o cambio su perfil.
    const reloj = setInterval(() => cargarTrabajadores(true), 20000);
    return () => { avisar.delete(setL); clearInterval(reloj); };
  }, []);
  return l;
}

/** true si el trabajador viene de la base (los de demo tienen ids como "t1"). */
export const esDeLaBase = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** Reseñas de un trabajador: las de demo o las de la base. */
export async function resenasDe(id: string): Promise<Resena[]> {
  if (!esDeLaBase(id)) return RESENAS.filter((r) => r.trabajadorId === id);
  if (!URL_SUPABASE) return [];
  try {
    const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/resenas_de`, {
      method: 'POST', headers: ENCABEZADOS, body: JSON.stringify({ p_trabajador: id }),
    });
    let filas = await r.json();
    if (!r.ok) {
      // Si la base aun no tiene resenas_de, se leen sin el nombre del autor
      const r2 = await fetch(`${URL_SUPABASE}/rest/v1/resenas?trabajador_id=eq.${id}&order=creado_en.desc`, { headers: ENCABEZADOS });
      filas = await r2.json();
    }
    if (!Array.isArray(filas)) return [];
    return filas.map((f) => ({
      id: f.id, trabajadorId: id, autor: f.autor ?? 'Cliente de Chambitas',
      estrellas: f.estrellas, comentario: f.comentario ?? '',
      fecha: String(f.creado_en ?? '').slice(0, 10), oficio: DE_BASE[f.oficio] ?? f.oficio ?? '',
    }));
  } catch {
    return [];
  }
}

/** Guarda la reseña (o actualiza la que ya habia dejado esa persona). */
export async function dejarResena(p: {
  trabajadorId: string; correo: string; nombre: string; estrellas: number; comentario: string; oficio: string | null;
}) {
  if (!URL_SUPABASE || !LLAVE_SUPABASE) throw new Error('La app no tiene la base de datos configurada.');
  const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/dejar_resena`, {
    method: 'POST',
    headers: ENCABEZADOS,
    body: JSON.stringify({
      p_trabajador: p.trabajadorId, p_correo: p.correo, p_nombre: p.nombre,
      p_estrellas: p.estrellas, p_comentario: p.comentario, p_oficio: p.oficio,
    }),
  });
  if (!r.ok) {
    const datos = await r.json().catch(() => null);
    if (datos?.code === 'PGRST202') throw new Error('La base todavía no tiene las reseñas. Avísale a Adrián que corra resenas.sql.');
    throw new Error(datos?.message ?? `Error ${r.status}`);
  }
  await cargarTrabajadores(true); // para que se vea la nueva calificacion
}

export type NuevoPerfil = {
  correo: string; nombre: string; telefono: string; colonia: string; municipio: string;
  descripcion: string; radioKm: number; oficios: string[]; ubicacion: Coordenada;
  /** Desde cuanto cobra; null = a convenir. */
  precioDesde: number | null;
};

async function rpc<T>(funcion: string, datos: object): Promise<T> {
  if (!URL_SUPABASE || !LLAVE_SUPABASE) throw new Error('La app no tiene la base de datos configurada.');
  const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/${funcion}`, {
    method: 'POST', headers: ENCABEZADOS, body: JSON.stringify(datos),
  });
  const res = await r.json().catch(() => null);
  if (!r.ok) {
    if (res?.code === 'PGRST202') throw new Error('La base todavía no está actualizada. Avísale a Adrián que corra el último archivo .sql (precio.sql).');
    throw new Error(res?.message ?? `Error ${r.status}`);
  }
  return res as T;
}

/** Guarda (o edita) el perfil del trabajador. Una cuenta de Google = un solo perfil. Regresa su id. */
export async function publicarTrabajador(p: NuevoPerfil): Promise<string> {
  const id = await rpc<string>('publicar_trabajador', {
    p_correo: p.correo, p_nombre: p.nombre.trim(), p_telefono: p.telefono,
    p_colonia: p.colonia.trim(), p_municipio: p.municipio.trim(), p_descripcion: p.descripcion.trim(),
    p_radio_km: p.radioKm, p_lat: p.ubicacion.lat, p_lng: p.ubicacion.lng, p_oficios: p.oficios,
  });
  // Si la base aun no tiene guardar_precio, el perfil igual queda publicado.
  await rpc('guardar_precio', { p_correo: p.correo, p_precio: p.precioDesde }).catch(() => {});
  await cargarTrabajadores(true);
  return id;
}

export type MiPerfil = {
  id: string; nombre: string; telefono: string; colonia: string; municipio: string;
  descripcion: string; radioKm: number; lat: number; lng: number;
  calificacion: number; numResenas: number; oficios: string[]; contactos: number;
};

/** El perfil de trabajador de esta cuenta, o null si todavia no publica. */
export async function miPerfilTrabajador(correo: string): Promise<MiPerfil | null> {
  if (!correo) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const f = await rpc<any>('mi_perfil_trabajador', { p_correo: correo });
  if (!f) return null;
  return {
    id: f.id, nombre: f.nombre, telefono: String(f.telefono ?? '').replace(/\D/g, '').replace(/^52(?=\d{10}$)/, ''),
    colonia: f.colonia ?? '', municipio: f.municipio ?? '', descripcion: f.descripcion ?? '',
    radioKm: Number(f.radio_km ?? 15), lat: Number(f.lat), lng: Number(f.lng),
    calificacion: Number(f.calificacion ?? 0), numResenas: f.num_resenas ?? 0,
    oficios: (f.oficios ?? []).map((o: string) => DE_BASE[o] ?? o), contactos: Number(f.contactos ?? 0),
  };
}

export type Cliente = { cliente: string; veces: number; ultima: string };
export const misClientes = (correo: string) =>
  rpc<Cliente[]>('mis_clientes', { p_correo: correo }).catch(() => [] as Cliente[]);

export type Historial = {
  contactos: { trabajador_id: string; nombre: string; ultima: string }[];
  resenas: { trabajador_id: string; nombre: string; estrellas: number; comentario: string | null; fecha: string }[];
};
export const miHistorial = (correo: string) =>
  rpc<Historial>('mi_historial', { p_correo: correo }).catch(() => ({ contactos: [], resenas: [] }) as Historial);

/** Abre el WhatsApp del trabajador y deja registrado el contacto (para los dos perfiles). */
export async function contactarPorWhatsApp(t: { id: string; nombre: string; telefono: string }, correo: string, texto?: string) {
  if (esDeLaBase(t.id)) rpc('registrar_contacto', { p_trabajador: t.id, p_correo: correo || '' }).catch(() => {});
  const saludo = texto ?? `Hola ${t.nombre.split(' ')[0]}, te encontré en Chambitas. Necesito ayuda con `;
  return `https://wa.me/${t.telefono}?text=${encodeURIComponent(saludo)}`;
}
