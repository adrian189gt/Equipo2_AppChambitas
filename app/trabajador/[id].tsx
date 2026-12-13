import { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Linking, Alert, TextInput, ActivityIndicator, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { avisar } from '../../lib/aviso';
import { useColores, radio, espacio } from '../../lib/theme';
import { useTrabajadores, resenasDe, dejarResena, esDeLaBase, contactarPorWhatsApp, miPerfilTrabajador } from '../../lib/trabajadores';
import { useSesion } from '../../lib/auth';
import type { Resena } from '../../lib/tipos';
import { nombreOficio } from '../../lib/oficios';
import { Estrellas, Insignia } from '../../components/Tarjeta';
import { useUbicacion } from '../../lib/ubicacion';
import { distanciaKm } from '../../lib/ranking';

export default function Perfil() {
  const c = useColores();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { origen } = useUbicacion();
  const { usuario } = useSesion();
  const arriba = useSafeAreaInsets().top;

  const trabajadores = useTrabajadores();
  const [resenas, setResenas] = useState<Resena[]>([]);
  const recargarResenas = () => { if (id) resenasDe(id).then(setResenas); };
  // ¿Es mi propio perfil? Entonces muestro "Editar" en vez de WhatsApp.
  const router = useRouter();
  const [esMio, setEsMio] = useState(false);
  const miCorreo = usuario && !usuario.invitado ? usuario.correo : '';
  useEffect(() => {
    if (miCorreo && id && esDeLaBase(id)) miPerfilTrabajador(miCorreo).then((p) => setEsMio(p?.id === id)).catch(() => {});
  }, [miCorreo, id]);
  useEffect(recargarResenas, [id]);

  const t = trabajadores.find((x) => x.id === id);
  if (!t) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: c.suave }}>No encontramos a esta persona.</Text>
      </View>
    );
  }

  const dist = distanciaKm(origen, { lat: t.lat, lng: t.lng });

  /**
   * El cierre pasa por WhatsApp: es donde la gente ya esta y donde
   * confia. Forzar un chat propio solo agrega friccion.
   *
   * Cada apertura se registra en la tabla contactos: es la metrica que
   * justifica cobrar ("te mandamos 14 clientes") y el candado que impide
   * resenar a quien nunca contactaste.
   */
  const abrirWhatsApp = async () => {
    // Queda registrado: el trabajador ve quien lo contacto y el cliente a quien contrato.
    const url = await contactarPorWhatsApp(t, usuario?.invitado ? '' : usuario?.correo ?? '');
    try {
      await Linking.openURL(url);
    } catch {
      avisar('WhatsApp no disponible', `Márcale al ${t.telefono}`);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={arriba + 56}>
      <Stack.Screen options={{ title: t.nombre }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: espacio.md, gap: espacio.md, paddingBottom: 100 }}>

        <View style={[e.encabezado, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
          <View style={[e.avatar, { backgroundColor: c.primarioSuave }]}>
            <Text style={{ color: c.primario, fontWeight: '900', fontSize: 26 }}>
              {t.nombre.split(' ').slice(0, 2).map((p) => p[0]).join('')}
            </Text>
          </View>

          <Text style={{ color: c.texto, fontSize: 21, fontWeight: '800' }}>{t.nombre}</Text>

          <Text style={{ color: c.suave, fontSize: 13, textAlign: 'center' }}>
            {t.oficios.map(nombreOficio).join(' · ')}
          </Text>

          <View style={[e.fila, { gap: 8 }]}>
            <Estrellas valor={t.calificacion} tam={16} />
            <Text style={{ color: c.texto, fontWeight: '700' }}>{t.calificacion.toFixed(1)}</Text>
            <Text style={{ color: c.suave, fontSize: 13 }}>({t.numResenas} reseñas)</Text>
          </View>

          <View style={[e.fila, { gap: 6, flexWrap: 'wrap', justifyContent: 'center' }]}>
            {t.verificado && <Insignia texto="Identidad verificada" />}
            {t.disponibleHoy && <Insignia texto="Disponible hoy" />}
            {t.plan !== 'gratis' && <Insignia texto="Miembro" tono="primario" />}
          </View>
        </View>

        <View style={e.numeros}>
          <Dato valor={`${dist.toFixed(1)} km`} etiqueta="de ti" />
          <Dato valor={`${t.trabajosHechos}`} etiqueta="trabajos" />
          <Dato valor={`${t.minRespuesta} min`} etiqueta="en contestar" />
        </View>

        <Seccion titulo="Sobre su trabajo">
          <Text style={{ color: c.texto, fontSize: 14, lineHeight: 21 }}>{t.descripcion}</Text>
        </Seccion>

        <Seccion titulo="Zona donde trabaja">
          <Text style={{ color: c.texto, fontSize: 14 }}>
            {t.colonia}, {t.municipio}
          </Text>
          <Text style={{ color: c.suave, fontSize: 12 }}>
            Se traslada hasta {t.radioKm} km a la redonda.
          </Text>
          <Text style={{ color: c.texto, fontSize: 13, fontWeight: '700' }}>
            {t.precioDesde != null ? `Cobra desde $${t.precioDesde}` : 'Precio a convenir'}
          </Text>
          <Text style={{ color: c.suave, fontSize: 12 }}>El precio final lo acuerdan directamente por WhatsApp.</Text>
        </Seccion>

        <Seccion titulo={`Reseñas (${resenas.length})`}>
          {resenas.length === 0 ? (
            <Text style={{ color: c.suave, fontSize: 13 }}>
              Todavía no tiene reseñas. Si lo contratas, cuéntanos como te fue.
            </Text>
          ) : (
            resenas.map((r) => (
              <View key={r.id} style={[e.resena, { borderColor: c.borde }]}>
                <View style={[e.fila, { justifyContent: 'space-between' }]}>
                  <Text style={{ color: c.texto, fontWeight: '700', fontSize: 13 }}>{r.autor}</Text>
                  <Text style={{ color: c.suave, fontSize: 11 }}>{r.fecha}</Text>
                </View>
                <View style={[e.fila, { gap: 6 }]}>
                  <Estrellas valor={r.estrellas} tam={12} />
                  <Text style={{ color: c.suave, fontSize: 11 }}>{nombreOficio(r.oficio)}</Text>
                </View>
                <Text style={{ color: c.texto, fontSize: 13, lineHeight: 19 }}>{r.comentario}</Text>
              </View>
            ))
          )}
          <FormularioResena
            trabajadorId={t.id}
            oficios={t.oficios}
            alGuardar={recargarResenas}
          />
        </Seccion>
      </ScrollView>

      <View style={[e.barra, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
        {esMio ? (
          // Es su propio perfil: en vez de escribirse a si mismo, lo puede corregir.
          <Pressable
            onPress={() => router.push('/alta')}
            style={({ pressed }) => [e.botonWa, { backgroundColor: c.jade, opacity: pressed ? 0.85 : 1 }]}
          >
            <MaterialCommunityIcons name="pencil" size={22} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Editar mi perfil</Text>
          </Pressable>
        ) : (
        <Pressable
          onPress={abrirWhatsApp}
          style={({ pressed }) => [e.botonWa, { backgroundColor: '#25D366', opacity: pressed ? 0.85 : 1 }]}
        >
          <MaterialCommunityIcons name="whatsapp" size={22} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>
            Escribirle por WhatsApp
          </Text>
        </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Dejar una reseña: estrellas + comentario. Hay que entrar con Google. */
function FormularioResena({ trabajadorId, oficios, alGuardar }: {
  trabajadorId: string; oficios: string[]; alGuardar: () => void;
}) {
  const c = useColores();
  const { usuario } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState('');
  const [oficio, setOficio] = useState<string | null>(oficios[0] ?? null);
  const [enviando, setEnviando] = useState(false);

  const abrir = () => {
    if (!esDeLaBase(trabajadorId)) {
      avisar('Perfil de demostración', 'Este perfil es de ejemplo. Las reseñas se pueden dejar en los trabajadores reales.');
      return;
    }
    if (!usuario || usuario.invitado || !usuario.correo) {
      avisar('Entra con Google', 'Para dejar una reseña tienes que entrar con tu cuenta de Google. Así evitamos reseñas falsas.');
      return;
    }
    setAbierto(true);
  };

  const enviar = async () => {
    if (!usuario) return;
    setEnviando(true);
    try {
      await dejarResena({
        trabajadorId, correo: usuario.correo, nombre: usuario.nombre,
        estrellas, comentario, oficio,
      });
      setAbierto(false); setEstrellas(0); setComentario('');
      alGuardar();
      avisar('¡Gracias! ⭐', 'Tu reseña ya se publicó.');
    } catch (err) {
      avisar('No se pudo guardar', err instanceof Error ? err.message : 'Revisa tu internet e inténtalo otra vez.');
    } finally {
      setEnviando(false);
    }
  };

  if (!abierto) {
    return (
      <Pressable onPress={abrir} style={({ pressed }) => [e.botonResena, { borderColor: c.primario, opacity: pressed ? 0.7 : 1 }]}>
        <MaterialCommunityIcons name="star-plus-outline" size={18} color={c.primario} />
        <Text style={{ color: c.primario, fontWeight: '800' }}>Dejar una reseña</Text>
      </Pressable>
    );
  }

  const textos = ['', 'Muy mal', 'Mal', 'Regular', 'Bien', '¡Excelente!'];
  return (
    <View style={[e.resena, { borderColor: c.primario, gap: espacio.sm }]}>
      <Text style={{ color: c.texto, fontWeight: '800' }}>¿Cómo te fue?</Text>
      <View style={[e.fila, { gap: 6 }]}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setEstrellas(n)} hitSlop={6}>
            <MaterialCommunityIcons name={n <= estrellas ? 'star' : 'star-outline'} size={34} color={c.oro} />
          </Pressable>
        ))}
      </View>
      {estrellas > 0 && <Text style={{ color: c.suave, fontSize: 12 }}>{textos[estrellas]}</Text>}

      {oficios.length > 1 && (
        <View style={[e.fila, { gap: 6, flexWrap: 'wrap' }]}>
          {oficios.map((o) => (
            <Pressable
              key={o}
              onPress={() => setOficio(o)}
              style={[e.chip, { borderColor: c.borde, backgroundColor: oficio === o ? c.primario : 'transparent' }]}
            >
              <Text style={{ color: oficio === o ? '#fff' : c.texto, fontSize: 12, fontWeight: '600' }}>{nombreOficio(o)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <TextInput
        value={comentario}
        onChangeText={setComentario}
        placeholder="Cuéntale a otros cómo trabajó (opcional)"
        placeholderTextColor={c.suave}
        multiline
        maxLength={500}
        style={[e.campo, { color: c.texto, borderColor: c.borde }]}
      />

      <View style={[e.fila, { gap: espacio.sm }]}>
        <Pressable onPress={() => setAbierto(false)} style={[e.botonChico, { borderColor: c.borde }]}>
          <Text style={{ color: c.suave, fontWeight: '700' }}>Cancelar</Text>
        </Pressable>
        <Pressable
          onPress={enviar}
          disabled={estrellas === 0 || enviando}
          style={[e.botonChico, { flex: 1, borderColor: c.primario, backgroundColor: estrellas ? c.primario : c.borde }]}
        >
          {enviando ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800' }}>Publicar reseña</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function Dato({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const c = useColores();
  return (
    <View style={[e.dato, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
      <Text style={{ color: c.texto, fontWeight: '800', fontSize: 16 }}>{valor}</Text>
      <Text style={{ color: c.suave, fontSize: 11 }}>{etiqueta}</Text>
    </View>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const c = useColores();
  return (
    <View style={[e.seccion, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
      <Text style={{ color: c.texto, fontWeight: '800', fontSize: 15 }}>{titulo}</Text>
      {children}
    </View>
  );
}

const e = StyleSheet.create({
  encabezado: {
    borderWidth: 1, borderRadius: radio.grande, padding: espacio.lg,
    alignItems: 'center', gap: espacio.xs,
  },
  avatar: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  fila: { flexDirection: 'row', alignItems: 'center' },
  numeros: { flexDirection: 'row', gap: espacio.sm },
  dato: { flex: 1, borderWidth: 1, borderRadius: radio.medio, padding: espacio.sm, alignItems: 'center', gap: 2 },
  seccion: { borderWidth: 1, borderRadius: radio.medio, padding: espacio.md, gap: espacio.sm },
  resena: { borderWidth: 1, borderRadius: radio.chico, padding: espacio.sm, gap: 4 },
  botonResena: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderRadius: radio.chico, paddingVertical: 11 },
  chip: { borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10 },
  campo: { borderWidth: 1, borderRadius: radio.chico, padding: espacio.sm, minHeight: 80, textAlignVertical: 'top', fontSize: 14 },
  botonChico: { borderWidth: 1, borderRadius: radio.chico, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  barra: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderTopWidth: 1, padding: espacio.md, paddingBottom: espacio.lg,
  },
  botonWa: { flexDirection: 'row', gap: 8, justifyContent: 'center', borderRadius: radio.chico, paddingVertical: 15, alignItems: 'center' },
});
