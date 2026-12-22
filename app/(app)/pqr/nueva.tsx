import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { pqrApi, TIPO_PQR_TEXTO, type TipoPqr, type UsuarioPqr } from '@/api/pqr.api';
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
  const [usuarios, setUsuarios] = useState<UsuarioPqr[]>([]);
  const [copias, setCopias] = useState<string[]>([]);

  useEffect(() => {
    pqrApi.usuarios().then(setUsuarios).catch(() => setUsuarios([]));
  }, []);
  const nombreDe = (uuid: string) => usuarios.find((u) => u.uuid === uuid)?.nombre ?? 'Usuario';

  const enviar = async () => {
    if (!tipo || asunto.trim().length < 3 || descripcion.trim().length < 3) {
      return Alert.alert('Faltan datos', 'Elige el tipo y escribe el asunto y la descripción.');
    }
    setEnviando(true);
    try {
      const p = await pqrApi.crear({ tipo, asunto: asunto.trim(), descripcion: descripcion.trim(), copias });
      Alert.alert('PQR enviada', `Tu PQRS N.° ${p.numero} fue enviada. Te avisaremos cuando la respondan.`);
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
      {/* En copia: el selector agrega uno a la vez; quedan como etiquetas. */}
      <SelectField
        label="En copia (opcional)"
        value={null}
        placeholder="Buscar un usuario"
        options={usuarios.filter((u) => !copias.includes(u.uuid)).map((u) => ({ value: u.uuid, label: u.usuario ? `${u.nombre} (${u.usuario})` : u.nombre }))}
        onChange={(v) => setCopias((c) => [...c, v])}
      />
      {copias.length > 0 && (
        <View style={styles.etiquetas}>
          {copias.map((uuid) => (
            <View key={uuid} style={styles.etiqueta}>
              <Text style={styles.etiquetaTxt}>{nombreDe(uuid)}</Text>
              <Pressable onPress={() => setCopias((c) => c.filter((x) => x !== uuid))} hitSlop={8}>
                <Feather name="x" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <Text style={styles.nota}>La ven quienes gestionan las PQRS y los usuarios en copia, que pueden escribir en su turno. Para adjuntar fotos usa la app Corbana o la web.</Text>
      <Button label="Enviar PQR" onPress={enviar} loading={enviando} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cont: { padding: spacing.md },
  area: { minHeight: 110, textAlignVertical: 'top' },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md },
  etiqueta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#166534', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 },
  etiquetaTxt: { color: '#fff', fontSize: 12 },
  nota: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.md },
});
