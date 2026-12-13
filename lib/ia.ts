import type { Coordenada, Interpretacion, ResultadoBusqueda, Sugerencia } from './tipos';
import { todosLosTrabajadores } from './trabajadores';
import { buscarCandidatos, marcarPatrocinado, distanciaKm } from './ranking';
import { nombreOficio } from './oficios';

/**
 * Busca trabajadores a partir de texto libre (la barra de busqueda).
 *
 * Primero revisa si escribio el nombre de alguien; si no, detecta el oficio
 * con palabras clave y ordena por cercania y calificacion (lib/ranking.ts).
 * Funciona sin internet. La conversacion con IA vive en app/asistente.tsx
 * y usa el servidor de servidor_ia/ (Qwen con Ollama).
 */
export async function buscar(texto: string, origen: Coordenada): Promise<ResultadoBusqueda> {
  // Primero: ¿escribio el nombre de alguien? (ej. "Uriel Garcia")
  const porNombre = buscarPorNombre(texto, origen);
  if (porNombre) return porNombre;
  return buscarLocal(texto, origen);
}

/**
 * Busqueda por nombre: todas las palabras que escribio (de 3+ letras) deben
 * estar en el nombre del trabajador. Sin acentos ni mayusculas.
 */
function buscarPorNombre(texto: string, origen: Coordenada): ResultadoBusqueda | null {
  const palabras = normalizar(texto).split(/\s+/).filter((p) => p.length >= 3);
  if (!palabras.length) return null;
  const hallados = todosLosTrabajadores().filter((t) => {
    const nombre = normalizar(t.nombre);
    return palabras.every((p) => nombre.includes(p));
  });
  if (!hallados.length) return null;
  // Por nombre no filtramos por distancia: si lo buscas, quieres verlo aunque viva lejos.
  const cands = hallados
    .map((t) => ({ trabajador: t, distanciaKm: distanciaKm(origen, { lat: t.lat, lng: t.lng }) }))
    .sort((a, b) => a.distanciaKm - b.distanciaKm)
    .slice(0, 20);
  return {
    interpretacion: {
      oficio: null, tipoTrabajo: 'Búsqueda por nombre', urgencia: 'sin_prisa', presupuesto: 'no_dijo',
      resumen: `Personas que se llaman “${texto.trim()}”.`,
    },
    sugerencias: cands.map((c) => ({ trabajador: c.trabajador, distanciaKm: c.distanciaKm, razon: 'Coincide con el nombre que buscaste.', patrocinado: false })),
    modoLocal: true,
  };
}

/* =====================================================================
 *  Modo local: sin IA, sin internet.
 *  Reconoce como habla la gente, no nombres tecnicos. Es un respaldo
 *  honesto: cubre lo comun, no entiende matices. La IA si.
 * ===================================================================== */

const PISTAS: Record<string, string[]> = {
  plomeria: ['fuga', 'agua', 'llave', 'tuberia', 'tuberia', 'tinaco', 'bomba', 'drenaje', 'wc', 'baño', 'gotea', 'gotear', 'calentador', 'boiler', 'destapar', 'tapado', 'coladera'],
  electricidad: ['luz', 'corto', 'apagon', 'cable', 'contacto', 'foco', 'eléctrico', 'electricidad', 'chispas', 'pastilla', 'medidor', 'instalación eléctrica'],
  impermeabilizacion: ['gotera', 'techo', 'azotea', 'filtra', 'filtracion', 'llueve', 'lluvia', 'humedad', 'impermeabiliza', 'se mete el agua'],
  albanileria: ['muro', 'pared', 'cemento', 'losa', 'castillo', 'aplanado', 'ladrillo', 'construir', 'barda', 'piso', 'obra'],
  carpinteria: ['closet', 'madera', 'mueble', 'puerta', 'cocina integral', 'repisa', 'carpintero', 'librero'],
  pintura: ['pintar', 'pintura', 'fachada', 'brocha', 'resane', 'texturizado'],
  herreria: ['porton', 'reja', 'herreria', 'soldar', 'soldadura', 'proteccion', 'fierro', 'barandal'],
  cerrajeria: ['chapa', 'llave perdida', 'cerradura', 'candado', 'me quede afuera', 'cerrajero', 'trabo'],
  jardineria: ['jardin', 'pasto', 'podar', 'poda', 'arbol', 'planta', 'riego', 'maleza'],
  limpieza: ['limpieza', 'limpiar', 'aseo', 'trapear', 'sucia', 'sucio', 'muda', 'domestica'],
  mudanzas: ['mudanza', 'flete', 'camioneta', 'cargar', 'mover mis cosas', 'transportar'],
  cocina: ['comida', 'banquete', 'mole', 'fiesta', 'cocinar', 'bautizo', 'boda', 'taquiza', 'cumpleanos', 'catering'],
  costura: ['coser', 'costura', 'vestido', 'ropa', 'bordado', 'ajustar', 'dobladillo', 'sastre'],
  mecanica: ['carro', 'coche', 'auto', 'motor', 'frenos', 'afinacion', 'mecánico', 'bateria', 'llanta'],
  cuidados: ['cuidar', 'abuelo', 'abuela', 'enfermo', 'niños', 'bebe', 'acompanar', 'adulto mayor'],
  computo: ['computadora', 'laptop', 'internet', 'wifi', 'red', 'impresora', 'pc', 'virus'],
};

const URGENTE = ['urge', 'urgente', 'ahorita', 'ahora', 'hoy', 'ya', 'emergencia', 'inunda', 'de inmediato'];
const BARATO = ['barato', 'económico', 'poco dinero', 'no tengo mucho', 'corto de', 'accesible', 'lo más barato'];

/** Quita acentos y baja a minusculas para comparar sin sorpresas. */
function normalizar(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function detectarOficio(texto: string): string | null {
  const t = normalizar(texto);
  let mejor: { slug: string; hits: number } | null = null;

  for (const [slug, palabras] of Object.entries(PISTAS)) {
    const hits = palabras.filter((p) => t.includes(normalizar(p))).length;
    if (hits > 0 && (!mejor || hits > mejor.hits)) mejor = { slug, hits };
  }
  return mejor?.slug ?? null;
}

function buscarLocal(texto: string, origen: Coordenada): ResultadoBusqueda {
  const t = normalizar(texto);
  const oficio = detectarOficio(texto);
  const urgencia: Interpretacion['urgencia'] = URGENTE.some((p) => t.includes(p)) ? 'hoy' : 'esta_semana';
  const presupuesto: Interpretacion['presupuesto'] = BARATO.some((p) => t.includes(p)) ? 'bajo' : 'no_dijo';

  const candidatos = buscarCandidatos(todosLosTrabajadores(), { oficio, origen, urgencia, limite: 8 });
  const idPatrocinado = marcarPatrocinado(candidatos);

  const sugerencias: Sugerencia[] = candidatos.slice(0, 5).map((c) => ({
    trabajador: c.trabajador,
    distanciaKm: c.distanciaKm,
    razon: razonLocal(c.trabajador, c.distanciaKm, urgencia),
    patrocinado: c.trabajador.id === idPatrocinado,
  }));

  return {
    interpretacion: {
      oficio,
      tipoTrabajo: oficio ? nombreOficio(oficio).toLowerCase() : texto.slice(0, 40),
      urgencia,
      presupuesto,
      resumen: oficio
        ? `Buscas ${nombreOficio(oficio).toLowerCase()}${urgencia === 'hoy' ? ' para hoy' : ''}.`
        : 'No identifiqué bien el oficio, te muestro lo más cercano.',
    },
    sugerencias,
    modoLocal: true,
  };
}

/** Razon armada con plantillas. Cumple, pero se nota rigida al lado de la IA. */
function razonLocal(t: any, dist: number, urgencia: string): string {
  const partes: string[] = [`A ${dist.toFixed(1)} km de ti`];
  if (t.numResenas >= 10) partes.push(`${t.calificacion} de calificación con ${t.numResenas} reseñas`);
  if (urgencia === 'hoy' && t.disponibleHoy) partes.push(`disponible hoy y contesta en ${t.minRespuesta} min`);
  else if (t.minRespuesta <= 20) partes.push(`contesta en ${t.minRespuesta} min`);
  if (t.precioDesde) partes.push(`desde $${t.precioDesde}`);
  return partes.slice(0, 3).join(', ') + '.';
}
