import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert,
  KeyboardAvoidingView, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { avisar } from '../lib/aviso';
import { useColores, radio, espacio, fuenteTitulo } from '../lib/theme';
import { OFICIOS } from '../lib/oficios';
import { publicarTrabajador, miPerfilTrabajador, cargarTrabajadores, todosLosTrabajadores } from '../lib/trabajadores';
import { useSesion } from '../lib/auth';
import {
  sugerirLugares, lugarActual, coloniasDeCP, ubicarColoniaCP, ubicarTexto, textoLugar, type Lugar,
} from '../lib/colonias';

/**
 * Publicar o EDITAR el perfil del trabajador.
 * Una cuenta de Google = un solo perfil: si ya tiene uno, esta pantalla lo edita.
 */
export default function Alta() {
  const c = useColores();
  const router = useRouter();
  const arriba = useSafeAreaInsets().top;
  const { usuario, entrarConGoogle } = useSesion();
  const correo = usuario && !usuario.invitado ? usuario.correo : '';

  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(usuario?.invitado ? '' : usuario?.nombre ?? '');
  const [telefono, setTelefono] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [radioKm, setRadioKm] = useState('15');
  const [precio, setPrecio] = useState('');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);

  // Ubicacion
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [cp, setCp] = useState('');
  const [coloniasCp, setColoniasCp] = useState<string[]>([]);
  const [buscandoCp, setBuscandoCp] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [ubicando, setUbicando] = useState(false);

  // Si ya tiene perfil, lo cargamos para editarlo.
  useEffect(() => {
    if (!correo) { setCargando(false); return; }
    miPerfilTrabajador(correo)
      .then((p) => {
        if (!p) return;
        setEditando(true);
        setNombre(p.nombre); setTelefono(p.telefono); setDescripcion(p.descripcion);
        setRadioKm(String(p.radioKm)); setElegidos(p.oficios);
        setLugar({ colonia: p.colonia, municipio: p.municipio, lat: p.lat, lng: p.lng });
        // El precio viene en la lista de trabajadores
        cargarTrabajadores().then(() => {
          const yo = todosLosTrabajadores().find((x) => x.id === p.id);
          if (yo?.precioDesde != null) setPrecio(String(yo.precioDesde));
        });
      })
      .catch(() => {})
      .finally(() => setCargando(false));
  }, [correo]);

  // Codigo postal: al llegar a 5 numeros, buscamos sus colonias.
  useEffect(() => {
    setColoniasCp([]);
    if (cp.length !== 5) return;
    setBuscandoCp(true);
    coloniasDeCP(cp).then(setColoniasCp).finally(() => setBuscandoCp(false));
  }, [cp]);

  const alternar = (slug: string) =>
    setElegidos((prev) => (prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug]));

  const usarMiUbicacion = async () => {
    setUbicando(true);
    try {
      setLugar(await lugarActual());
    } catch (err) {
      avisar('No se pudo', err instanceof Error ? err.message : 'Intenta con tu código postal.');
    } finally {
      setUbicando(false);
    }
  };

  const elegirDeCp = async (colonia: string) => {
    setUbicando(true);
    try {
      setLugar(await ubicarColoniaCP(colonia, cp));
      setCp(''); setColoniasCp([]);
    } finally {
      setUbicando(false);
    }
  };

  const elegirDeLista = (l: Lugar) => { setLugar(l); setBusqueda(''); };

  const usarLoEscrito = async () => {
    const [col, ...mun] = busqueda.split(',').map((s) => s.trim());
    setUbicando(true);
    const pos = await ubicarTexto(col, mun.join(', '));
    setUbicando(false);
    if (!pos) return avisar('No la encontramos', 'Intenta con tu código postal o con "Usar mi ubicación".');
    setLugar({ colonia: col, municipio: mun.join(', ') || 'Oaxaca de Juárez', ...pos });
    setBusqueda('');
  };

  const completo =
    nombre.trim().length > 2 &&
    telefono.replace(/\D/g, '').length === 10 &&
    !!lugar &&
    elegidos.length > 0;

  const guardar = async () => {
    if (!lugar) return;
    setEnviando(true);
    try {
      const id = await publicarTrabajador({
        correo, nombre, telefono, colonia: lugar.colonia, municipio: lugar.municipio, descripcion,
        radioKm: Number(radioKm) || 15, oficios: elegidos, ubicacion: { lat: lugar.lat, lng: lugar.lng },
        precioDesde: precio ? Number(precio) : null,
      });
      avisar(
        editando ? 'Cambios guardados ✅' : '¡Listo, ya estás publicado! 🎉',
        editando
          ? 'Tu perfil ya se actualizó.'
          : 'Ya apareces en las búsquedas, en el mapa y en las recomendaciones de la IA.',
        [{ text: 'Ver mi perfil', onPress: () => router.replace(`/trabajador/${id}`) }],
      );
      setEditando(true);
    } catch (err) {
      avisar('No se pudo guardar', err instanceof Error ? err.message : 'Revisa tu internet e inténtalo otra vez.');
    } finally {
      setEnviando(false);
    }
  };

  // Sin cuenta de Google no se puede: asi cada perfil es de una persona real y unica.
  if (!correo) {
    return (
      <View style={[e.centro, { backgroundColor: c.fondo }]}>
        <MaterialCommunityIcons name="account-lock-outline" size={48} color={c.primario} />
        <Text style={{ color: c.texto, fontSize: 19, fontWeight: '800', textAlign: 'center' }}>
          Entra con Google para publicar tu perfil
        </Text>
        <Text style={{ color: c.suave, fontSize: 14, textAlign: 'center', lineHeight: 21 }}>
          Así cada perfil es de una persona real, nadie puede registrarse dos veces y tú puedes editarlo cuando quieras.
        </Text>
        <Pressable onPress={entrarConGoogle} style={[e.boton, { backgroundColor: c.primario, alignSelf: 'stretch' }]}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Entrar con Google</Text>
        </Pressable>
      </View>
    );
  }

  if (cargando) {
    return (
      <View style={[e.centro, { backgroundColor: c.fondo }]}>
        <ActivityIndicator size="large" color={c.primario} />
      </View>
    );
  }

  const sugeridos = sugerirLugares(busqueda);

  return (
    // "padding" en Android tambien: asi el teclado empuja el formulario y no tapa lo que escribes.
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={arriba + 56}>
      <Stack.Screen options={{ title: editando ? 'Editar mi perfil' : 'Publicar mi perfil' }} />
      <ScrollView
        contentContainerStyle={{ padding: espacio.md, gap: espacio.md, paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 4 }}>
          <Text style={{ color: c.texto, fontSize: 21, fontFamily: fuenteTitulo }}>
            {editando ? 'Tu perfil de trabajo' : 'Que la gente te encuentre'}
          </Text>
          <Text style={{ color: c.suave, fontSize: 14, lineHeight: 20 }}>
            {editando
              ? 'Cambia lo que necesites y dale Guardar cambios.'
              : 'Darte de alta es gratis y no te cobramos comisión por tus trabajos.'}
          </Text>
        </View>

        <Campo etiqueta="Tu nombre" valor={nombre} alCambiar={setNombre} placeholder="Ej. Rubén Martínez" />

        <Campo
          etiqueta="WhatsApp (10 números)"
          valor={telefono}
          alCambiar={(t) => setTelefono(t.replace(/\D/g, '').slice(0, 10))}
          placeholder="9511234567"
          teclado="phone-pad"
          ayuda="Aquí te van a escribir los clientes. Un número solo puede tener un perfil."
        />

        <View style={{ gap: espacio.xs }}>
          <Text style={[e.etiqueta, { color: c.texto }]}>¿Qué sabes hacer?</Text>
          <Text style={{ color: c.suave, fontSize: 12 }}>
            Puedes elegir varios{elegidos.length ? ` · llevas ${elegidos.length}` : ''}.
          </Text>
          <View style={e.chips}>
            {OFICIOS.map((o) => {
              const activo = elegidos.includes(o.slug);
              return (
                <Pressable
                  key={o.slug}
                  onPress={() => alternar(o.slug)}
                  style={[e.chip, { backgroundColor: activo ? c.primario : c.tarjeta, borderColor: activo ? c.primario : c.borde }]}
                >
                  <MaterialCommunityIcons name={activo ? 'check' : o.icono} size={16} color={activo ? '#fff' : c.primario} />
                  <Text style={{ color: activo ? '#fff' : c.texto, fontSize: 12, fontWeight: '600' }}>{o.nombre}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ---------- Ubicacion ---------- */}
        <View style={[e.caja, { borderColor: c.borde, backgroundColor: c.tarjeta }]}>
          <Text style={[e.etiqueta, { color: c.texto }]}>¿Dónde trabajas?</Text>
          <Text style={{ color: c.suave, fontSize: 12 }}>
            Solo la colonia, nunca tu domicilio exacto. Así calculamos qué tan cerca estás de cada cliente.
          </Text>

          {lugar && (
            <View style={[e.elegido, { borderColor: c.jade, backgroundColor: c.jadeSuave }]}>
              <MaterialCommunityIcons name="map-marker-check" size={20} color={c.jade} />
              <Text style={{ color: c.texto, fontWeight: '700', flex: 1 }}>{textoLugar(lugar)}</Text>
              <Pressable onPress={() => setLugar(null)} hitSlop={8}>
                <Text style={{ color: c.primario, fontWeight: '700', fontSize: 12 }}>Cambiar</Text>
              </Pressable>
            </View>
          )}

          {!lugar && (
            <>
              <Pressable onPress={usarMiUbicacion} disabled={ubicando} style={[e.boton, { backgroundColor: c.jade, marginTop: 0 }]}>
                {ubicando ? <ActivityIndicator color="#fff" /> : (
                  <View style={e.fila}>
                    <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: '800' }}>Usar mi ubicación actual</Text>
                  </View>
                )}
              </Pressable>

              <Text style={{ color: c.suave, fontSize: 12, textAlign: 'center' }}>o escribe tu código postal</Text>
              <TextInput
                value={cp}
                onChangeText={(t) => setCp(t.replace(/\D/g, '').slice(0, 5))}
                placeholder="Ej. 68000"
                placeholderTextColor={c.suave}
                keyboardType="number-pad"
                style={[e.input, { color: c.texto, backgroundColor: c.fondo, borderColor: c.borde }]}
              />
              {buscandoCp && <ActivityIndicator color={c.primario} />}
              {cp.length === 5 && !buscandoCp && coloniasCp.length === 0 && (
                <Text style={{ color: c.suave, fontSize: 12 }}>No encontramos ese código postal. Revisa los números.</Text>
              )}
              {coloniasCp.length > 0 && (
                <View style={{ gap: 6 }}>
                  <Text style={{ color: c.texto, fontSize: 13, fontWeight: '700' }}>Elige tu colonia:</Text>
                  <View style={e.chips}>
                    {coloniasCp.map((col) => (
                      <Pressable key={col} onPress={() => elegirDeCp(col)} style={[e.chip, { borderColor: c.borde, backgroundColor: c.fondo }]}>
                        <Text style={{ color: c.texto, fontSize: 12 }}>{col}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              <Text style={{ color: c.suave, fontSize: 12, textAlign: 'center' }}>o busca tu colonia o municipio</Text>
              <TextInput
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Ej. Reforma, Xoxocotlán…"
                placeholderTextColor={c.suave}
                style={[e.input, { color: c.texto, backgroundColor: c.fondo, borderColor: c.borde }]}
              />
              {sugeridos.map((l) => (
                <Pressable key={textoLugar(l)} onPress={() => elegirDeLista(l)} style={[e.sugerido, { borderColor: c.borde }]}>
                  <MaterialCommunityIcons name="map-marker-outline" size={16} color={c.primario} />
                  <Text style={{ color: c.texto, fontSize: 13 }}>{textoLugar(l)}</Text>
                </Pressable>
              ))}
              {busqueda.trim().length > 3 && sugeridos.length === 0 && (
                <Pressable onPress={usarLoEscrito} style={[e.sugerido, { borderColor: c.borde }]}>
                  <MaterialCommunityIcons name="magnify" size={16} color={c.primario} />
                  <Text style={{ color: c.texto, fontSize: 13 }}>Buscar “{busqueda.trim()}” en el mapa</Text>
                </Pressable>
              )}
            </>
          )}
        </View>

        <Campo
          etiqueta="Hasta cuántos km te trasladas"
          valor={radioKm}
          alCambiar={(t) => setRadioKm(t.replace(/\D/g, '').slice(0, 3))}
          placeholder="15"
          teclado="number-pad"
          ayuda="Así no te marcan de lugares a los que no llegas."
        />

        <Campo
          etiqueta="¿Desde cuánto cobras? (opcional)"
          valor={precio}
          alCambiar={(t) => setPrecio(t.replace(/\D/g, '').slice(0, 6))}
          placeholder="Ej. 350"
          teclado="number-pad"
          ayuda={precio
            ? `Los clientes verán: "desde $${precio}". El precio final lo acuerdan por WhatsApp.`
            : 'Si lo dejas vacío, aparece como "precio a convenir".'}
        />

        <Campo
          etiqueta="Cuéntanos de tu trabajo"
          valor={descripcion}
          alCambiar={setDescripcion}
          placeholder="Ej. Fugas, tinacos y calentadores. 14 años de oficio, doy garantía."
          multilinea
          ayuda="Entre más claro, más te recomienda la IA cuando alguien describe ese problema."
        />

        <Pressable
          onPress={guardar}
          disabled={!completo || enviando}
          style={({ pressed }) => [e.boton, { backgroundColor: completo ? c.primario : c.borde, opacity: pressed ? 0.85 : 1 }]}
        >
          {enviando ? <ActivityIndicator color="#fff" /> : (
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>
              {editando ? 'Guardar cambios' : 'Publicar mi perfil gratis'}
            </Text>
          )}
        </Pressable>
        {!completo && (
          <Text style={{ color: c.suave, fontSize: 12, textAlign: 'center' }}>
            Falta: {[
              nombre.trim().length <= 2 && 'nombre',
              telefono.length !== 10 && 'WhatsApp de 10 números',
              !elegidos.length && 'al menos un oficio',
              !lugar && 'tu colonia',
            ].filter(Boolean).join(', ')}
          </Text>
        )}

        <Pressable onPress={() => router.push('/planes')}>
          <Text style={{ color: c.primario, fontSize: 13, textAlign: 'center', fontWeight: '700' }}>
            Ver los planes de pago
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Campo({
  etiqueta, valor, alCambiar, placeholder, ayuda, multilinea, teclado,
}: {
  etiqueta: string; valor: string; alCambiar: (s: string) => void;
  placeholder: string; ayuda?: string; multilinea?: boolean; teclado?: 'phone-pad' | 'number-pad';
}) {
  const c = useColores();
  return (
    <View style={{ gap: espacio.xs }}>
      <Text style={[e.etiqueta, { color: c.texto }]}>{etiqueta}</Text>
      <TextInput
        value={valor}
        onChangeText={alCambiar}
        placeholder={placeholder}
        placeholderTextColor={c.suave}
        keyboardType={teclado}
        multiline={multilinea}
        style={[
          e.input,
          {
            color: c.texto, backgroundColor: c.tarjeta, borderColor: c.borde,
            minHeight: multilinea ? 88 : 46,
            textAlignVertical: multilinea ? 'top' : 'center',
          },
        ]}
      />
      {ayuda ? <Text style={{ color: c.suave, fontSize: 11 }}>{ayuda}</Text> : null}
    </View>
  );
}

const e = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espacio.lg, gap: espacio.md },
  etiqueta: { fontSize: 14, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: radio.chico, paddingHorizontal: espacio.sm, paddingVertical: 10, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.xs },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  caja: { borderWidth: 1, borderRadius: radio.medio, padding: espacio.md, gap: espacio.sm },
  elegido: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radio.chico, padding: espacio.sm },
  sugerido: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radio.chico, paddingVertical: 10, paddingHorizontal: 12 },
  boton: { borderRadius: radio.chico, paddingVertical: 15, alignItems: 'center', marginTop: espacio.sm },
});
