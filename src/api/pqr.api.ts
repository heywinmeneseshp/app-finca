import { apiRequest } from '@/api/client';

// PQR (peticiones, quejas, reclamos y sugerencias): cualquier usuario envía y ve las suyas.
// Ver api-rest-corbana/src/services/sistema/pqr.service.js. En esta app se envían sin archivos (no tiene selector de fotos).
export type TipoPqr = 'PETICION' | 'QUEJA' | 'RECLAMO' | 'SUGERENCIA';
export type EstadoPqr = 'ABIERTA' | 'EN_PROCESO' | 'CERRADA';

export const TIPO_PQR_TEXTO: Record<TipoPqr, string> = { PETICION: 'Petición', QUEJA: 'Queja', RECLAMO: 'Reclamo', SUGERENCIA: 'Sugerencia' };
export const ESTADO_PQR_TEXTO: Record<EstadoPqr, string> = { ABIERTA: 'Abierta', EN_PROCESO: 'En proceso', CERRADA: 'Cerrada' };
export const ESTADO_PQR_COLOR: Record<EstadoPqr, string> = { ABIERTA: '#b45309', EN_PROCESO: '#0369a1', CERRADA: '#475569' };

export interface SoportePqr {
  uuid: string;
  nombre: string;
  mime: string | null;
}

export interface PqrItem {
  uuid: string;
  numero: number;
  tipo: TipoPqr;
  asunto: string;
  descripcion: string;
  estado: EstadoPqr;
  creadaEn: string;
  cantidadRespuestas?: number;
}

export interface PqrDetalle extends PqrItem {
  mensajes: { uuid: string; mensaje: string | null; esRespuesta: boolean; usuario: string | null; fecha: string; soportes: SoportePqr[] }[];
  soportes: SoportePqr[];
}

export const pqrApi = {
  listar: () => apiRequest<{ items: PqrItem[] }>('/pqr', { query: { vista: 'mias' } }),
  detalle: (uuid: string) => apiRequest<PqrDetalle>(`/pqr/${uuid}`),
  crear: (datos: { tipo: TipoPqr; asunto: string; descripcion: string }) => apiRequest<PqrDetalle>('/pqr', { method: 'POST', body: datos }),
  responder: (uuid: string, mensaje: string) => apiRequest<PqrDetalle>(`/pqr/${uuid}/mensajes`, { method: 'POST', body: { mensaje } }),
  rutaSoporte: (uuid: string) => `/pqr/soportes/${uuid}/archivo`,
};
