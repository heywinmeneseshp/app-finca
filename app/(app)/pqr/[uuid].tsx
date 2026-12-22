import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { pqrApi, ESTADO_PQR_COLOR, ESTADO_PQR_TEXTO, ROL_PQR_TEXTO, TIPO_PQR_TEXTO, type PqrDetalle, type SoportePqr } from '@/api/pqr.api';
import { API_URL } from '@/constants/config';
import { tokenStorage } from '@/services/tokenStorage';
import { TextField } from '@/components/TextField';
import { Button } from '@/components/Button';
import { colors, radius, spacing } from '@/constants/theme';

const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });

function Soportes({ soportes, token }: { soportes: SoportePqr[]; token: string | null }) {
  if (!soportes.length) return null;
  return (
    <View style={styles.soportes}>
      {soportes.map((s) =>
        s.mime?.startsWith('image/') ? (
          <Image key={s.uuid} source={{ uri: `${API_URL}${pqrApi.rutaSoporte(s.uuid)}`, headers: token ? { Authorization: `Bearer ${token}` } : undefined }} style={styles.foto} />
        ) : (
          <View key={s.uuid} style={styles.doc}>
            <Feather name="file-text" size={14} color={colors.textMuted} />
            <Text style={styles.docTxt} numberOfLines={1}>{s.nombre}</Text>
          </View>
        ),
      )}
    </View>
  );
}

export default function PqrDetalleScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const [pqr, setPqr] = useState<PqrDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [complementando, setComplementando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setError(null);
      setPqr(await pqrApi.detalle(uuid));
      setToken(await tokenStorage.getAccessToken());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la PQR');
    }
  }, [uuid]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const responder = async () => {
    if (!mensaje.trim()) return;
    setEnviando(true);
    try {
      setPqr(complementando ? await pqrApi.complementar(uuid, mensaje.trim()) : await pqrApi.responder(uuid, mensaje.trim()));
      setMensaje('');
      setComplementando(false);
    } catch (e) {
      Alert.alert('No se pudo enviar', e instanceof Error ? e.message : 'Intenta de nuevo');
    } finally {
      setEnviando(false);
    }
  };

  if (error) return <Text style={[styles.error, { padding: spacing.md }]}>{error}</Text>;
  if (!pqr) return <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.lg }} />;

  return (
    <ScrollView contentContainerStyle={styles.cont} keyboardShouldPersistTaps="handled">
      <View style={styles.cab}>
        <Text style={styles.meta}>N.° {pqr.numero} · {TIPO_PQR_TEXTO[pqr.tipo]} · {fechaHora(pqr.creadaEn)}</Text>
        <Text style={[styles.estado, { backgroundColor: ESTADO_PQR_COLOR[pqr.estado] }]}>{ESTADO_PQR_TEXTO[pqr.estado]}</Text>
      </View>
      <Text style={styles.asunto}>{pqr.asunto}</Text>
      {pqr.copias.length > 0 && <Text style={styles.meta}>En copia: {pqr.copias.map((c) => c.nombre).join(', ')}</Text>}
      <Text style={styles.desc}>{pqr.descripcion}</Text>
      <Soportes soportes={pqr.soportes} token={token} />

      <Text style={styles.seccion}>Conversación</Text>
      {pqr.mensajes.length === 0 ? <Text style={styles.vacio}>Aún no hay respuestas.</Text> : null}
      {pqr.mensajes.map((m) => (
        <View key={m.uuid} style={[styles.burbuja, m.propio ? styles.propio : styles.respuesta]}>
          <Text style={styles.autor}>{m.propio ? 'Tú' : m.usuario ?? '—'} · {ROL_PQR_TEXTO[m.rol]} · {fechaHora(m.fecha)}</Text>
          {m.mensaje ? <Text style={styles.txt}>{m.mensaje}</Text> : null}
          <Soportes soportes={m.soportes} token={token} />
        </View>
      ))}

      {pqr.estado === 'CERRADA' ? (
        <Text style={styles.vacio}>Esta PQRS está cerrada.</Text>
      ) : pqr.puedeEscribir || complementando ? (
        <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
          <TextField label={complementando ? 'Complementar mi último mensaje' : 'Escribir un mensaje'} value={mensaje} onChangeText={setMensaje} multiline maxLength={5000} style={{ minHeight: 70, textAlignVertical: 'top' }} />
          <Button label={complementando ? 'Agregar' : 'Enviar'} onPress={responder} loading={enviando} disabled={!mensaje.trim()} />
          {complementando && <Button label="Cancelar" variant="outline" onPress={() => { setComplementando(false); setMensaje(''); }} />}
        </View>
      ) : (
        <View style={styles.espera}>
          <Text style={styles.vacio}>Esperando la respuesta de quien gestiona la PQRS.</Text>
          {pqr.puedeComplementar && <Button label="Complementar mi último mensaje" variant="outline" onPress={() => setComplementando(true)} />}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cont: { padding: spacing.md },
  error: { color: colors.danger },
  cab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  meta: { color: colors.textMuted, fontSize: 12, flex: 1 },
  estado: { color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  asunto: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: spacing.xs },
  desc: { color: colors.text, marginTop: spacing.xs },
  seccion: { color: colors.text, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
  espera: { marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.sm, backgroundColor: '#f1f5f9' },
  vacio: { color: colors.textMuted, fontSize: 13, marginVertical: spacing.sm },
  burbuja: { borderRadius: radius.sm, padding: spacing.sm, marginBottom: spacing.sm, maxWidth: '90%' },
  propio: { backgroundColor: '#dcfce7', alignSelf: 'flex-end' },
  respuesta: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' },
  autor: { color: colors.textMuted, fontSize: 11, marginBottom: 2 },
  txt: { color: colors.text },
  soportes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  foto: { width: 80, height: 80, borderRadius: 6, backgroundColor: colors.border },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 200, borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 4 },
  docTxt: { color: colors.textMuted, fontSize: 12, flexShrink: 1 },
});
