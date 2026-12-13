import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Image, Linking, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSesion } from '../lib/auth';
import { buscarCandidatos } from '../lib/ranking';
import { Estrellas } from '../components/Tarjeta';
import { useColores, fuenteTitulo, fuenteCursiva, espacio } from '../lib/theme';
import { useUbicacion } from '../lib/ubicacion';
import { todosLosTrabajadores, contactarPorWhatsApp } from '../lib/trabajadores';
import { preguntar, leerServidor, guardarServidor, probarServidor, SERVIDOR_PREDETERMINADO, type Respuesta, type Turno, type Foto } from '../lib/asistente';

/** Un globo del chat. */
type Globo =
  | { de: 'yo'; texto: string; fotoUri?: string }
  | { de: 'chambi'; respuesta: Respuesta };

const SALUDO: Respuesta = {
  mensaje: '¡Hola! 👋 Soy el asistente con IA de Chambitas. Cuéntame qué se descompuso o mándame una foto, y te consigo a alguien de confianza cerca de ti.',
  pasos: [],
};
/** Donde se guarda la conversacion en el celular (cada cuenta tiene la suya). */
const claveChats = (correo: string) => `chambitas.chats.${correo || 'invitado'}`;

/** Una conversacion guardada en el historial. */
type Chat = { id: string; titulo: string; fecha: number; globos: Globo[]; historial: Turno[] };
const nuevoId = () => `${Date.now()}`;

const SUGERENCIAS = ['Se me gotea la llave del baño', 'Necesito mole para 50 personas', '¿Cuánto cuesta impermeabilizar?'];

export default function Asistente() {
  const c = useColores();
  const router = useRouter();
  const { bottom, top } = useSafeAreaInsets();
  const { usuario } = useSesion();
  const correo = usuario && !usuario.invitado ? usuario.correo : '';
  const { origen } = useUbicacion();
  const [globos, setGlobos] = useState<Globo[]>([{ de: 'chambi', respuesta: SALUDO }]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const historial = useRef<Turno[]>([]);
  const scroll = useRef<ScrollView>(null);

  // --- Historial de conversaciones (se guarda en el celular / navegador, una lista por cuenta).
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState(nuevoId);
  const [verHistorial, setVerHistorial] = useState(false);
  const [listo, setListo] = useState(false);

  // Al abrir: carga el historial y continua la ultima conversacion.
  useEffect(() => {
    AsyncStorage.getItem(claveChats(correo))
      .then((g) => {
        const lista: Chat[] = g ? JSON.parse(g) : [];
        setChats(lista);
        const ultima = lista[0];
        if (ultima) abrirChat(ultima);
      })
      .catch(() => {})
      .finally(() => setListo(true));
  }, [correo]);

  // Cada mensaje nuevo actualiza la conversacion actual dentro del historial.
  useEffect(() => {
    if (!listo) return;
    const primera = globos.find((g) => g.de === 'yo');
    if (!primera) return; // conversacion vacia: no se guarda
    // Las fotos no se guardan (pesan mucho); solo el texto.
    const sinFotos = globos.map((g) => (g.de === 'yo' ? { de: 'yo' as const, texto: g.texto || '(foto)' } : g));
    const titulo = (primera.de === 'yo' && primera.texto) || 'Foto';
    setChats((prev) => {
      const actual: Chat = { id: chatId, titulo: titulo.slice(0, 60), fecha: Date.now(), globos: sinFotos.slice(-60), historial: historial.current.slice(-20) };
      const lista = [actual, ...prev.filter((x) => x.id !== chatId)].slice(0, 30);
      AsyncStorage.setItem(claveChats(correo), JSON.stringify(lista)).catch(() => {});
      return lista;
    });
  }, [globos, listo, correo]);

  function abrirChat(ch: Chat) {
    setChatId(ch.id);
    historial.current = ch.historial ?? [];
    setGlobos(ch.globos?.length ? ch.globos : [{ de: 'chambi', respuesta: SALUDO }]);
    setVerHistorial(false);
  }

  const nuevaConversacion = () => {
    setChatId(nuevoId());
    historial.current = [];
    setGlobos([{ de: 'chambi', respuesta: SALUDO }]);
    setVerHistorial(false);
  };

  const borrarChat = (id: string) => {
    setChats((prev) => {
      const lista = prev.filter((x) => x.id !== id);
      AsyncStorage.setItem(claveChats(correo), JSON.stringify(lista)).catch(() => {});
      return lista;
    });
    if (id === chatId) nuevaConversacion();
  };

  // --- Ajuste: a que servidor de IA le pregunta la app (para el tunel)
  const [ajustes, setAjustes] = useState(false);
  const [direccion, setDireccion] = useState('');
  const [estadoServidor, setEstadoServidor] = useState('');
  useEffect(() => {
    leerServidor().then((d) => setDireccion(d === SERVIDOR_PREDETERMINADO ? '' : d));
  }, []);

  async function probarYGuardar() {
    setEstadoServidor('Probando…');
    try {
      const modelo = await probarServidor(direccion);
      await guardarServidor(direccion);
      setEstadoServidor(`✅ Conectado. Modelo: ${modelo}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setEstadoServidor(`❌ No contesta. ${/abort/i.test(msg) ? 'Tardó demasiado.' : msg.includes('Ollama') ? msg : 'Revisa la dirección y que el túnel siga prendido.'}`);
    }
  }

  async function enviar(t: string, foto?: Foto, fotoUri?: string) {
    if ((!t.trim() && !foto) || pensando) return;
    setTexto('');
    setGlobos((g) => [...g, { de: 'yo', texto: t.trim(), fotoUri }]);
    setPensando(true);
    try {
      const r = await preguntar(t.trim(), historial.current, origen, foto);
      historial.current.push({ role: 'user', content: t.trim() || '(mandé una foto)' }, { role: 'assistant', content: r.mensaje });
      setGlobos((g) => [...g, { de: 'chambi', respuesta: r }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      const aviso = /fetch|network|abort/i.test(msg)
        ? 'No me pude conectar con la IA 😕 Revisa que el servidor y el túnel estén prendidos, o cambia la dirección en el engrane ⚙️ de arriba.'
        : msg || 'No me pude conectar, intenta otra vez.';
      setGlobos((g) => [...g, { de: 'chambi', respuesta: { mensaje: aviso, pasos: [] } }]);
    } finally {
      setPensando(false);
    }
  }

  async function mandarFoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.5 });
    const img = r.canceled ? null : r.assets[0];
    if (!img?.base64) return;
    const tipo = img.mimeType === 'image/png' || img.mimeType === 'image/webp' ? img.mimeType : 'image/jpeg';
    enviar(texto, { base64: img.base64, tipo }, img.uri);
  }

  // Botones para lo que recomendo la IA: ver perfil, WhatsApp y ver todos.
  function Acciones({ r }: { r: Respuesta }) {
    const t = r.trabajador_id ? todosLosTrabajadores().find((x) => x.id === r.trabajador_id) : undefined;
    if (!t && !r.oficio) return null;
    // Otras opciones del mismo oficio, con nuestro ranking (sin repetir al recomendado).
    const todos = r.oficio ? buscarCandidatos(todosLosTrabajadores(), { oficio: r.oficio, origen, limite: 50 }) : [];
    const otros = todos.filter((x) => x.trabajador.id !== t?.id).slice(0, 3);
    const total = todos.length;
    return (
      <View style={{ gap: 8, marginTop: 2 }}>
        {t && (
          <Pressable onPress={() => router.push(`/trabajador/${t.id}`)} style={[e.accion, { backgroundColor: c.primario }]}>
            <MaterialCommunityIcons name="account" size={18} color={c.fondo} />
            <Text style={{ color: c.fondo, fontWeight: '700', fontSize: 14 }}>Ver perfil de {t.nombre.split(' ')[0]}</Text>
          </Pressable>
        )}
        {t && (
          <Pressable
            onPress={async () => Linking.openURL(await contactarPorWhatsApp(t, correo, r.mensaje_whatsapp || 'Hola, te encontré en Chambitas.'))}
            style={[e.accion, { backgroundColor: '#25D366' }]}
          >
            <MaterialCommunityIcons name="whatsapp" size={18} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Escribirle por WhatsApp</Text>
          </Pressable>
        )}
        {otros.length > 0 && (
          <View style={{ gap: 6, marginTop: 4 }}>
            <Text style={{ color: c.suave, fontSize: 12, fontWeight: '700' }}>{t ? 'Otras opciones parecidas' : 'Opciones cerca de ti'}</Text>
            {otros.map((o) => (
              <Pressable key={o.trabajador.id} onPress={() => router.push(`/trabajador/${o.trabajador.id}`)} style={[e.opcion, { borderColor: c.borde }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: c.texto, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{o.trabajador.nombre}</Text>
                  <View style={[e.fila, { gap: 6 }]}>
                    <Estrellas valor={o.trabajador.calificacion} tam={11} />
                    <Text style={{ color: c.suave, fontSize: 11 }}>{o.distanciaKm.toFixed(1)} km{o.trabajador.precioDesde ? ` · desde $${o.trabajador.precioDesde}` : ''}</Text>
                  </View>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={c.suave} />
              </Pressable>
            ))}
          </View>
        )}
        {r.oficio && total > 1 && (
          <Pressable
            onPress={() => router.push({ pathname: '/resultados', params: { oficio: r.oficio!, vista: 'lista' } })}
            style={[e.accion, { backgroundColor: c.oro }]}
          >
            <MaterialCommunityIcons name="account-multiple" size={18} color={c.fondo} />
            <Text style={{ color: c.fondo, fontWeight: '800', fontSize: 14 }}>Ver todas las opciones ({total})</Text>
          </Pressable>
        )}
        {r.oficio && (
          <Pressable onPress={() => router.push({ pathname: '/resultados', params: { oficio: r.oficio!, vista: 'mapa' } })} style={[e.accion, { borderWidth: 1, borderColor: c.borde }]}>
            <MaterialCommunityIcons name="map-marker-radius" size={18} color={c.oro} />
            <Text style={{ color: c.texto, fontWeight: '600', fontSize: 14 }}>Ver todos en el mapa</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.fondo }} behavior="padding" keyboardVerticalOffset={top + 56}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={[e.fila, { gap: 4 }]}>
              <Pressable onPress={() => setVerHistorial((v) => !v)} style={{ padding: 6 }} hitSlop={6}>
                <MaterialCommunityIcons name="history" size={24} color={verHistorial ? c.oro : c.suave} />
              </Pressable>
              <Pressable onPress={nuevaConversacion} style={{ padding: 6 }} hitSlop={6}>
                <MaterialCommunityIcons name="chat-plus-outline" size={24} color={c.suave} />
              </Pressable>
              <Pressable onPress={() => setAjustes((a) => !a)} style={{ padding: 6 }} hitSlop={6}>
                <MaterialCommunityIcons name="cog-outline" size={24} color={ajustes ? c.oro : c.suave} />
              </Pressable>
            </View>
          ),
        }}
      />

      {verHistorial && (
        <View style={[e.ajustes, { backgroundColor: c.tarjeta, borderColor: c.borde, maxHeight: 340 }]}>
          <View style={[e.fila, { justifyContent: 'space-between' }]}>
            <Text style={{ color: c.texto, fontWeight: '800', fontSize: 15 }}>Tus conversaciones</Text>
            <Pressable onPress={nuevaConversacion} style={[e.fila, { gap: 4 }]} hitSlop={6}>
              <MaterialCommunityIcons name="plus" size={16} color={c.primario} />
              <Text style={{ color: c.primario, fontWeight: '700', fontSize: 13 }}>Nueva</Text>
            </Pressable>
          </View>
          {chats.length === 0 ? (
            <Text style={{ color: c.suave, fontSize: 13 }}>Todavía no tienes conversaciones guardadas.</Text>
          ) : (
            <ScrollView style={{ flexGrow: 0 }}>
              {chats.map((ch) => (
                <View key={ch.id} style={[e.fila, e.chat, { borderColor: c.borde, backgroundColor: ch.id === chatId ? c.primarioSuave : 'transparent' }]}>
                  <Pressable onPress={() => abrirChat(ch)} style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: c.texto, fontWeight: '600', fontSize: 14 }} numberOfLines={1}>{ch.titulo}</Text>
                    <Text style={{ color: c.suave, fontSize: 11 }}>
                      {new Date(ch.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · {ch.globos.filter((g) => g.de === 'yo').length} mensajes
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => borrarChat(ch.id)} hitSlop={8} style={{ padding: 4 }}>
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={c.suave} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {ajustes && (
        <View style={[e.ajustes, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
          <Text style={{ color: c.texto, fontWeight: '700' }}>Servidor de IA</Text>
          <Text style={{ color: c.suave, fontSize: 12 }}>
            La app ya trae la dirección del servidor. Solo pega otra aquí si te lo pide el equipo; déjalo vacío para usar la de siempre.
          </Text>
          <TextInput
            value={direccion}
            onChangeText={setDireccion}
            placeholder={SERVIDOR_PREDETERMINADO}
            placeholderTextColor={c.suave}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[e.campo, { color: c.texto, borderColor: c.borde }]}
          />
          <Pressable onPress={probarYGuardar} style={[e.accion, { backgroundColor: c.primario }]}>
            <MaterialCommunityIcons name="lan-connect" size={18} color={c.fondo} />
            <Text style={{ color: c.fondo, fontWeight: '700' }}>Probar y guardar</Text>
          </Pressable>
          {!!estadoServidor && <Text style={{ color: c.texto, fontSize: 13 }}>{estadoServidor}</Text>}
        </View>
      )}

      <ScrollView
        ref={scroll}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: espacio.md, gap: 12, paddingBottom: 20 }}
      >
        {globos.map((g, i) =>
          g.de === 'yo' ? (
            <View key={i} style={[e.globo, e.mio, { backgroundColor: c.primarioSuave }]}>
              {g.fotoUri && <Image source={{ uri: g.fotoUri }} style={e.foto} />}
              {!!g.texto && <Text style={{ color: c.texto, fontSize: 15, lineHeight: 21 }}>{g.texto}</Text>}
            </View>
          ) : (
            <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <LinearGradient colors={['#F0B73F', '#F0754C', '#7A2A12']} style={e.avatar}>
                <MaterialCommunityIcons name="creation" size={16} color="#fff" />
              </LinearGradient>
              <View style={[e.globo, { backgroundColor: c.cristal, borderColor: c.borde, borderWidth: 1, flexShrink: 1 }]}>
                {/* Lo que hizo la IA para contestar */}
                {g.respuesta.pasos.map((p) => (
                  <View key={p} style={e.paso}>
                    <MaterialCommunityIcons name="check-circle" size={14} color={c.jade} />
                    <Text style={{ color: c.suave, fontSize: 12 }}>{p}</Text>
                  </View>
                ))}
                <Text style={{ color: c.texto, fontSize: 15, lineHeight: 22 }}>{g.respuesta.mensaje}</Text>
                <Acciones r={g.respuesta} />
              </View>
            </View>
          ),
        )}

        {pensando && (
          <View style={[e.fila, { gap: 8, marginLeft: 40 }]}>
            <ActivityIndicator size="small" color={c.oro} />
            <Text style={{ color: c.suave, fontFamily: fuenteCursiva, fontSize: 13 }}>Pensando…</Text>
          </View>
        )}

        {/* Sugerencias solo al principio */}
        {globos.length === 1 && (
          <View style={{ gap: 8, marginTop: 6 }}>
            {SUGERENCIAS.map((s) => (
              <Pressable key={s} onPress={() => enviar(s)} style={[e.sugerencia, { borderColor: c.borde }]}>
                <Text style={{ color: c.suave, fontFamily: fuenteCursiva, fontSize: 14 }}>“{s}”</Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[e.fila, e.barra, { marginBottom: Math.max(bottom, 6) + 4, backgroundColor: c.cristal, borderColor: c.borde }]}>
        <Pressable onPress={mandarFoto} style={e.icono}>
          <MaterialCommunityIcons name="camera-outline" size={24} color={c.oro} />
        </Pressable>
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Escribe tu problema…"
          placeholderTextColor={c.suave}
          style={{ flex: 1, color: c.texto, fontSize: 15, paddingVertical: 10 }}
          onSubmitEditing={() => enviar(texto)}
          returnKeyType="send"
        />
        <Pressable onPress={() => enviar(texto)} style={[e.icono, { backgroundColor: c.primario, opacity: pensando ? 0.5 : 1 }]}>
          <MaterialCommunityIcons name="send" size={20} color={c.fondo} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center' },
  globo: { borderRadius: 20, padding: 12, gap: 8, maxWidth: '86%' },
  mio: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  foto: { width: 200, height: 150, borderRadius: 14 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  accion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 14, marginTop: 2 },
  sugerencia: { borderWidth: 1, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14, alignSelf: 'flex-start' },
  barra: { marginHorizontal: 12, borderWidth: 1, borderRadius: 999, paddingHorizontal: 6, gap: 6 },
  ajustes: { margin: 12, marginBottom: 0, borderWidth: 1, borderRadius: 18, padding: 14, gap: 8 },
  campo: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  chat: { gap: 8, borderBottomWidth: 1, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 10 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12 },
  icono: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
