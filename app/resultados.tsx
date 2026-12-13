import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useColores, radio, espacio } from '../lib/theme';
import { useUbicacion } from '../lib/ubicacion';
import { buscar } from '../lib/ia';
import { useTrabajadores } from '../lib/trabajadores';
import { buscarCandidatos, marcarPatrocinado } from '../lib/ranking';
import { nombreOficio } from '../lib/oficios';
import { TarjetaTrabajador } from '../components/Tarjeta';
import { useSesion } from '../lib/auth';
import { registrarBusqueda } from '../lib/registro';
import { MapaResultados } from '../components/mapa/MapaResultados';
import type { ResultadoBusqueda } from '../lib/tipos';

export default function Resultados() {
  const c = useColores();
  const router = useRouter();
  const { q, oficio, vista: vistaInicial } = useLocalSearchParams<{ q?: string; oficio?: string; vista?: string }>();
  const { usuario } = useSesion();
  const { origen, esReal, cargando: cargandoGps } = useUbicacion();
  const trabajadores = useTrabajadores();
  const [vista, setVista] = useState<'lista' | 'mapa'>(vistaInicial === 'mapa' ? 'mapa' : 'lista');

  const [datos, setDatos] = useState<ResultadoBusqueda | null>(null);
  const guardada = useRef<string | null>(null); // la busqueda ya guardada en el historial
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cargandoGps) return;
    let vivo = true;

    (async () => {
      try {
        // Por oficio (o sin nada: todos los cercanos) no hace falta IA, es un
        // filtro directo. No gastamos una llamada al modelo en algo que la base resuelve sola.
        if (!q) {
          const cands = buscarCandidatos(trabajadores, { oficio: oficio ?? null, origen, limite: 20 });
          const patro = marcarPatrocinado(cands);
          if (!vivo) return;
          setDatos({
            interpretacion: {
              oficio: oficio ?? null, tipoTrabajo: oficio ? nombreOficio(oficio) : 'Todos', urgencia: 'esta_semana',
              presupuesto: 'no_dijo', resumen: oficio ? `${nombreOficio(oficio)} cerca de ti.` : 'Trabajadores cerca de ti.',
            },
            sugerencias: cands.map((x) => ({
              trabajador: x.trabajador,
              distanciaKm: x.distanciaKm,
              razon: '',
              patrocinado: x.trabajador.id === patro,
            })),
            modoLocal: true,
          });
          return;
        }

        const r = await buscar(q ?? '', origen);
        if (!vivo) return;
        setDatos(r);
        // Queda en el historial (una vez, aunque se recalcule al moverse).
        if (guardada.current !== q) {
          guardada.current = q ?? null;
          registrarBusqueda(usuario?.invitado ? null : usuario?.id ?? null, q ?? '', r);
        }
      } catch (err) {
        if (vivo) setError('No pudimos buscar ahorita. Revisa tu conexión.');
      }
    })();

    return () => { vivo = false; };
  }, [q, oficio, origen.lat, origen.lng, cargandoGps, trabajadores]);

  if (error) {
    return (
      <Centro>
        <Text style={{ color: c.texto, textAlign: 'center' }}>{error}</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: c.primario, fontWeight: '700', marginTop: 12 }}>Volver</Text>
        </Pressable>
      </Centro>
    );
  }

  if (!datos) {
    return (
      <Centro>
        <ActivityIndicator size="large" color={c.primario} />
        <Text style={{ color: c.suave, marginTop: 12, textAlign: 'center' }}>
          Entendiendo lo que necesitas...
        </Text>
      </Centro>
    );
  }

  const { interpretacion: nec, sugerencias, modoLocal } = datos;

  return (
    <>
      <Stack.Screen options={{ title: nec.oficio ? nombreOficio(nec.oficio) : 'Resultados' }} />
      <ScrollView contentContainerStyle={{ padding: espacio.md, gap: espacio.md }}>

        {/* Lo que la IA entendio, a la vista. Si le erro, la persona
            se da cuenta al instante en vez de creer que no hay nadie. */}
        <View style={[e.lectura, { backgroundColor: c.primarioSuave }]}>
          <Text style={{ color: c.primario, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>
            ENTENDIMOS ESTO
          </Text>
          <Text style={{ color: c.texto, fontSize: 15, fontWeight: '600', lineHeight: 21 }}>
            {nec.resumen}
          </Text>
          <View style={e.fila}>
            {nec.urgencia === 'hoy' && <Etiqueta texto="Para hoy" />}
            {nec.presupuesto === 'bajo' && <Etiqueta texto="Económico" />}
            {nec.oficio && <Etiqueta texto={nombreOficio(nec.oficio)} />}
          </View>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: c.primario, fontSize: 12, fontWeight: '700' }}>
              {'¿'}No es eso? Descríbelo de otra forma
            </Text>
          </Pressable>
        </View>

        {sugerencias.length === 0 ? (
          <View style={{ gap: espacio.sm, paddingVertical: espacio.xl }}>
            <Text style={{ color: c.texto, fontWeight: '700', textAlign: 'center' }}>
              Todavía no hay nadie de ese oficio por tu zona.
            </Text>
            <Text style={{ color: c.suave, fontSize: 13, textAlign: 'center' }}>
              Chambitas apenas está creciendo en Oaxaca.{'\n'}
              {'¿'}Conoces a alguien? Invítalo a darse de alta.
            </Text>
          </View>
        ) : (
          <>
            <Text style={{ color: c.suave, fontSize: 13 }}>
              {sugerencias.length} {sugerencias.length === 1 ? 'persona' : 'personas'} que te pueden ayudar,
              de la que más te conviene a la que menos.
            </Text>

            {/* Mismos resultados, dos formas de verlos. La lista sigue
                siendo la principal: ordena por lo que mas te conviene. */}
            <View style={[e.selector, { backgroundColor: c.tarjeta, borderColor: c.borde }]}>
              {(['lista', 'mapa'] as const).map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setVista(v)}
                  style={[e.opcion, vista === v && { backgroundColor: c.toldo }]}
                >
                  <Text style={{ color: vista === v ? '#fff' : c.texto, fontWeight: '700', fontSize: 13 }}>
                    {v === 'lista' ? 'Lista' : 'Mapa'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {vista === 'mapa' ? (
              <MapaResultados
                sugerencias={sugerencias}
                origen={origen}
                origenEsReal={esReal}
                onAbrirPerfil={(id) => router.push(`/trabajador/${id}`)}
              />
            ) : (
              sugerencias.map((s) => (
                <TarjetaTrabajador
                  key={s.trabajador.id}
                  trabajador={s.trabajador}
                  distanciaKm={s.distanciaKm}
                  razon={s.razon}
                  patrocinado={s.patrocinado}
                  onPress={() => router.push(`/trabajador/${s.trabajador.id}`)}
                />
              ))
            )}
          </>
        )}

        {modoLocal && (
          <Text style={{ color: c.suave, fontSize: 11, textAlign: 'center' }}>
            Búsqueda rápida por palabras clave.
          </Text>
        )}
      </ScrollView>
    </>
  );
}

function Etiqueta({ texto }: { texto: string }) {
  const c = useColores();
  return (
    <View style={{ backgroundColor: c.tarjeta, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 }}>
      <Text style={{ color: c.texto, fontSize: 11, fontWeight: '700' }}>{texto}</Text>
    </View>
  );
}

function Centro({ children }: { children: React.ReactNode }) {
  const c = useColores();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: espacio.lg, backgroundColor: c.fondo }}>
      {children}
    </View>
  );
}

const e = StyleSheet.create({
  lectura: { padding: espacio.md, borderRadius: radio.medio, gap: espacio.xs },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  selector: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 3 },
  opcion: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999 },
});
