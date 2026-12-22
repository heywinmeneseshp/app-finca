import { Image, Pressable } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { FaceEngine } from '@/components/FaceEngine';
import { colors } from '@/constants/theme';
import { useSessionStore } from '@/stores/useSessionStore';
import { useEffect, useState } from 'react';
import { kvGet } from '@/services/db';
import * as Notifications from 'expo-notifications';
import { pushService } from '@/services/push.service';

export default function AppLayout() {
  const hasPermission = useSessionStore((s) => s.hasPermission);
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  // Notificaciones push: se registra el celular de quien aprueba o hace re-estimaciones (a quién le llega cada aviso lo decide la API).
  const recibeAvisos = hasPermission('estimacion.aprobar') || hasPermission('estimacion.crear');
  useEffect(() => {
    if (user && recibeAvisos) pushService.registrar();
  }, [user, recibeAvisos]);
  // Al tocar una notificación de estimaciones se abre la pantalla de aprobaciones.
  const ultima = Notifications.useLastNotificationResponse();
  const [atendida, setAtendida] = useState<string | null>(null);
  useEffect(() => {
    if (!user || !ultima) return;
    const id = ultima.notification.request.identifier;
    if (id === atendida) return;
    setAtendida(id);
    const tipo = (ultima.notification.request.content.data as { tipo?: string } | undefined)?.tipo || '';
    if (tipo.startsWith('ESTIMACION_')) router.push('/aprobaciones-estimacion');
  }, [user, ultima, atendida, router]);
  // El motor facial solo se carga para quien usa funciones de rostro (consume memoria al iniciar).
  // También quien tiene capacitaciones (los invitados pueden tomar asistencia con rostro).
  const [conCapacitaciones, setConCapacitaciones] = useState(false);
  useEffect(() => {
    kvGet('capacitaciones.mias').then((v) => setConCapacitaciones(Number(v) > 0)).catch(() => undefined);
  }, []);
  const usaRostro = conCapacitaciones || hasPermission('asistencia.marcar') || hasPermission('asistencia.marcar_cuadrilla') || hasPermission('asistencia.registrar') || hasPermission('colaborador.editar') || hasPermission('colaborador.crear') || hasPermission('capacitacion.gestionar');
  return (
    <>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primaryDarker },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        // Icono de perfil a la derecha en todas las pantallas.
        headerRight: () => (
          <Pressable onPress={() => router.push('/perfil')} hitSlop={10} accessibilityLabel="Perfil">
            <Feather name="user" size={22} color="#fff" />
          </Pressable>
        ),
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'BR Fincas',
          headerLeft: () => <Image source={require('../../assets/icon.png')} style={{ width: 30, height: 30, borderRadius: 6, marginRight: 4 }} />,
        }}
      />
      <Stack.Screen name="perfil" options={{ title: 'Perfil' }} />
      <Stack.Screen name="precalibrador" options={{ title: 'Precalibrador' }} />
      <Stack.Screen name="colaboradores" options={{ title: 'Colaboradores' }} />
      <Stack.Screen name="crear-colaborador" options={{ title: 'Nuevo colaborador' }} />
      <Stack.Screen name="mi-ficha" options={{ title: 'Mi ficha' }} />
      <Stack.Screen name="aprobaciones-estimacion" options={{ title: 'Aprobar estimaciones' }} />
      <Stack.Screen name="asistencia" options={{ title: 'Asistencia' }} />
      <Stack.Screen name="enrolar-rostro" options={{ title: 'Registrar rostro' }} />
      <Stack.Screen name="capacitaciones/index" options={{ title: 'Capacitaciones' }} />
      <Stack.Screen name="capacitaciones/[uuid]" options={{ title: 'Capacitación' }} />
      <Stack.Screen name="pqr/index" options={{ title: 'PQR' }} />
      <Stack.Screen name="pqr/nueva" options={{ title: 'Nueva PQR' }} />
      <Stack.Screen name="pqr/[uuid]" options={{ title: 'PQR' }} />
    </Stack>
    {usaRostro && <FaceEngine />}
    </>
  );
}
