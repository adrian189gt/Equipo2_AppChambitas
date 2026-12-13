import { useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColores, radio, espacio, fuenteTitulo } from '../lib/theme';
import { useSesion } from '../lib/auth';
import { Estrellas, Insignia } from '../components/Tarjeta';
import { MenuSesion } from '../components/MenuSesion';
import { AvatarUsuario } from '../components/AvatarUsuario';
import { miPerfilTrabajador, misClientes, resenasDe, useTrabajadores, type MiPerfil, type Cliente } from '../lib/trabajadores';
import { nombreOficio } from '../lib/oficios';
import type { Resena } from '../lib/tipos';

/**
 * Panel del trabajador: su perfil (para verlo y editarlo), quien lo contacto
 * y sus reseñas. La metrica principal es "cuantas personas te contactaron":
 * las visitas no le dan de comer; los clientes si.
 */
export default function MiTrabajo() {
  const c = useColores();
  const router = useRouter();
  const { usuario, salir, elegirRol, entrarConGoogle } = useSesion();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const correo = usuario && !usuario.invitado ? usuario.correo : '';

  const [cargando, setCargando] = useState(true);
  const [perfil, setPerfil] = useState<MiPerfil | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [error, setError] = useState('');
  const trabajadores = useTrabajadores();
  const precio = perfil ? trabajadores.find((x) => x.id === perfil.id)?.precioDesde ?? null : null;

  const cargar = useCallback(async () => {
    if (!correo) { setCargando(false); return; }
    setCargando(true); setError('');
    try {
      const p = await miPerfilTrabajador(correo);
      setPerfil(p);
      if (p) {
        const [cl, rs] = await Promise.all([misClientes(correo), resenasDe(p.id)]);
        setClientes(cl); setResenas(rs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu perfil.');
    } finally {
      setCargando(false);
    }
  }, [correo]);

  // Se recarga cada vez que regresas a esta pantalla (por ejemplo, despues de editar).
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.fondo }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: espacio.lg, gap: espacio.lg, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={cargar} tintColor={c.jade} />}
      >
        <View style={[e.fila, { justifyContent: 'space-between' }]}>
          <View style={{ gap: 4, flex: 1 }}>
            <Text style={[e.marca, { color: c.jade }]}>Mi trabajo</Text>
            <Text style={{ color: c.suave, fontSize: 15 }}>
              {usuario?.invitado ? 'Chambitas' : `Hola, ${usuario?.nombre?.split(' ')[0] ?? ''}`}
            </Text>
          </View>
          <Pressable onPress={() => setMenuAbierto(true)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <AvatarUsuario usuario={usuario} tam={42} color={c.jade} fondo={c.jadeSuave} />
          </Pressable>
        </View>

        {!correo ? (
          <Aviso
            icono="account-lock-outline"
            titulo="Entra con Google para tener tu perfil"
            texto="Así tu perfil es único, nadie más puede usarlo y lo puedes editar cuando quieras."
            boton="Entrar con Google"
            onPress={entrarConGoogle}
          />
        ) : cargando && !perfil ? (
          <ActivityIndicator size="large" color={c.jade} style={{ marginTop: 40 }} />
        ) : error ? (
          <Aviso icono="wifi-off" titulo="No se pudo cargar" texto={error} boton="Reintentar" onPress={cargar} />
        ) : !perfil ? (
          <Aviso
            icono="clipboard-account-outline"
            titulo="Todavía no tienes perfil publicado"
            texto="Publícalo gratis y empieza a aparecer cuando alguien busque tu oficio en tu zona."
            boton="Publicar mi perfil gratis"
            onPress={() => router.push('/alta')}
          />
        ) : (
          <>
            {/* Mi perfil */}
            <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
              <View style={[e.fila, { justifyContent: 'space-between' }]}>
                <Text style={[e.titulo, { color: c.texto }]}>{perfil.nombre}</Text>
                <Insignia texto="Publicado" />
              </View>
              <Text style={{ color: c.suave, fontSize: 13 }}>{perfil.oficios.map(nombreOficio).join(' · ')}</Text>
              <Linea icono="whatsapp" texto={perfil.telefono} />
              <Linea icono="map-marker" texto={`${perfil.colonia}, ${perfil.municipio} · hasta ${perfil.radioKm} km`} />
              <Linea icono="cash" texto={precio != null ? `Cobras desde $${precio}` : 'Precio a convenir (ponlo en Editar perfil)'} />
              {!!perfil.descripcion && <Linea icono="text" texto={perfil.descripcion} />}
              <View style={[e.fila, { gap: espacio.sm, marginTop: 4 }]}>
                <Pressable onPress={() => router.push('/alta')} style={[e.boton, { backgroundColor: c.jade, flex: 1 }]}>
                  <MaterialCommunityIcons name="pencil" size={16} color="#fff" />
                  <Text style={{ color: '#fff', fontWeight: '800' }}>Editar perfil</Text>
                </Pressable>
                <Pressable onPress={() => router.push(`/trabajador/${perfil.id}`)} style={[e.boton, { borderColor: c.borde, borderWidth: 1, flex: 1 }]}>
                  <MaterialCommunityIcons name="eye-outline" size={16} color={c.texto} />
                  <Text style={{ color: c.texto, fontWeight: '700' }}>Cómo me ven</Text>
                </Pressable>
              </View>
              <Text style={{ color: c.suave, fontSize: 11 }}>
                Para cambiar tu ubicación, oficios o WhatsApp, toca Editar perfil.
              </Text>
            </View>

            {/* Numeros */}
            <View style={e.numeros}>
              <Dato valor={String(perfil.contactos)} etiqueta="te contactaron" destacado />
              <Dato valor={String(perfil.numResenas)} etiqueta="reseñas" />
              <Dato valor={perfil.numResenas ? perfil.calificacion.toFixed(1) : '—'} etiqueta="calificación" />
            </View>

            {/* A quien le he dado servicio */}
            <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
              <Text style={[e.titulo, { color: c.texto }]}>Quién te ha contactado</Text>
              {clientes.length === 0 ? (
                <Text style={{ color: c.suave, fontSize: 13 }}>
                  Aquí verás a cada persona que te escriba por WhatsApp desde la app.
                </Text>
              ) : clientes.map((cl, i) => (
                <View key={i} style={[e.fila, e.renglon, { borderColor: c.borde }]}>
                  <MaterialCommunityIcons name="account-circle" size={28} color={c.jade} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.texto, fontWeight: '700' }}>{cl.cliente}</Text>
                    <Text style={{ color: c.suave, fontSize: 12 }}>
                      {cl.veces > 1 ? `${cl.veces} veces · ` : ''}último: {String(cl.ultima).slice(0, 10)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Mis reseñas */}
            <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
              <Text style={[e.titulo, { color: c.texto }]}>Tus reseñas</Text>
              {resenas.length === 0 ? (
                <Text style={{ color: c.suave, fontSize: 13 }}>Todavía no tienes reseñas. Pide a tus clientes que te califiquen en la app.</Text>
              ) : resenas.map((r) => (
                <View key={r.id} style={[e.renglon, { borderColor: c.borde, gap: 3 }]}>
                  <View style={[e.fila, { justifyContent: 'space-between' }]}>
                    <Text style={{ color: c.texto, fontWeight: '700', fontSize: 13 }}>{r.autor}</Text>
                    <Text style={{ color: c.suave, fontSize: 11 }}>{r.fecha}</Text>
                  </View>
                  <Estrellas valor={r.estrellas} tam={13} />
                  {!!r.comentario && <Text style={{ color: c.texto, fontSize: 13 }}>{r.comentario}</Text>}
                </View>
              ))}
            </View>
          </>
        )}

        <Pressable
          onPress={() => router.push('/planes')}
          style={({ pressed }) => [e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde, opacity: pressed ? 0.8 : 1 }]}
        >
          <View style={[e.fila, { justifyContent: 'space-between' }]}>
            <Text style={[e.titulo, { color: c.texto }]}>Quiero que me vean más</Text>
            <Insignia texto="Ver planes" tono="primario" />
          </View>
          <Text style={{ color: c.suave, fontSize: 13, lineHeight: 20 }}>
            Tu perfil gratis ya aparece en las búsquedas. Con un plan sales destacado.
          </Text>
        </Pressable>

        {/* Cambiar de lado sin cerrar sesion */}
        <Pressable
          onPress={async () => { await elegirRol('cliente'); router.replace('/'); }}
          style={({ pressed }) => [e.botonTexto, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={{ color: c.primario, fontSize: 14, fontWeight: '700' }}>¿Necesitas contratar a alguien? Busca aquí</Text>
        </Pressable>
      </ScrollView>

      <MenuSesion
        visible={menuAbierto}
        usuario={usuario}
        onCerrar={() => setMenuAbierto(false)}
        onSalir={async () => { setMenuAbierto(false); await salir(); }}
        onEntrar={async () => { setMenuAbierto(false); await entrarConGoogle(); }}
        onCambiarLado={async () => { setMenuAbierto(false); await elegirRol('cliente'); router.replace('/'); }}
      />
    </SafeAreaView>
  );
}

function Aviso({ icono, titulo, texto, boton, onPress }: {
  icono: React.ComponentProps<typeof MaterialCommunityIcons>['name']; titulo: string; texto: string; boton: string; onPress: () => void;
}) {
  const c = useColores();
  return (
    <View style={[e.aviso, { backgroundColor: c.jadeSuave, borderColor: c.jade }]}>
      <MaterialCommunityIcons name={icono} size={40} color={c.jade} />
      <Text style={{ color: c.texto, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>{titulo}</Text>
      <Text style={{ color: c.suave, fontSize: 14, textAlign: 'center', lineHeight: 21 }}>{texto}</Text>
      <Pressable onPress={onPress} style={({ pressed }) => [e.botonGrande, { backgroundColor: c.jade, opacity: pressed ? 0.85 : 1 }]}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{boton}</Text>
      </Pressable>
    </View>
  );
}

function Linea({ icono, texto }: { icono: React.ComponentProps<typeof MaterialCommunityIcons>['name']; texto: string }) {
  const c = useColores();
  return (
    <View style={[e.fila, { gap: 8, alignItems: 'flex-start' }]}>
      <MaterialCommunityIcons name={icono} size={16} color={c.jade} style={{ marginTop: 2 }} />
      <Text style={{ color: c.texto, fontSize: 13, flex: 1, lineHeight: 19 }}>{texto}</Text>
    </View>
  );
}

function Dato({ valor, etiqueta, destacado }: { valor: string; etiqueta: string; destacado?: boolean }) {
  const c = useColores();
  return (
    <View style={[e.dato, { backgroundColor: destacado ? c.jadeSuave : c.tarjeta, borderColor: destacado ? c.jade : c.borde }]}>
      <Text style={{ color: destacado ? c.jade : c.texto, fontWeight: '900', fontSize: 24 }}>{valor}</Text>
      <Text style={{ color: c.suave, fontSize: 11, textAlign: 'center' }}>{etiqueta}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  marca: { fontSize: 30, fontFamily: fuenteTitulo, letterSpacing: -1 },
  titulo: { fontSize: 16, fontWeight: '800' },
  fila: { flexDirection: 'row', alignItems: 'center' },
  aviso: { borderWidth: 1, borderRadius: radio.grande, padding: espacio.lg, alignItems: 'center', gap: espacio.sm },
  botonGrande: { borderRadius: radio.chico, paddingVertical: 15, paddingHorizontal: espacio.lg, alignItems: 'center', width: '100%', marginTop: espacio.xs },
  boton: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', borderRadius: radio.chico, paddingVertical: 11 },
  numeros: { flexDirection: 'row', gap: espacio.sm },
  dato: { flex: 1, borderWidth: 1, borderRadius: radio.medio, padding: espacio.md, alignItems: 'center', gap: 3 },
  seccion: { borderWidth: 1, borderRadius: radio.medio, padding: espacio.md, gap: espacio.sm },
  renglon: { borderTopWidth: 1, paddingTop: espacio.sm, gap: 10 },
  botonTexto: { alignItems: 'center', paddingVertical: espacio.sm },
});
