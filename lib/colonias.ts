import * as Location from 'expo-location';
import type { Coordenada } from './tipos';

/**
 * Colonias y municipios de Oaxaca con su centro APROXIMADO.
 * Sirve para autollenar la ubicacion del trabajador sin errores
 * y sin pedir su domicilio exacto.
 */
export type Lugar = { colonia: string; municipio: string; lat: number; lng: number };

const OAX = 'Oaxaca de Juárez';
export const LUGARES: Lugar[] = [
  { colonia: 'Centro', municipio: OAX, lat: 17.061, lng: -96.7253 },
  { colonia: 'Reforma', municipio: OAX, lat: 17.081, lng: -96.715 },
  { colonia: 'San Felipe del Agua', municipio: OAX, lat: 17.1, lng: -96.71 },
  { colonia: 'Volcanes', municipio: OAX, lat: 17.074, lng: -96.718 },
  { colonia: 'Jalatlaco', municipio: OAX, lat: 17.065, lng: -96.717 },
  { colonia: 'Xochimilco', municipio: OAX, lat: 17.071, lng: -96.726 },
  { colonia: 'Trinidad de las Huertas', municipio: OAX, lat: 17.053, lng: -96.73 },
  { colonia: 'Ex Marquesado', municipio: OAX, lat: 17.056, lng: -96.735 },
  { colonia: 'Libertad', municipio: OAX, lat: 17.069, lng: -96.733 },
  { colonia: 'Presidente Juárez', municipio: OAX, lat: 17.082, lng: -96.72 },
  { colonia: 'Santa Rosa Panzacola', municipio: OAX, lat: 17.078, lng: -96.733 },
  { colonia: 'San Martín Mexicapan', municipio: OAX, lat: 17.064, lng: -96.747 },
  { colonia: 'Candiani', municipio: OAX, lat: 17.033, lng: -96.721 },
  { colonia: 'Estrella', municipio: OAX, lat: 17.075, lng: -96.708 },
  { colonia: 'Las Flores', municipio: OAX, lat: 17.077, lng: -96.708 },
  { colonia: 'América', municipio: OAX, lat: 17.08, lng: -96.712 },
  { colonia: 'Cinco Señores', municipio: OAX, lat: 17.075, lng: -96.702 },
  { colonia: 'Pueblo Nuevo', municipio: OAX, lat: 17.088, lng: -96.755 },
  { colonia: 'Montoya', municipio: OAX, lat: 17.07, lng: -96.752 },
  { colonia: 'San Juan Chapultepec', municipio: OAX, lat: 17.051, lng: -96.745 },
  { colonia: 'Trinidad de Viguera', municipio: OAX, lat: 17.095, lng: -96.74 },
  { colonia: 'Centro', municipio: 'Santa Lucía del Camino', lat: 17.064, lng: -96.692 },
  { colonia: 'Centro', municipio: 'Santa Cruz Xoxocotlán', lat: 17.027, lng: -96.735 },
  { colonia: 'Centro', municipio: 'San Antonio de la Cal', lat: 17.029, lng: -96.701 },
  { colonia: 'Centro', municipio: 'Santa María Atzompa', lat: 17.079, lng: -96.786 },
  { colonia: 'Centro', municipio: 'San Jacinto Amilpas', lat: 17.089, lng: -96.757 },
  { colonia: 'Centro', municipio: 'San Agustín Yatareni', lat: 17.079, lng: -96.667 },
  { colonia: 'Centro', municipio: 'San Sebastián Tutla', lat: 17.051, lng: -96.681 },
  { colonia: 'Centro', municipio: 'Santa Cruz Amilpas', lat: 17.067, lng: -96.68 },
  { colonia: 'Centro', municipio: 'Tlalixtac de Cabrera', lat: 17.067, lng: -96.655 },
  { colonia: 'Centro', municipio: 'San Andrés Huayápam', lat: 17.095, lng: -96.67 },
  { colonia: 'Centro', municipio: 'Santa María del Tule', lat: 17.047, lng: -96.636 },
  { colonia: 'Centro', municipio: 'San Agustín de las Juntas', lat: 17.005, lng: -96.71 },
  { colonia: 'Centro', municipio: 'Ánimas Trujano', lat: 17.005, lng: -96.729 },
  { colonia: 'Centro', municipio: 'Cuilápam de Guerrero', lat: 16.993, lng: -96.779 },
  { colonia: 'Centro', municipio: 'Villa de Zaachila', lat: 16.95, lng: -96.75 },
  { colonia: 'Centro', municipio: 'San Pablo Etla', lat: 17.155, lng: -96.77 },
  { colonia: 'Centro', municipio: 'Villa de Etla', lat: 17.205, lng: -96.798 },
  { colonia: 'Centro', municipio: 'Tlacolula de Matamoros', lat: 16.955, lng: -96.475 },
  { colonia: 'Centro', municipio: 'Ocotlán de Morelos', lat: 16.791, lng: -96.675 },
];

export const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export const textoLugar = (l: { colonia: string; municipio: string }) => `${l.colonia}, ${l.municipio}`;

/** Sugerencias mientras escribe: busca en colonia y municipio. */
export function sugerirLugares(texto: string, max = 6): Lugar[] {
  const t = sinAcentos(texto);
  if (t.length < 2) return [];
  return LUGARES.filter((l) => sinAcentos(`${l.colonia} ${l.municipio}`).includes(t)).slice(0, max);
}

/**
 * Llena la colonia con el GPS del celular.
 * Regresa la colonia, el municipio y las coordenadas (redondeadas a ~100 m
 * para no guardar el domicilio exacto).
 */
export async function lugarActual(): Promise<Lugar> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error('Necesitamos permiso de ubicación para llenarlo solo.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const lat = Math.round(pos.coords.latitude * 1000) / 1000;
  const lng = Math.round(pos.coords.longitude * 1000) / 1000;
  let colonia = '';
  let municipio = '';
  try {
    const [d] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    colonia = d?.district || d?.subregion || d?.name || '';
    municipio = d?.city || d?.subregion || d?.region || '';
  } catch {
    // sin internet: buscamos la colonia de la lista mas cercana
  }
  if (!colonia) {
    const cerca = [...LUGARES].sort((a, b) => dist2(a, { lat, lng }) - dist2(b, { lat, lng }))[0];
    colonia = cerca.colonia;
    municipio = municipio || cerca.municipio;
  }
  return { colonia, municipio: municipio || OAX, lat, lng };
}

const dist2 = (a: Coordenada, b: Coordenada) => (a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2;

/** Si escribio la colonia a mano, buscamos sus coordenadas. */
export async function ubicarTexto(colonia: string, municipio: string): Promise<Coordenada | null> {
  const exacta = LUGARES.find((l) => sinAcentos(l.colonia) === sinAcentos(colonia) && (!municipio || sinAcentos(l.municipio) === sinAcentos(municipio)));
  if (exacta) return { lat: exacta.lat, lng: exacta.lng };
  try {
    const [r] = await Location.geocodeAsync(`${colonia}, ${municipio || OAX}, Oaxaca, México`);
    if (r) return { lat: Math.round(r.latitude * 1000) / 1000, lng: Math.round(r.longitude * 1000) / 1000 };
  } catch {
    // sin servicio de mapas
  }
  return null;
}

/**
 * Colonias de un codigo postal (datos de SEPOMEX via zippopotam.us, gratis y sin llave).
 * Regresa solo los nombres; las coordenadas se sacan al elegir una (ubicarColoniaCP).
 */
export async function coloniasDeCP(cp: string): Promise<string[]> {
  if (!/^\d{5}$/.test(cp)) return [];
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 10000);
  try {
    const r = await fetch(`https://api.zippopotam.us/mx/${cp}`, { signal: control.signal });
    if (!r.ok) return [];
    const datos = await r.json();
    const nombres: string[] = (datos.places ?? []).map((p: { 'place name': string }) => p['place name']);
    return [...new Set(nombres)].sort((a, b) => a.localeCompare(b, 'es'));
  } catch {
    return [];
  } finally {
    clearTimeout(reloj);
  }
}

/** Coordenadas y municipio de la colonia elegida por codigo postal. */
export async function ubicarColoniaCP(colonia: string, cp: string): Promise<Lugar> {
  let pos: Coordenada | null = null;
  try {
    const [r] = await Location.geocodeAsync(`${colonia}, ${cp}, Oaxaca, México`);
    if (r) pos = { lat: Math.round(r.latitude * 1000) / 1000, lng: Math.round(r.longitude * 1000) / 1000 };
  } catch {
    // sin servicio de mapas
  }
  const conocida = LUGARES.find((l) => sinAcentos(colonia).includes(sinAcentos(l.colonia)) && l.colonia !== 'Centro');
  if (!pos && conocida) pos = { lat: conocida.lat, lng: conocida.lng };
  let municipio = conocida?.municipio ?? '';
  if (pos && !municipio) {
    try {
      const [d] = await Location.reverseGeocodeAsync({ latitude: pos.lat, longitude: pos.lng });
      municipio = d?.city || d?.subregion || '';
    } catch {
      // sin servicio de mapas
    }
  }
  const p = pos ?? { lat: 17.0654, lng: -96.7237 };
  return { colonia, municipio: municipio || OAX, lat: p.lat, lng: p.lng };
}
