import { useEffect, useMemo, useRef, useState } from 'react';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Modal, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';

export interface FirmaTrazosValor {
  ancho: number;
  alto: number;
  trazos: number[][][];
}

type Punto = [number, number];

// Panel para firmar con el dedo sin módulos nativos (App Finca no tiene react-native-svg): cada tramo del trazo se dibuja
// como una línea (View girada) y se guardan los puntos; la web los convierte en imagen para el formato de registro.
export function FirmaTrazos({
  visible,
  titulo,
  texto,
  guardando,
  onGuardar,
  onCancelar,
}: {
  visible: boolean;
  titulo: string;
  texto?: string;
  guardando?: boolean;
  onGuardar: (firma: FirmaTrazosValor) => void;
  onCancelar: () => void;
}) {
  const { width, height } = useWindowDimensions();
  // Al abrir se pone la pantalla en horizontal (más cómodo para firmar); al cerrar vuelve a vertical.
  useEffect(() => {
    if (!visible) return undefined;
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, [visible]);
  const ancho = Math.min(width - spacing.lg * 2 - spacing.md * 2, 900);
  const alto = Math.max(120, Math.round(Math.min(height - 150, ancho * 0.5)));
  const [trazos, setTrazos] = useState<Punto[][]>([]);
  const actual = useRef<Punto[]>([]);
  const [, refrescar] = useState(0);

  const limitar = (x: number, y: number): Punto => [Math.max(0, Math.min(ancho, x)), Math.max(0, Math.min(alto, y))];

  /* eslint-disable react-hooks/refs */
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          actual.current = [limitar(e.nativeEvent.locationX, e.nativeEvent.locationY)];
          refrescar((n) => n + 1);
        },
        onPanResponderMove: (e) => {
          actual.current.push(limitar(e.nativeEvent.locationX, e.nativeEvent.locationY));
          refrescar((n) => n + 1);
        },
        onPanResponderRelease: () => {
          const t = actual.current;
          if (t.length) setTrazos((prev) => [...prev, t.length === 1 ? [t[0], [t[0][0] + 1, t[0][1] + 1]] : t]);
          actual.current = [];
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ancho, alto],
  );
  /* eslint-enable react-hooks/refs */

  const segmentos = (puntos: Punto[], clave: string) =>
    puntos.slice(1).map((p, i) => {
      const [x1, y1] = puntos[i];
      const [x2, y2] = p;
      const largo = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
      const angulo = Math.atan2(y2 - y1, x2 - x1);
      return (
        <View
          key={`${clave}-${i}`}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: (x1 + x2) / 2 - largo / 2,
            top: (y1 + y2) / 2 - 1.5,
            width: largo + 1.5,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: '#111827',
            transform: [{ rotate: `${angulo}rad` }],
          }}
        />
      );
    });

  const limpiar = () => {
    setTrazos([]);
    actual.current = [];
  };

  // Al girar la pantalla cambia el tamaño del lienzo: se empieza la firma de nuevo.
  useEffect(() => {
    setTrazos([]);
    actual.current = [];
  }, [ancho, alto]);

  return (
    <Modal visible={visible} animationType="fade" transparent supportedOrientations={['portrait', 'landscape']} onRequestClose={onCancelar} onShow={limpiar}>
      <View style={st.fondo}>
        <View style={st.caja}>
          <Text style={st.titulo}>{titulo}</Text>
          {texto ? <Text style={st.texto}>{texto}</Text> : null}
          <View style={[st.lienzo, { width: ancho, height: alto }]} {...responder.panHandlers}>
            <View pointerEvents="none" style={st.linea} />
            {trazos.map((t, i) => segmentos(t, `t${i}`))}
            {segmentos(actual.current, 'actual')}
          </View>
          <View style={st.pie}>
            <Boton label="Limpiar" onPress={limpiar} disabled={guardando} />
            <Boton label="Cancelar" onPress={onCancelar} disabled={guardando} />
            <Boton
              label={guardando ? 'Guardando…' : 'Guardar firma'}
              principal
              disabled={guardando || !trazos.length}
              onPress={() => onGuardar({ ancho, alto, trazos })}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Boton({ label, onPress, disabled, principal }: { label: string; onPress: () => void; disabled?: boolean; principal?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[st.boton, principal && st.botonPrincipal, disabled && { opacity: 0.5 }]}>
      <Text style={[st.botonTexto, principal && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: spacing.sm },
  caja: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center' },
  titulo: { fontSize: 17, fontWeight: '700', color: colors.text, alignSelf: 'flex-start' },
  texto: { fontSize: 13, color: colors.textMuted, marginTop: 4, alignSelf: 'flex-start' },
  lienzo: { marginTop: spacing.sm, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, overflow: 'hidden' },
  linea: { position: 'absolute', left: 16, right: 16, bottom: 40, height: 1, backgroundColor: '#cbd5e1' },
  pie: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, alignSelf: 'stretch', justifyContent: 'flex-end', flexWrap: 'wrap' },
  boton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  botonPrincipal: { backgroundColor: colors.primary, borderColor: colors.primary },
  botonTexto: { fontWeight: '700', color: colors.text },
});

export default FirmaTrazos;
