import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { estimacionApi, type CambioEstimacion } from '@/api/estimacion.api';
import { Button } from '@/components/Button';

// Re-estimaciones de fincas: quien tiene el permiso de aprobar las aprueba o rechaza (con motivo) desde aquí, igual que en la web.
type Estado = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
const PESTANAS: { estado: Estado; texto: string }[] = [
  { estado: 'PENDIENTE', texto: 'Pendientes' },
  { estado: 'APROBADA', texto: 'Aprobadas' },
  { estado: 'RECHAZADA', texto: 'Rechazadas' },
];
const n = (v: number) => Number(v || 0).toLocaleString('es-CO');
const fecha = (f: string | null) => (f ? new Date(f).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export default function AprobacionesEstimacionScreen() {
  const [estado, setEstado] = useState<Estado>('PENDIENTE');
  const [items, setItems] = useState<CambioEstimacion[]>([]);
  const [puedeAprobar, setPuedeAprobar] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [rechazando, setRechazando] = useState<CambioEstimacion | null>(null);
  const [motivo, setMotivo] = useState('');

  const cargar = useCallback(async (e: Estado) => {
    setCargando(true);
    setError('');
    try {
      const r = await estimacionApi.cambios(e);
      setItems(r.items);
      setPuedeAprobar(r.puedeAprobar);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar (revisa la conexión)');
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar(estado);
    }, [cargar, estado]),
  );

  const aprobar = (c: CambioEstimacion) =>
    Alert.alert('Aprobar re-estimación', `${c.finca?.nombre} ${c.semana?.codigo}: ${n(c.cajasAnterior)} → ${n(c.cajasNueva)} cajas`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Aprobar',
        onPress: async () => {
          setOcupado(c.uuid);
          try {
            await estimacionApi.aprobar(c.uuid);
            setItems((xs) => xs.filter((x) => x.uuid !== c.uuid));
          } catch (err) {
            Alert.alert('No se pudo aprobar', err instanceof Error ? err.message : '');
          } finally {
            setOcupado(null);
          }
        },
      },
    ]);

  const confirmarRechazo = async () => {
    const c = rechazando;
    if (!c) return;
    if (!motivo.trim()) return Alert.alert('Falta el motivo', 'Escribe por qué rechazas la re-estimación.');
    setOcupado(c.uuid);
    try {
      await estimacionApi.rechazar(c.uuid, motivo.trim());
      setItems((xs) => xs.filter((x) => x.uuid !== c.uuid));
      setRechazando(null);
      setMotivo('');
    } catch (err) {
      Alert.alert('No se pudo rechazar', err instanceof Error ? err.message : '');
    } finally {
      setOcupado(null);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.tabs}>
        {PESTANAS.map((p) => (
          <Pressable key={p.estado} style={[styles.tab, estado === p.estado && styles.tabActiva]} onPress={() => setEstado(p.estado)}>
            <Text style={[styles.tabTexto, estado === p.estado && styles.tabTextoActiva]}>{p.texto}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={false} onRefresh={() => cargar(estado)} />}>
        {cargando ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : items.length === 0 ? (
          <View style={styles.vacio}>
            <Feather name="check-circle" size={36} color={colors.primary} />
            <Text style={styles.vacioTexto}>{estado === 'PENDIENTE' ? 'No hay re-estimaciones por aprobar' : 'No hay registros'}</Text>
          </View>
        ) : (
          items.map((c) => {
            const dif = c.cajasNueva - c.cajasAnterior;
            return (
              <View key={c.uuid} style={styles.card}>
                <View style={styles.fila}>
                  <Text style={styles.finca}>{c.finca?.nombre}</Text>
                  <Text style={styles.semana}>{c.semana?.codigo}</Text>
                </View>
                <View style={[styles.fila, { marginTop: spacing.sm }]}>
                  <Text style={styles.cajas}>
                    {n(c.cajasAnterior)} → <Text style={{ fontWeight: '700' }}>{n(c.cajasNueva)}</Text> cajas
                  </Text>
                  <Text style={[styles.dif, { color: dif >= 0 ? colors.success : colors.danger }]}>
                    {dif >= 0 ? '+' : ''}
                    {n(dif)}
                  </Text>
                </View>
                {!!c.observaciones && <Text style={styles.obs}>{c.observaciones}</Text>}
                <Text style={styles.meta}>
                  {c.solicitadoPor?.nombre} · {fecha(c.createdAt)}
                </Text>
                {c.estado !== 'PENDIENTE' && (
                  <Text style={styles.meta}>
                    {c.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada'} por {c.resueltoPor?.nombre} · {fecha(c.resueltoAt)}
                    {c.motivoRechazo ? `\nMotivo: ${c.motivoRechazo}` : ''}
                  </Text>
                )}
                {c.estado === 'PENDIENTE' && puedeAprobar && (
                  <View style={[styles.fila, { marginTop: spacing.md, gap: spacing.sm }]}>
                    <View style={{ flex: 1 }}>
                      <Button label="Rechazar" variant="outline" disabled={ocupado === c.uuid} onPress={() => setRechazando(c)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button label="Aprobar" loading={ocupado === c.uuid} onPress={() => aprobar(c)} />
                    </View>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={!!rechazando} transparent animationType="fade" onRequestClose={() => setRechazando(null)}>
        <View style={styles.modalFondo}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Rechazar re-estimación</Text>
            <Text style={styles.meta}>
              {rechazando?.finca?.nombre} {rechazando?.semana?.codigo}: {n(rechazando?.cajasAnterior ?? 0)} → {n(rechazando?.cajasNueva ?? 0)} cajas
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Motivo del rechazo"
              value={motivo}
              onChangeText={setMotivo}
              multiline
              autoFocus
            />
            <View style={[styles.fila, { gap: spacing.sm }]}>
              <View style={{ flex: 1 }}>
                <Button label="Cancelar" variant="outline" onPress={() => setRechazando(null)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Rechazar" loading={!!ocupado} onPress={confirmarRechazo} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md },
  tabs: { flexDirection: 'row', margin: spacing.md, marginBottom: 0, backgroundColor: '#e2efe7', borderRadius: radius.md, padding: 3 },
  tab: { flex: 1, paddingVertical: spacing.sm, alignItems: 'center', borderRadius: radius.sm },
  tabActiva: { backgroundColor: colors.surface, ...shadow.sm },
  tabTexto: { color: colors.textMuted, fontWeight: '600' },
  tabTextoActiva: { color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow.sm },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  finca: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1 },
  semana: { color: colors.primary, fontWeight: '700' },
  cajas: { fontSize: 15, color: colors.text },
  dif: { fontWeight: '700' },
  obs: { marginTop: spacing.xs, color: colors.text, fontStyle: 'italic' },
  meta: { marginTop: spacing.xs, color: colors.textMuted, fontSize: 13 },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.lg },
  vacio: { alignItems: 'center', marginTop: spacing.xl, gap: spacing.sm },
  vacioTexto: { color: colors.textMuted },
  modalFondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: spacing.lg },
  modal: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  modalTitulo: { fontSize: 18, fontWeight: '700', color: colors.text },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: radius.md, padding: spacing.sm, minHeight: 80, textAlignVertical: 'top', marginVertical: spacing.sm },
});
