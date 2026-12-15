import { apiRequest } from '@/api/client';

// Re-estimaciones de fincas pendientes de aprobación (las mismas de la web: Estimaciones → Pendientes de aprobación).
export interface CambioEstimacion {
  uuid: string;
  finca: { uuid: string; codigo: string; nombre: string } | null;
  semana: { uuid: string; codigo: string } | null;
  cajasAnterior: number;
  cajasNueva: number;
  observaciones: string | null;
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  motivoRechazo: string | null;
  solicitadoPor: { uuid: string; nombre: string } | null;
  resueltoPor: { uuid: string; nombre: string } | null;
  resueltoAt: string | null;
  createdAt: string;
}

export const estimacionApi = {
  cambios: (estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' = 'PENDIENTE') =>
    apiRequest<{ puedeAprobar: boolean; items: CambioEstimacion[] }>(`/estimaciones/cambios?estado=${estado}`),
  aprobar: (uuid: string) => apiRequest(`/estimaciones/cambios/${uuid}/aprobar`, { method: 'POST', body: {} }),
  rechazar: (uuid: string, motivo: string) => apiRequest(`/estimaciones/cambios/${uuid}/rechazar`, { method: 'POST', body: { motivo } }),
};
