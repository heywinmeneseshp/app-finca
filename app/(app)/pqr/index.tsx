import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { pqrApi, ESTADO_PQR_COLOR, ESTADO_PQR_TEXTO, TIPO_PQR_TEXTO, type PqrItem } from '@/api/pqr.api';
import { Button } from '@/components/Button';
import { colors, radius, shadow, spacing } from '@/constants/theme';

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });

// Mis PQRS: las que envió el usuario y sus respuestas. Gestionarlas se hace en la web.
export default function PqrListaScreen() {
  const router = useRouter();
  const [items, setItems] = useState<PqrItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setItems((await pqrApi.listar()).items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las PQRS. Revisa la conexión.');
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  return (
    <ScrollView contentContainerStyle={styles.cont} refreshControl={<RefreshControl refreshing={false} onRefresh={cargar} />}>
      <Text style={styles.ayuda}>Envía peticiones, quejas, reclamos o sugerencias. Aquí ves las tuyas, las que tienes en copia y sus respuestas.</Text>
      <Button label="Nueva PQR" onPress={() => router.push('/pqr/nueva')} />

      {cargando && items.length === 0 ? <ActivityIndicator style={{ marginTop: spacing.lg }} color={colors.primary} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!cargando && !error && items.length === 0 ? <Text style={styles.vacio}>Aún no has enviado PQRS.</Text> : null}

      {items.map((p) => (
        <Pressable key={p.uuid} onPress={() => router.push(`/pqr/${p.uuid}` as never)} style={({ pressed }) => [styles.fila, pressed && { opacity: 0.8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.meta}>N.° {p.numero} · {TIPO_PQR_TEXTO[p.tipo]} · {fecha(p.creadaEn)}</Text>
            <Text style={[styles.asunto, p.nueva && { fontWeight: '800' }]} numberOfLines={2}>{p.nueva ? <Text style={{ color: colors.danger }}>● </Text> : null}{p.asunto}</Text>
            {p.usuario?.nombre ? <Text style={styles.meta}>{p.usuario.nombre}</Text> : null}
            {p.cantidadRespuestas ? <Text style={styles.resp}>{p.cantidadRespuestas === 1 ? '1 respuesta' : `${p.cantidadRespuestas} respuestas`}</Text> : null}
          </View>
          <Text style={[styles.estado, { backgroundColor: ESTADO_PQR_COLOR[p.estado] }]}>{ESTADO_PQR_TEXTO[p.estado]}</Text>
          <Feather name="chevron-right" size={18} color={colors.textMuted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cont: { padding: spacing.md, gap: spacing.sm },
  ayuda: { color: colors.textMuted, fontSize: 13 },
  error: { color: colors.danger },
  vacio: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.lg },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, ...shadow.sm },
  meta: { color: colors.textMuted, fontSize: 12 },
  asunto: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 2 },
  resp: { color: colors.primary, fontSize: 12, marginTop: 2 },
  estado: { color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
});
