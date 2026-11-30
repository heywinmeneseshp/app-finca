import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { capacitacionApi, type CapacitacionResumen } from '@/api/capacitacion.api';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { kvSet } from '@/services/db';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const CAPACITACIONES_KEY = 'capacitaciones.mias';
const ESTADO: Record<string, { texto: string; color: string }> = {
  PROGRAMADA: { texto: 'Programada', color: colors.textMuted },
  ABIERTA: { texto: 'Marcación abierta', color: colors.success },
  CERRADA: { texto: 'Cerrada', color: colors.text },
};
const fechaCorta = (iso: string) => String(iso).slice(0, 10).split('-').reverse().join('/');

// Mis capacitaciones: donde estoy invitado y las que programé (para habilitar la marcación y tomar la asistencia).
export default function CapacitacionesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<CapacitacionResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const r = await capacitacionApi.mias();
      setItems(r.items);
      await kvSet(CAPACITACIONES_KEY, String(r.items.length));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sin conexión: no se pudieron cargar las capacitaciones.');
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  return (
    <ScrollView
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl + insets.bottom }}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!cargando && !error && items.length === 0 && <Text style={styles.vacio}>No tienes capacitaciones programadas.</Text>}
      {items.map((c) => {
        const e = ESTADO[c.estado];
        return (
          <Pressable key={c.uuid} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]} onPress={() => router.push(`/capacitaciones/${c.uuid}`)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.tema}>{c.tema}</Text>
              <Text style={styles.meta}>
                {fechaCorta(c.fecha)}
                {c.hora ? ` · ${c.hora}` : ''} · {c.finca?.nombre || c.lugar?.nombre || 'Sin finca'}
              </Text>
              <View style={styles.fila}>
                <Text style={[styles.estado, { color: e?.color }]}>{e?.texto}</Text>
                {c.soyCreador || c.puedoGestionar ? (
                  <Text style={styles.meta}>
                    {' '}
                    · Asistencia {c.totalAsistentes}/{c.totalInvitados}
                  </Text>
                ) : c.miAsistencia ? (
                  <Text style={[styles.meta, { color: colors.success }]}> · Ya marcaste</Text>
                ) : null}
              </View>
            </View>
            <Feather name="chevron-right" size={20} color={colors.textMuted} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadow.sm,
  },
  tema: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  fila: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  estado: { fontSize: 12, fontWeight: '700' },
  error: { color: colors.danger, marginBottom: spacing.md },
  vacio: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
