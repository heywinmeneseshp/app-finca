import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import apiRequest from '@/api/client';
import { kvDelete, kvGet, kvSet } from '@/services/db';

// Notificaciones push (Expo): el celular registra su token en la API y la API avisa a los usuarios que corresponde
// (p. ej. re-estimaciones por aprobar a los usuarios y roles elegidos en la configuración de estimaciones).
const CLAVE_TOKEN = 'push.token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

async function obtenerToken(): Promise<string | null> {
  if (!Device.isDevice) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Avisos', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  return data;
}

export const pushService = {
  /** Registra el celular para recibir notificaciones. No lanza errores (sin red, sin permiso o en Expo Go simplemente no registra). */
  async registrar(): Promise<void> {
    try {
      const token = await obtenerToken();
      if (!token) return;
      await kvSet(CLAVE_TOKEN, token);
      await apiRequest('/push/token', { method: 'POST', body: { token, plataforma: Platform.OS === 'ios' ? 'ios' : 'android' } });
    } catch {
      // sin conexión: se reintenta al abrir la app
    }
  },

  /** Al cerrar sesión: el celular deja de recibir las notificaciones del usuario. */
  async quitar(): Promise<void> {
    const token = await kvGet(CLAVE_TOKEN);
    if (!token) return;
    try {
      await apiRequest('/push/token/quitar', { method: 'POST', body: { token } });
    } catch {
      // Sin conexión: la API lo borrará cuando Expo informe que el token ya no sirve.
    }
    await kvDelete(CLAVE_TOKEN);
  },
};

export default pushService;
