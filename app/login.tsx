import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useColores, espacio, fuenteTitulo, fuenteCursiva } from '../lib/theme';
import { useSesion } from '../lib/auth';
import { Isotipo } from '../components/Logo';
import Svg, { Path } from 'react-native-svg';

/** Logo oficial de Google, en sus cuatro colores. */
const LogoGoogle = () => (
  <Svg width={20} height={20} viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

/** Pantalla de entrada: con Google, o sin cuenta para solo mirar. */
export default function Login() {
  const c = useColores();
  const { entrarConGoogle, entrarComoInvitado, entrando, error } = useSesion();

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', padding: espacio.lg, paddingBottom: espacio.xl * 1.5, gap: espacio.md, backgroundColor: c.fondo }}>
      {/* Brillo de barro arriba, como en el buscador */}
      <LinearGradient colors={['rgba(240,117,76,0.38)', 'rgba(240,117,76,0)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 460 }} />

      <View style={{ flex: 1, justifyContent: 'center', gap: espacio.md }}>
        <Isotipo tam={72} />
        <Text style={{ color: c.texto, fontSize: 46, lineHeight: 50, fontFamily: fuenteCursiva, letterSpacing: -1 }}>
          Alguien de confianza, <Text style={{ fontFamily: fuenteTitulo, color: c.oro }}>a la vuelta</Text> de tu casa.
        </Text>
        <Text style={{ color: c.suave, fontSize: 15, lineHeight: 22 }}>
          Plomeros, electricistas, cocineras y más en Oaxaca, con reseñas reales y directo por WhatsApp.
        </Text>
      </View>

      <Pressable
        onPress={entrarConGoogle}
        disabled={entrando}
        style={{ backgroundColor: c.texto, borderRadius: 999, padding: 17, alignItems: 'center' }}
      >
        {entrando ? (
          <ActivityIndicator color={c.fondo} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LogoGoogle />
            <Text style={{ color: c.fondo, fontWeight: '700', fontSize: 16 }}>Continuar con Google</Text>
          </View>
        )}
      </Pressable>

      {error && <Text style={{ color: c.primario, textAlign: 'center' }}>{error}</Text>}

      <Pressable onPress={entrarComoInvitado} disabled={entrando} style={{ padding: espacio.sm }}>
        <Text style={{ color: c.suave, fontWeight: '600', textAlign: 'center' }}>Entrar sin cuenta y solo mirar</Text>
      </Pressable>
    </View>
  );
}
