import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { pqrApi, TIPO_PQR_TEXTO, type TipoPqr } from '@/api/pqr.api';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { Button } from '@/components/Button';
import { colors, spacing } from '@/constants/theme';

const TIPOS = (Object.keys(TIPO_PQR_TEXTO) as TipoPqr[]).map((t) => ({ value: t, label: TIPO_PQR_TEXTO[t] }));

export default function NuevaPqrScreen() {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoPqr | null>(null);
  const [asunto, setAsunto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    if (!tipo || asunto.trim().length < 3 || descripcion.trim().length < 3) {
      return Alert.alert('Faltan datos', 'Elige el tipo y escribe el asunto y la descripción.');
    }
    setEnviando(true);
    try {
      const p = await pqrApi.crear({ tipo, asunto: asunto.trim(), descripcion: descripcion.trim() });
      Alert.alert('PQR enviada', `Tu PQR N.° ${p.numero} fue enviada. Te avisaremos cuando la respondan.`);
      router.replace(`/pqr/${p.uuid}` as never);
    } catch (e) {
      Alert.alert('No se pudo enviar', e instanceof Error ? e.message : 'Revisa la conexión e intenta de nuevo');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.cont} keyboardShouldPersistTaps="handled">
      <SelectField label="Tipo *" value={tipo} options={TIPOS} onChange={(v) => setTipo(v as TipoPqr)} />
      <TextField label="Asunto *" value={asunto} onChangeText={setAsunto} maxLength={200} />
      <TextField label="Descripción *" value={descripcion} onChangeText={setDescripcion} multiline maxLength={5000} style={styles.area} />
      <Text style={styles.nota}>Solo la verán quienes gestionan las PQR. Para adjuntar fotos usa la app Corbana o la web.</Text>
      <Button label="Enviar PQR" onPress={enviar} loading={enviando} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cont: { padding: spacing.md },
  area: { minHeight: 110, textAlignVertical: 'top' },
  nota: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.md },
});
