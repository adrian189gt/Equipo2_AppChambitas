import { View, Text } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useColores, fuenteTitulo } from '../lib/theme';

/**
 * Isotipo de Chambitas: un pin (cerca de ti) con una casa adentro
 * (trabajos del hogar) y la puerta en jade (disponible, de confianza).
 */
export function Isotipo({ tam = 64 }: { tam?: number }) {
  const c = useColores();
  return (
    <Svg width={tam} height={tam} viewBox="0 0 64 64">
      <Path fill={c.primario} d="M32 3C18.7 3 8 13.4 8 26.4 8 43.5 32 61 32 61s24-17.5 24-34.6C56 13.4 45.3 3 32 3z" />
      <Path fill={c.fondo} d="M19.5 28.5 32 17l12.5 11.5V40h-25z" />
      <Rect fill={c.jade} x={28.5} y={31} width={7} height={9} rx={1.5} />
    </Svg>
  );
}

/** Logotipo completo: isotipo + "chambitas". */
export function Logotipo({ tam = 20 }: { tam?: number }) {
  const c = useColores();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: tam * 0.35 }}>
      <Isotipo tam={tam * 1.3} />
      <Text style={{ color: c.texto, fontFamily: fuenteTitulo, fontSize: tam }}>chambitas</Text>
    </View>
  );
}
