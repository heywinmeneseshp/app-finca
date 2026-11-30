import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { CargoSelectField } from '@/components/CargoSelectField';
import { FirmaTrazos, type FirmaTrazosValor } from '@/components/FirmaTrazos';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { colors, radius, spacing } from '@/constants/theme';

export type DatoFicha = 'documento' | 'sexo' | 'cargo' | 'firma';
export interface DatosFicha {
  documento?: string;
  sexo?: string;
  cargo?: string;
  firma?: FirmaTrazosValor;
}

// Datos que faltan en la ficha del colaborador (cédula, sexo, cargo y firma): se piden al marcar una capacitación y quedan
// guardados en su ficha.
export function CompletarDatosModal({
  visible,
  nombre,
  faltan,
  enviando,
  onEnviar,
  onCancelar,
}: {
  visible: boolean;
  nombre: string;
  faltan: DatoFicha[];
  enviando?: boolean;
  onEnviar: (datos: DatosFicha) => void;
  onCancelar: () => void;
}) {
  const [documento, setDocumento] = useState('');
  const [sexo, setSexo] = useState<string | null>(null);
  const [cargo, setCargo] = useState('');
  const [firma, setFirma] = useState<FirmaTrazosValor | null>(null);
  const [firmando, setFirmando] = useState(false);
  const [error, setError] = useState('');

  const pide = (d: DatoFicha) => faltan.includes(d);

  const enviar = () => {
    if (pide('documento') && documento.trim().length < 3) return setError('Escribe la cédula.');
    if (pide('sexo') && !sexo) return setError('Elige el sexo.');
    if (pide('cargo') && !cargo.trim()) return setError('Elige el cargo.');
    if (pide('firma') && !firma) return setError('Falta la firma.');
    setError('');
    onEnviar({
      ...(pide('documento') ? { documento: documento.trim() } : {}),
      ...(pide('sexo') && sexo ? { sexo } : {}),
      ...(pide('cargo') ? { cargo: cargo.trim() } : {}),
      ...(pide('firma') && firma ? { firma } : {}),
    });
  };

  const limpiar = () => {
    setDocumento('');
    setSexo(null);
    setCargo('');
    setFirma(null);
    setError('');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancelar} onShow={limpiar}>
      <View style={st.fondo}>
        <View style={st.caja}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={st.titulo}>Completa los datos de {nombre}</Text>
            <Text style={st.texto}>No están en su ficha de colaborador: quedarán guardados para las próximas veces.</Text>
            {pide('documento') && <TextField label="Cédula" value={documento} onChangeText={setDocumento} keyboardType="number-pad" />}
            {pide('sexo') && (
              <SelectField
                label="Sexo"
                value={sexo}
                placeholder="Selecciona"
                options={[
                  { value: 'M', label: 'Masculino' },
                  { value: 'F', label: 'Femenino' },
                ]}
                onChange={setSexo}
              />
            )}
            {pide('cargo') && <CargoSelectField value={cargo} onChange={setCargo} permitirNuevo />}
            {pide('firma') && (
              <Pressable style={st.firma} onPress={() => setFirmando(true)}>
                <Feather name={firma ? 'check-circle' : 'edit-3'} size={18} color={firma ? colors.success : colors.primary} />
                <Text style={[st.firmaTexto, firma && { color: colors.success }]}>{firma ? 'Firma lista (toca para repetir)' : 'Firmar'}</Text>
              </Pressable>
            )}
            {error ? <Text style={st.error}>{error}</Text> : null}
            <Button label={enviando ? 'Guardando...' : 'Guardar y registrar asistencia'} onPress={enviar} loading={enviando} />
            <View style={{ height: spacing.sm }} />
            <Button label="Cancelar" variant="outline" onPress={onCancelar} disabled={enviando} />
          </ScrollView>
        </View>
      </View>
      <FirmaTrazos
        visible={firmando}
        titulo={`Firma de ${nombre}`}
        texto="Firma con el dedo. Queda guardada en tu ficha."
        onGuardar={(f) => {
          setFirma(f);
          setFirmando(false);
        }}
        onCancelar={() => setFirmando(false)}
      />
    </Modal>
  );
}

const st = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  caja: { backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '90%' },
  titulo: { fontSize: 17, fontWeight: '700', color: colors.text },
  texto: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: spacing.md },
  firma: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, backgroundColor: colors.surface },
  firmaTexto: { fontWeight: '700', color: colors.primary },
  error: { color: colors.danger, marginBottom: spacing.sm },
});

export default CompletarDatosModal;
