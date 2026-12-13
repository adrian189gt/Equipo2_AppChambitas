import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

/** Nombre de un icono de la coleccion Material Community. */
export type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** nombre = completo; corto = el que cabe bajo el icono en la cuadricula. */
export type Oficio = { slug: string; nombre: string; corto: string; icono: NombreIcono };

/** Catalogo base. Los sinonimos viven en el prompt de la IA, no aqui. */
export const OFICIOS: Oficio[] = [
  { slug: 'plomeria', nombre: 'Plomería', corto: 'Plomería', icono: 'pipe-wrench' },
  { slug: 'electricidad', nombre: 'Electricidad', corto: 'Luz', icono: 'flash' },
  { slug: 'albanileria', nombre: 'Albañilería', corto: 'Albañil', icono: 'wall' },
  { slug: 'carpinteria', nombre: 'Carpintería', corto: 'Carpintería', icono: 'hand-saw' },
  { slug: 'pintura', nombre: 'Pintura', corto: 'Pintura', icono: 'format-paint' },
  { slug: 'impermeabilizacion', nombre: 'Impermeabilización', corto: 'Goteras', icono: 'home-roof' },
  { slug: 'herreria', nombre: 'Herrería', corto: 'Herrería', icono: 'anvil' },
  { slug: 'cerrajeria', nombre: 'Cerrajería', corto: 'Cerrajería', icono: 'key-variant' },
  { slug: 'jardineria', nombre: 'Jardinería', corto: 'Jardín', icono: 'sprout' },
  { slug: 'limpieza', nombre: 'Limpieza', corto: 'Limpieza', icono: 'broom' },
  { slug: 'mudanzas', nombre: 'Mudanzas y fletes', corto: 'Mudanzas', icono: 'truck' },
  { slug: 'cocina', nombre: 'Cocina y banquetes', corto: 'Cocina', icono: 'pot-steam' },
  { slug: 'costura', nombre: 'Costura', corto: 'Costura', icono: 'needle' },
  { slug: 'mecanica', nombre: 'Mecánica', corto: 'Mecánica', icono: 'car-wrench' },
  { slug: 'cuidados', nombre: 'Cuidado de personas', corto: 'Cuidados', icono: 'hand-heart' },
  { slug: 'computo', nombre: 'Cómputo y redes', corto: 'Cómputo', icono: 'laptop' },
];

export function oficioPorSlug(slug: string): Oficio | undefined {
  return OFICIOS.find((o) => o.slug === slug);
}

export function nombreOficio(slug: string): string {
  return oficioPorSlug(slug)?.nombre ?? slug;
}
