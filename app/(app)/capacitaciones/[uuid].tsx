import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { capacitacionApi, type CapacitacionDetalle, type Calificacion, type Respuesta, type ResultadoRespuestas } from '@/api/capacitacion.api';
import { Button } from '@/components/Button';
import { CapturaRostroModal } from '@/components/CapturaRostroModal';
import { FirmaTrazos, type FirmaTrazosValor } from '@/components/FirmaTrazos';
import { CompletarDatosModal } from '@/components/CompletarDatosModal';
import type { DatoFicha, DatosFicha } from '@/api/capacitacion.api';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { obtenerDescriptor } from '@/face/motor';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const fechaCorta = (iso: string) => String(iso).slice(0, 10).split('-').reverse().join('/');
const textoCalificacion = (c?: Calificacion | null) => (c ? `${c.aciertos} de ${c.total} correctas · ${c.porcentaje} %` : '');
// Resumen de aciertos y fallos para mostrar al responder.
const textoResultado = (r?: Partial<ResultadoRespuestas>) => {
  const calificadas = (r?.detalle || []).filter((d) => d.correcta !== null);
  if (!calificadas.length) return '';
  const lineas = calificadas.map((d) => (d.correcta ? `✓ ${d.pregunta}` : `✗ ${d.pregunta}\n   Correcta: ${d.respuestaCorrecta}`));
  return `\n\nCalificación: ${textoCalificacion(r?.calificacion)}\n\n${lineas.join('\n')}`;
};
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });

// Detalle de una capacitación. Invitado: datos, enlaces y preguntas para marcar su asistencia (cuando está habilitada).
// Quien la programó: habilitar / cerrar la marcación y registrar con reconocimiento facial a los invitados sin usuario.
export default function CapacitacionScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const insets = useSafeAreaInsets();
  const [cap, setCap] = useState<CapacitacionDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [camara, setCamara] = useState(false);
  const [resultado, setResultado] = useState<{ texto: string; ok: boolean } | null>(null);
  // Firma del capacitador: `cerrarLuego` = se pidió al cerrar (al guardarla se cierra).
  const [firma, setFirma] = useState<{ cerrarLuego: boolean } | null>(null);
  // Marcación en espera porque a la ficha del colaborador le faltan datos (se reenvía con ellos).
  const [pendiente, setPendiente] = useState<{ tipo: 'APP' | 'BIO'; respuestas: Respuesta[]; descriptor?: number[]; faltan: DatoFicha[]; nombre: string } | null>(null);
  const [enviandoDatos, setEnviandoDatos] = useState(false);
  const [guardandoFirma, setGuardandoFirma] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setCap(await capacitacionApi.detalle(String(uuid)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sin conexión: no se pudo cargar la capacitación.');
    } finally {
      setCargando(false);
    }
  }, [uuid]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  if (!cap) {
    return (
      <ScrollView contentContainerStyle={{ padding: spacing.lg }} refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} />}>
        {error ? <Text style={styles.error}>{error}</Text> : <Text style={styles.muted}>Cargando...</Text>}
      </ScrollView>
    );
  }

  const gestiona = cap.soyCreador || cap.puedoGestionar;
  const listaRespuestas = (): Respuesta[] | null => {
    const faltan = cap.preguntas.filter((p) => !(respuestas[p.uuid] || '').trim());
    if (faltan.length) {
      Alert.alert('Preguntas', `Responde todas las preguntas antes de marcar (${faltan.length} sin responder).`);
      return null;
    }
    return cap.preguntas.map((p) => ({ preguntaUuid: p.uuid, respuesta: respuestas[p.uuid].trim() }));
  };

  const enviarApp = async (r: Respuesta[], datos?: DatosFicha) => {
    const res = await capacitacionApi.marcar(cap.uuid, r, datos);
    if (res.estado === 'FALTAN_DATOS') {
      setPendiente({ tipo: 'APP', respuestas: r, faltan: res.faltan || [], nombre: res.nombre || 'tu ficha' });
      return;
    }
    setPendiente(null);
    Alert.alert(res.yaMarcada ? 'Asistencia' : 'Asistencia registrada', res.yaMarcada ? 'Ya habías marcado tu asistencia.' : `Tu asistencia quedó registrada.${textoResultado(res)}`);
    setRespuestas({});
    cargar();
  };

  const marcar = async () => {
    const r = listaRespuestas();
    if (!r) return;
    setEnviando(true);
    try {
      await enviarApp(r);
    } catch (e) {
      Alert.alert('Asistencia', e instanceof Error ? e.message : 'No se pudo marcar. Revisa la conexión.');
    } finally {
      setEnviando(false);
    }
  };

  const enviarBio = async (descriptor: number[], r: Respuesta[], datos?: DatosFicha) => {
    const res = await capacitacionApi.marcarBiometrico(cap.uuid, descriptor, r, datos);
    if (res.estado === 'FALTAN_DATOS') {
      setCamara(false);
      setPendiente({ tipo: 'BIO', respuestas: r, descriptor, faltan: res.faltan || [], nombre: res.nombre || 'el colaborador' });
      return;
    }
    if (res.estado === 'MARCADA') {
      setResultado({ texto: `✓ ${res.nombre}: asistencia registrada${res.calificacion ? `\nCalificación: ${textoCalificacion(res.calificacion)}` : ''}`, ok: true });
      setRespuestas({});
      cargar();
    } else if (res.estado === 'YA_MARCADA') setResultado({ texto: `${res.nombre} ya estaba registrado`, ok: true });
    else setResultado({ texto: res.mensaje || 'No se reconoció a ningún invitado', ok: false });
    if (datos) {
      setPendiente(null);
      setCamara(true);
    }
  };

  // Datos de la ficha completados: se reenvía la misma marcación con ellos.
  const enviarDatos = async (datos: DatosFicha) => {
    if (!pendiente) return;
    setEnviandoDatos(true);
    try {
      if (pendiente.tipo === 'APP') await enviarApp(pendiente.respuestas, datos);
      else if (pendiente.descriptor) await enviarBio(pendiente.descriptor, pendiente.respuestas, datos);
    } catch (e) {
      Alert.alert('Datos', e instanceof Error ? e.message : 'No se pudo guardar. Revisa la conexión.');
    } finally {
      setEnviandoDatos(false);
    }
  };

  const guardarFirma = async (valor: FirmaTrazosValor) => {
    if (!cap) return;
    setGuardandoFirma(true);
    try {
      const actualizada = await capacitacionApi.firmar(cap.uuid, valor);
      const cerrarLuego = firma?.cerrarLuego;
      setFirma(null);
      setCap(cerrarLuego ? await capacitacionApi.cerrar(cap.uuid) : actualizada);
      Alert.alert('Capacitación', cerrarLuego ? 'Firma guardada y capacitación cerrada.' : 'Firma guardada.');
    } catch (e) {
      Alert.alert('Firma', e instanceof Error ? e.message : 'No se pudo guardar. Revisa la conexión.');
    } finally {
      setGuardandoFirma(false);
    }
  };

  const cambiarEstado = (accion: 'habilitar' | 'cerrar') => {
    // Para cerrar, el capacitador debe firmar primero.
    if (accion === 'cerrar' && !cap.firmada) {
      setFirma({ cerrarLuego: true });
      return;
    }
    Alert.alert(
      accion === 'habilitar' ? 'Habilitar marcación' : 'Cerrar capacitación',
      accion === 'habilitar' ? 'Los invitados podrán marcar su asistencia desde ya.' : 'Nadie más podrá marcar asistencia. ¿Cerrar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: accion === 'habilitar' ? 'Habilitar' : 'Cerrar',
          onPress: async () => {
            try {
              setCap(accion === 'habilitar' ? await capacitacionApi.habilitar(cap.uuid) : await capacitacionApi.cerrar(cap.uuid));
            } catch (e) {
              Alert.alert('Capacitación', e instanceof Error ? e.message : 'No se pudo guardar. Revisa la conexión.');
            }
          },
        },
      ],
    );
  };

  const abrirBiometrico = () => {
    if (cap.preguntas.length && !listaRespuestas()) return;
    setResultado(null);
    setCamara(true);
  };

  const alFoto = async (base64: string) => {
    const r = cap.preguntas.length ? listaRespuestas() : [];
    if (!r) return;
    try {
      const { descriptor } = await obtenerDescriptor(base64);
      await enviarBio(descriptor, r);
    } catch (e) {
      setResultado({ texto: e instanceof Error ? e.message : 'No se pudo registrar', ok: false });
    }
  };

  // Toman asistencia con rostro (de cualquier colaborador enrolado, invitado o no): quien la programó y los usuarios invitados.
  const tomaRostro = gestiona || Boolean(cap.soyInvitado);

  return (
    <ScrollView
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} />}
    >
      <View style={styles.card}>
        <Text style={styles.tema}>{cap.tema}</Text>
        <Text style={styles.muted}>
          {fechaCorta(cap.fecha)}
          {cap.hora ? ` · ${cap.hora}` : ''}
          {cap.duracion ? ` · ${cap.duracion}` : ''} · {cap.finca?.nombre || cap.lugar?.nombre || 'Sin finca'}
        </Text>
        {cap.capacitadorNombre ? <Text style={styles.muted}>Capacitador: {cap.capacitadorNombre}</Text> : null}
        <Text style={[styles.estado, { color: cap.estado === 'ABIERTA' ? colors.success : colors.textMuted }]}>
          {cap.estado === 'ABIERTA' ? 'Marcación abierta' : cap.estado === 'CERRADA' ? 'Cerrada' : 'Programada (marcación aún no habilitada)'}
        </Text>
        {cap.objetivos ? <Text style={styles.texto}>{cap.objetivos}</Text> : null}
        {cap.temasTratados ? <Text style={styles.texto}>{cap.temasTratados}</Text> : null}
      </View>

      {cap.enlaces.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.seccion}>Material de estudio</Text>
          {cap.enlaces.map((e, i) => (
            <Pressable key={i} style={styles.enlace} onPress={() => Linking.openURL(e.url).catch(() => Alert.alert('Enlace', 'No se pudo abrir el enlace.'))}>
              <Feather name="external-link" size={16} color={colors.primary} />
              <Text style={styles.enlaceTexto}>{e.titulo || e.url}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {cap.preguntas.length > 0 && cap.estado === 'ABIERTA' && tomaRostro && (
        <View style={styles.card}>
          <Text style={styles.seccion}>{cap.soyInvitado && !cap.miAsistencia ? 'Preguntas' : 'Preguntas (las responde el trabajador antes de la foto)'}</Text>
          {cap.preguntas.map((p, i) => (
            <View key={p.uuid} style={{ marginBottom: spacing.md }}>
              <Text style={styles.pregunta}>
                {i + 1}. {p.texto}
              </Text>
              {p.tipo === 'OPCIONES' ? (
                p.opciones.map((o) => (
                  <Pressable key={o} style={styles.opcion} onPress={() => setRespuestas((r) => ({ ...r, [p.uuid]: o }))}>
                    <Feather name={respuestas[p.uuid] === o ? 'check-circle' : 'circle'} size={18} color={respuestas[p.uuid] === o ? colors.primary : colors.textMuted} />
                    <Text style={styles.texto}>{o}</Text>
                  </Pressable>
                ))
              ) : (
                <TextInput
                  style={styles.input}
                  multiline
                  placeholder="Tu respuesta"
                  value={respuestas[p.uuid] || ''}
                  onChangeText={(t) => setRespuestas((r) => ({ ...r, [p.uuid]: t }))}
                />
              )}
            </View>
          ))}
        </View>
      )}

      {cap.soyInvitado && (
        <View style={styles.card}>
          {cap.miAsistencia ? (
            <>
              <Text style={[styles.estado, { color: colors.success }]}>Marcaste tu asistencia a las {hora(cap.miAsistencia)}.</Text>
              {cap.miCalificacion ? <Text style={styles.texto}>Tu calificación: {textoCalificacion(cap.miCalificacion)}</Text> : null}
            </>
          ) : (
            <Button label="Marcar mi asistencia" onPress={marcar} loading={enviando} disabled={cap.estado !== 'ABIERTA'} />
          )}
          {!cap.miAsistencia && cap.estado !== 'ABIERTA' ? <Text style={styles.muted}>Podrás marcar cuando el capacitador habilite la marcación.</Text> : null}
          {!gestiona && cap.estado === 'ABIERTA' && (
            <>
              <View style={{ height: spacing.sm }} />
              <Button label="Tomar asistencia con rostro" variant="outline" onPress={abrirBiometrico} />
              <Text style={styles.muted}>Para registrar a compañeros sin usuario (deben tener el rostro registrado).</Text>
            </>
          )}
        </View>
      )}

      {gestiona && (
        <View style={styles.card}>
          <Text style={styles.seccion}>
            Asistencia {cap.totalAsistentes}/{cap.totalInvitados}
          </Text>
          {cap.estado !== 'ABIERTA' && cap.estado !== 'CERRADA' && <Button label="Habilitar marcación" onPress={() => cambiarEstado('habilitar')} />}
          {cap.estado === 'ABIERTA' && (
            <>
              <Button label="Tomar asistencia con rostro" onPress={abrirBiometrico} />
              <View style={{ height: spacing.sm }} />
              <Button label={cap.firmada ? 'Volver a firmar (capacitador)' : 'Firma del capacitador'} variant="outline" onPress={() => setFirma({ cerrarLuego: false })} />
              <View style={{ height: spacing.sm }} />
              <Button label={cap.firmada ? 'Cerrar capacitación' : 'Firmar y cerrar capacitación'} variant="outline" onPress={() => cambiarEstado('cerrar')} />
            </>
          )}
          <View style={{ marginTop: spacing.md }}>
            {cap.invitados.map((i) => (
              <View key={i.uuid} style={styles.invitado}>
                <Feather name={i.asistioEn ? 'check-circle' : 'circle'} size={16} color={i.asistioEn ? colors.success : colors.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.texto}>{i.nombre}</Text>
                  <Text style={styles.muted}>
                    {i.tipo === 'USUARIO' ? 'Usuario' : 'Sin usuario (rostro)'}
                    {i.asistioEn ? ` · ${i.metodo === 'BIOMETRICO' ? 'Rostro' : 'App'} ${hora(i.asistioEn)}` : ''}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <CompletarDatosModal
        visible={Boolean(pendiente)}
        nombre={pendiente?.nombre || ''}
        faltan={pendiente?.faltan || []}
        enviando={enviandoDatos}
        onEnviar={enviarDatos}
        onCancelar={() => setPendiente(null)}
      />

      <FirmaTrazos
        visible={Boolean(firma)}
        titulo={`Firma del capacitador${cap.capacitadorNombre ? `: ${cap.capacitadorNombre}` : ''}`}
        texto="Entrega el celular al capacitador para que firme con el dedo. Va en el registro de asistencia de la capacitación."
        guardando={guardandoFirma}
        onGuardar={guardarFirma}
        onCancelar={() => setFirma(null)}
      />

      <CapturaRostroModal
        visible={camara}
        titulo="Asistencia a la capacitación"
        instruccion="Mira a la cámara y captura"
        etiquetaBoton="Capturar"
        onFoto={alFoto}
        onClose={() => setCamara(false)}
      >
        {resultado ? <Text style={[styles.estado, { color: resultado.ok ? colors.success : colors.danger, textAlign: 'center' }]}>{resultado.texto}</Text> : null}
      </CapturaRostroModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadow.sm },
  tema: { fontSize: 18, fontWeight: '700', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  estado: { fontSize: 13, fontWeight: '700', marginTop: spacing.xs },
  texto: { fontSize: 14, color: colors.text, marginTop: spacing.xs },
  seccion: { fontSize: 14, fontWeight: '700', color: colors.primaryDark, marginBottom: spacing.sm },
  enlace: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  enlaceTexto: { color: colors.primary, fontWeight: '600', flexShrink: 1 },
  pregunta: { fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.sm, minHeight: 60, textAlignVertical: 'top', color: colors.text },
  invitado: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  error: { color: colors.danger },
});
