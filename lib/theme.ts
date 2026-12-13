/**
 * Direccion de diseno "Obsidiana": oscura y elegante, siempre igual
 * (no cambia con el modo claro/oscuro del telefono). Barro para la accion,
 * dorado cempasuchil para lo premium y jade para "disponible".
 */
const obsidiana = {
  fondo: '#0D0907',
  tarjeta: '#1A120E',
  cristal: 'rgba(255,255,255,0.06)', // buscador y botones tipo cristal
  texto: '#F4ECE4',
  suave: '#A8978A',
  borde: 'rgba(255,255,255,0.10)',
  primario: '#F0754C', // barro
  toldo: '#F0754C',
  primarioSuave: '#3A2018',
  jade: '#3FCBBB',
  jadeSuave: '#13302D',
  oro: '#F0B73F', // dorado: precios, estrellas, detalles premium
};

export type Colores = typeof obsidiana;

export function useColores(): Colores {
  return obsidiana;
}

/** Tipografias de marca (se cargan en app/_layout.tsx). */
export const fuenteTitulo = 'Fraunces';
export const fuenteCursiva = 'Fraunces-Cursiva';

export const radio = { chico: 12, medio: 18, grande: 26 };
export const espacio = { xs: 6, sm: 10, md: 16, lg: 22, xl: 32 };
