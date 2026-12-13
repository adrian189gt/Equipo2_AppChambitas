import { View, Pressable, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useColores } from '../lib/theme';

/** Barra flotante de abajo. Cada boton lleva a algo que si existe. */
export function BarraInferior({ onCuenta }: { onCuenta: () => void }) {
  const c = useColores();
  const router = useRouter();
  const abajo = useSafeAreaInsets().bottom;

  const botones = [
    { icono: 'home-variant', texto: 'Inicio', activo: true, accion: () => {} },
    { icono: 'map-outline', texto: 'Mapa', accion: () => router.push({ pathname: '/resultados', params: { vista: 'mapa' } }) },
    { icono: 'creation', texto: 'IA', ia: true, accion: () => router.push('/asistente') },
    { icono: 'hammer-wrench', texto: 'Ofrecer', accion: () => router.push('/alta') },
    { icono: 'account-circle-outline', texto: 'Cuenta', accion: onCuenta },
  ] as const;

  return (
    <View style={[e.barra, { bottom: abajo + 14, backgroundColor: 'rgba(30,22,17,0.96)', borderColor: c.borde }]}>
      {botones.map((b) => {
        const color = 'activo' in b ? c.oro : c.suave;
        // El asistente con IA va en medio, como un boton redondo que sobresale.
        if ('ia' in b) {
          return (
            <Pressable key={b.texto} onPress={b.accion} style={e.boton}>
              <LinearGradient colors={['#F0B73F', '#F0754C', '#7A2A12']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={e.ia}>
                <MaterialCommunityIcons name={b.icono} size={26} color="#fff" />
              </LinearGradient>
            </Pressable>
          );
        }
        return (
          <Pressable key={b.texto} onPress={b.accion} style={e.boton}>
            <MaterialCommunityIcons name={b.icono} size={24} color={color} />
            <Text style={{ color, fontSize: 10, fontWeight: '600' }}>{b.texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const e = StyleSheet.create({
  barra: { position: 'absolute', left: 14, right: 14, height: 64, borderRadius: 22, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  boton: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8 },
  ia: { width: 58, height: 58, borderRadius: 29, marginTop: -26, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#0D0907' },
});
