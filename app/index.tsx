import { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useColores, radio, espacio, fuenteTitulo, fuenteCursiva } from '../lib/theme';
import { OFICIOS, nombreOficio } from '../lib/oficios';
import { useUbicacion } from '../lib/ubicacion';
import { useSesion } from '../lib/auth';
import { useTrabajadores } from '../lib/trabajadores';
import { buscarCandidatos } from '../lib/ranking';
import { MenuSesion } from '../components/MenuSesion';
import { AvatarUsuario } from '../components/AvatarUsuario';
import { Logotipo } from '../components/Logo';
import { BarraInferior } from '../components/BarraInferior';

/** Ejemplos de como habla la gente, no de nombres de oficio. */
const EJEMPLOS = [
  'Se me está goteando la llave del baño',
  'Necesito quién me haga el mole para un bautizo',
  'Se mete el agua por el techo',
];

export default function Inicio() {
  const c = useColores();
  const router = useRouter();
  const arriba = useSafeAreaInsets().top;
  const [texto, setTexto] = useState('');
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { origen, denegado } = useUbicacion();
  const { usuario, salir, elegirRol, entrarConGoogle } = useSesion();

  // El mejor trabajador cerca de ti, con el mismo ranking de la busqueda.
  const trabajadores = useTrabajadores();
  const destacado = buscarCandidatos(trabajadores, { oficio: null, origen, limite: 1 })[0];

  const buscar = (q: string) => {
    if (q.trim().length >= 3) router.push({ pathname: '/resultados', params: { q: q.trim() } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fondo }}>
      {/* Brillo de barro arriba */}
      <LinearGradient colors={['rgba(240,117,76,0.32)', 'rgba(240,117,76,0)']} style={e.brillo} />

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: arriba + espacio.md, paddingBottom: 120, gap: espacio.lg }}>
        <View style={[e.fila, e.lado]}>
          <Logotipo />
          <Pressable onPress={() => setMenuAbierto(true)} style={{ marginLeft: 'auto' }}>
            <AvatarUsuario usuario={usuario} tam={38} color={c.fondo} fondo={c.oro} />
          </Pressable>
        </View>

        <Text style={[e.lado, e.titulo, { color: c.texto }]}>
          Alguien de confianza, <Text style={{ fontFamily: fuenteTitulo, color: c.oro }}>a la vuelta</Text> de tu casa.
        </Text>

        {/* Buscador tipo cristal */}
        <View style={[e.buscador, { backgroundColor: c.cristal, borderColor: c.borde }]}>
          <MaterialCommunityIcons name="magnify" size={22} color={c.suave} />
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder="¿Qué se descompuso?"
            placeholderTextColor={c.suave}
            style={{ flex: 1, color: c.texto, fontSize: 15, paddingVertical: 12 }}
            onSubmitEditing={() => buscar(texto)}
            returnKeyType="search"
          />
          <Pressable onPress={() => buscar(texto)} style={[e.ir, { backgroundColor: c.primario }]}>
            <MaterialCommunityIcons name="arrow-right" size={22} color={c.fondo} />
          </Pressable>
        </View>

        {/* Sin permiso de ubicacion: lo decimos en vez de fingir */}
        {denegado && (
          <View style={[e.fila, e.lado, { gap: 6 }]}>
            <MaterialCommunityIcons name="map-marker-off-outline" size={16} color={c.oro} />
            <Text style={{ color: c.suave, fontSize: 12, flex: 1 }}>
              Sin tu ubicación medimos desde el centro de Oaxaca. Actívala en tu navegador o celular.
            </Text>
          </View>
        )}

        {/* Ejemplos: como habla la gente */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[e.carril, e.lado]}>
          {EJEMPLOS.map((ej) => (
            <Pressable key={ej} onPress={() => buscar(ej)} style={[e.ejemplo, { borderColor: c.borde }]}>
              <Text style={{ color: c.suave, fontFamily: fuenteCursiva, fontSize: 13 }}>“{ej}”</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={{ gap: espacio.sm }}>
          <Text style={[e.lado, e.seccion, { color: c.texto }]}>Oficios</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[e.carril, e.lado]}>
            {OFICIOS.map((o) => (
              <Pressable
                key={o.slug}
                onPress={() => router.push({ pathname: '/resultados', params: { oficio: o.slug } })}
                style={[e.chip, { borderColor: c.borde }]}
              >
                <MaterialCommunityIcons name={o.icono} size={18} color={c.oro} />
                <Text style={{ color: c.texto, fontSize: 13 }}>{o.corto}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {destacado && (
          <View style={{ gap: espacio.sm }}>
            <View style={[e.fila, e.lado]}>
              <Text style={[e.seccion, { color: c.texto }]}>Recomendado para ti</Text>
              <Pressable onPress={() => router.push({ pathname: '/resultados', params: { vista: 'mapa' } })} style={{ marginLeft: 'auto' }}>
                <Text style={{ color: c.suave, fontSize: 12 }}>Ver en el mapa</Text>
              </Pressable>
            </View>

            <Pressable onPress={() => router.push(`/trabajador/${destacado.trabajador.id}`)} style={[e.tarjeta, { borderColor: c.borde }]}>
              <LinearGradient colors={['#241913', '#140E0B']} style={StyleSheet.absoluteFill} />
              {/* "Foto": degradado de barro hasta que haya fotos reales */}
              <LinearGradient colors={['#F0754C', '#7A2A12', '#2A120A']} start={{ x: 0.9, y: 0 }} end={{ x: 0.2, y: 1 }} style={e.foto}>
                <View style={e.etiqueta}>
                  <View style={[e.punto, { backgroundColor: destacado.trabajador.disponibleHoy ? c.jade : c.suave }]} />
                  <Text style={{ color: c.texto, fontSize: 11, fontWeight: '600' }}>
                    {destacado.trabajador.disponibleHoy ? 'Disponible hoy' : 'Agenda abierta'} · {destacado.distanciaKm.toFixed(1)} km
                  </Text>
                </View>
              </LinearGradient>
              <View style={e.fila}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: c.texto, fontFamily: fuenteTitulo, fontSize: 19 }}>{destacado.trabajador.nombre}</Text>
                  <Text style={{ color: c.suave, fontSize: 12 }}>
                    {destacado.trabajador.oficios.map(nombreOficio).join(' · ')} · ★ {destacado.trabajador.calificacion} · {destacado.trabajador.numResenas} reseñas
                  </Text>
                </View>
                {destacado.trabajador.precioDesde && (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: c.oro, fontWeight: '700', fontSize: 18 }}>${destacado.trabajador.precioDesde}</Text>
                    <Text style={{ color: c.suave, fontSize: 10 }}>desde</Text>
                  </View>
                )}
              </View>
              <Text style={{ color: '#D9CABD', fontSize: 13, lineHeight: 19 }} numberOfLines={2}>{destacado.trabajador.descripcion}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <BarraInferior onCuenta={() => setMenuAbierto(true)} />

      <MenuSesion
        visible={menuAbierto}
        usuario={usuario}
        onCerrar={() => setMenuAbierto(false)}
        onSalir={async () => { setMenuAbierto(false); await salir(); }}
        onEntrar={async () => { setMenuAbierto(false); await entrarConGoogle(); }}
        onPerfil={() => { setMenuAbierto(false); router.push('/mi-cuenta'); }}
        onCambiarLado={async () => { setMenuAbierto(false); await elegirRol('trabajador'); router.replace('/mi-trabajo'); }}
      />
    </View>
  );
}

const e = StyleSheet.create({
  brillo: { position: 'absolute', top: 0, left: 0, right: 0, height: 380 },
  fila: { flexDirection: 'row', alignItems: 'center' },
  lado: { paddingHorizontal: espacio.lg },
  titulo: { fontFamily: fuenteCursiva, fontSize: 34, lineHeight: 38, letterSpacing: -0.5, marginTop: espacio.md },
  seccion: { fontSize: 15, fontWeight: '600' },
  buscador: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 18, paddingLeft: 18, padding: 6, borderRadius: 999, borderWidth: 1 },
  ir: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  carril: { gap: 8 },
  ejemplo: { borderWidth: 1, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 13 },
  tarjeta: { marginHorizontal: 18, borderRadius: radio.grande, borderWidth: 1, padding: espacio.md, gap: 12, overflow: 'hidden' },
  foto: { height: 130, borderRadius: radio.medio, padding: 10 },
  etiqueta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(13,9,7,0.65)', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999 },
  punto: { width: 7, height: 7, borderRadius: 4 },
});
