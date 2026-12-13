import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { todosLosTrabajadores, cargarTrabajadores } from './trabajadores';
import { buscarCandidatos } from './ranking';
import type { Coordenada } from './tipos';

/**
 * Asistente con IA de Chambitas (chat).
 *
 *   App  ->  servidor de IA en Python (FastAPI + uvicorn, puerto 8000)  ->  Ollama (Qwen)
 *
 * Donde busca la app al servidor:
 *   1. La direccion que se guardo en el engrane de la pantalla del chat (para cambiarla a mano).
 *   2. La direccion fija del tunel de ngrok, que va metida en el APK (EXPO_PUBLIC_IA_URL).
 *   3. Si no hay ninguna: emulador = 10.0.2.2 (la PC donde corre), navegador = localhost.
 * El codigo del servidor esta en la carpeta servidor_ia/.
 */
export const SERVIDOR_PREDETERMINADO =
  process.env.EXPO_PUBLIC_IA_URL ?? (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000');
const CLAVE = 'chambitas.servidorIA';
// ngrok gratis pone una pagina de aviso antes de contestar; este encabezado se la salta.
const SIN_AVISO = { 'ngrok-skip-browser-warning': '1' };

/** La direccion del servidor que esta usando la app. */
export async function leerServidor(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(CLAVE)) || SERVIDOR_PREDETERMINADO;
  } catch {
    return SERVIDOR_PREDETERMINADO;
  }
}

/** Deja la direccion limpia: con https:// y sin "/" al final. Vacia = volver a la predeterminada. */
export function limpiarDireccion(texto: string): string {
  let d = texto.trim().replace(/\/+$/, '');
  if (d && !/^https?:\/\//i.test(d)) d = `https://${d}`;
  return d;
}

export async function guardarServidor(texto: string) {
  const d = limpiarDireccion(texto);
  if (d) await AsyncStorage.setItem(CLAVE, d);
  else await AsyncStorage.removeItem(CLAVE);
}

/** Revisa que el servidor conteste. Regresa el modelo de IA que usa, o lanza un error. */
export async function probarServidor(direccion: string): Promise<string> {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 15000);
  try {
    const r = await fetch(`${limpiarDireccion(direccion) || SERVIDOR_PREDETERMINADO}/`, { headers: SIN_AVISO, signal: control.signal });
    const datos = await r.json();
    if (!datos.modelo) throw new Error('El servidor contesta, pero Ollama no está prendido.');
    return datos.modelo as string;
  } finally {
    clearTimeout(reloj);
  }
}

export type Respuesta = {
  mensaje: string; oficio?: string; trabajador_id?: string;
  mensaje_whatsapp?: string; pasos: string[];
};
export type Turno = { role: 'user' | 'assistant'; content: string };
export type Foto = { base64: string; tipo: string };

export async function preguntar(texto: string, historial: Turno[], origen: Coordenada, foto?: Foto): Promise<Respuesta> {
  // Trabajadores cercanos ya ordenados por nuestro ranking: la IA solo elige de aqui, no inventa.
  await cargarTrabajadores();
  const cercanos = buscarCandidatos(todosLosTrabajadores(), { oficio: null, origen, limite: 40 }).map((c) => ({
    ...c.trabajador, distanciaKm: c.distanciaKm, puntaje: c.puntaje,
  }));

  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 180000); // un modelo local puede tardar
  try {
    const r = await fetch(`${await leerServidor()}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...SIN_AVISO },
      body: JSON.stringify({ texto, historial, foto, cercanos }),
      signal: control.signal,
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(datos.detail ?? `El servidor respondió ${r.status}`);
    return { pasos: [], ...datos };
  } finally {
    clearTimeout(reloj);
  }
}
