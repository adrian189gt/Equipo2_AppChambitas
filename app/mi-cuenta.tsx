import { useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useColores, radio, espacio } from '../lib/theme';
import { useSesion } from '../lib/auth';
import { AvatarUsuario } from '../components/AvatarUsuario';
import { Estrellas } from '../components/Tarjeta';
import { miHistorial, miPerfilTrabajador, type Historial, type MiPerfil } from '../lib/trabajadores';
import { nombreOficio } from '../lib/oficios';

/**
 * Perfil de quien busca servicios: a quien contacto (los servicios que
 * contrato) y a quien reseño.
 */
export default function MiCuenta() {
  const c = useColores();
  const router = useRouter();
  const { usuario, entrarConGoogle, salir } = useSesion();
  const correo = usuario && !usuario.invitado ? usuario.correo : '';
  const [datos, setDatos] = useState<Historial | null>(null);
  const [cargando, setCargando] = useState(true);
  const [trabajo, setTrabajo] = useState<MiPerfil | null>(null);

  const cargar = useCallback(async () => {
    if (!correo) { setCargando(false); return; }
    setCargando(true);
    const [h, p] = await Promise.all([miHistorial(correo), miPerfilTrabajador(correo).catch(() => null)]);
    setDatos(h);
    setTrabajo(p);
    setCargando(false);
  }, [correo]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  return (
    <ScrollView
      contentContainerStyle={{ padding: espacio.lg, gap: espacio.lg, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={cargar} tintColor={c.primario} />}
    >
      <View style={{ alignItems: 'center', gap: 6 }}>
        <AvatarUsuario usuario={usuario} tam={72} color={c.primario} fondo={c.primarioSuave} />
        <Text style={{ color: c.texto, fontSize: 20, fontWeight: '800' }}>
          {usuario?.invitado ? 'Entraste sin cuenta' : usuario?.nombre}
        </Text>
        {!!correo && <Text style={{ color: c.suave, fontSize: 13 }}>{correo}</Text>}
      </View>

      {!correo ? (
        <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde, alignItems: 'center' }]}>
          <Text style={{ color: c.suave, fontSize: 14, textAlign: 'center', lineHeight: 21 }}>
            Entra con Google para guardar a quién contactas y dejar reseñas.
          </Text>
          <Pressable onPress={entrarConGoogle} style={[e.boton, { backgroundColor: c.primario }]}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>Entrar con Google</Text>
          </Pressable>
        </View>
      ) : cargando && !datos ? (
        <ActivityIndicator size="large" color={c.primario} />
      ) : (
        <>
          {/* Su perfil de trabajador: aqui lo puede ver y corregir */}
          <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.jade }]}>
            <Text style={[e.titulo, { color: c.texto }]}>Tu perfil de trabajador</Text>
            {trabajo ? (
              <>
                <Text style={{ color: c.texto, fontWeight: '700' }}>{trabajo.nombre}</Text>
                <Text style={{ color: c.suave, fontSize: 13 }}>{trabajo.oficios.map(nombreOficio).join(' · ')}</Text>
                <Text style={{ color: c.suave, fontSize: 13 }}>{trabajo.colonia}, {trabajo.municipio} · WhatsApp {trabajo.telefono}</Text>
                <View style={{ flexDirection: 'row', gap: espacio.sm }}>
                  <Pressable onPress={() => router.push('/alta')} style={[e.boton, { backgroundColor: c.jade, flex: 1 }]}>
                    <Text style={{ color: '#fff', fontWeight: '800' }}>Editar mis datos</Text>
                  </Pressable>
                  <Pressable onPress={() => router.push(`/trabajador/${trabajo.id}`)} style={[e.boton, { borderWidth: 1, borderColor: c.borde, flex: 1 }]}>
                    <Text style={{ color: c.texto, fontWeight: '700' }}>Cómo me ven</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={{ color: c.suave, fontSize: 13 }}>No tienes perfil de trabajador. Si ofreces algún oficio, publícalo gratis.</Text>
                <Pressable onPress={() => router.push('/alta')} style={[e.boton, { backgroundColor: c.jade }]}>
                  <Text style={{ color: '#fff', fontWeight: '800' }}>Publicar mi perfil</Text>
                </Pressable>
              </>
            )}
          </View>

          <View style={e.numeros}>
            <Dato valor={String(datos?.contactos.length ?? 0)} etiqueta="servicios contratados" />
            <Dato valor={String(datos?.resenas.length ?? 0)} etiqueta="reseñas dejadas" />
          </View>

          <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
            <Text style={[e.titulo, { color: c.texto }]}>Servicios que contrataste</Text>
            {!datos?.contactos.length ? (
              <Text style={{ color: c.suave, fontSize: 13 }}>
                Cuando le escribas a un trabajador por WhatsApp desde la app, aparecerá aquí.
              </Text>
            ) : datos.contactos.map((x) => (
              <Pressable key={x.trabajador_id} onPress={() => router.push(`/trabajador/${x.trabajador_id}`)} style={[e.renglon, { borderColor: c.borde }]}>
                <MaterialCommunityIcons name="account-hard-hat" size={26} color={c.primario} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.texto, fontWeight: '700' }}>{x.nombre}</Text>
                  <Text style={{ color: c.suave, fontSize: 12 }}>Lo contactaste el {String(x.ultima).slice(0, 10)}</Text>
                </View>
                <Text style={{ color: c.primario, fontSize: 12, fontWeight: '700' }}>Reseñar</Text>
                <MaterialCommunityIcons name="chevron-right" size={20} color={c.suave} />
              </Pressable>
            ))}
          </View>

          <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
            <Text style={[e.titulo, { color: c.texto }]}>Tus reseñas</Text>
            {!datos?.resenas.length ? (
              <Text style={{ color: c.suave, fontSize: 13 }}>Todavía no has reseñado a nadie.</Text>
            ) : datos.resenas.map((r) => (
              <Pressable key={r.trabajador_id} onPress={() => router.push(`/trabajador/${r.trabajador_id}`)} style={[e.renglon, { borderColor: c.borde, alignItems: 'flex-start' }]}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: c.texto, fontWeight: '700' }}>{r.nombre}</Text>
                  <Estrellas valor={r.estrellas} tam={13} />
                  {!!r.comentario && <Text style={{ color: c.suave, fontSize: 13 }}>{r.comentario}</Text>}
                </View>
                <Text style={{ color: c.suave, fontSize: 11 }}>{String(r.fecha).slice(0, 10)}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Pressable onPress={salir} style={{ alignItems: 'center', padding: espacio.sm }}>
        <Text style={{ color: c.suave, fontWeight: '700' }}>{usuario?.invitado ? 'Salir' : 'Cerrar sesión'}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Dato({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const c = useColores();
  return (
    <View style={[e.dato, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
      <Text style={{ color: c.oro, fontWeight: '900', fontSize: 24 }}>{valor}</Text>
      <Text style={{ color: c.suave, fontSize: 11, textAlign: 'center' }}>{etiqueta}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  titulo: { fontSize: 16, fontWeight: '800' },
  numeros: { flexDirection: 'row', gap: espacio.sm },
  dato: { flex: 1, borderWidth: 1, borderRadius: radio.medio, padding: espacio.md, alignItems: 'center', gap: 3 },
  seccion: { borderWidth: 1, borderRadius: radio.medio, padding: espacio.md, gap: espacio.sm },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: espacio.sm },
  boton: { borderRadius: radio.chico, paddingVertical: 13, paddingHorizontal: 24, alignItems: 'center' },
});
