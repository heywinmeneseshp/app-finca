import { apiRequest } from '@/api/client';

// PQRS (peticiones, quejas, reclamos y sugerencias): cualquier usuario envía y ve las suyas y las que tiene en copia.
// Turnos: quien la envió y los usuarios en copia esperan la respuesta de quien gestiona; mientras tanto, el autor del
// último mensaje puede complementarlo. Cerrada: nadie escribe.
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
  usuario?: { uuid: string; nombre: string } | null;
  cantidadRespuestas?: number;
  /** Alguien más la cambió después de la última vez que la abriste. */
  nueva?: boolean;
}

export interface UsuarioPqr {
  uuid: string;
  nombre: string;
  usuario?: string;
}

export type RolPqr = 'SOLICITANTE' | 'COPIA' | 'GESTION';
export const ROL_PQR_TEXTO: Record<RolPqr, string> = { SOLICITANTE: 'Solicitante', COPIA: 'En copia', GESTION: 'Gestión' };

export interface PqrDetalle extends PqrItem {
  mensajes: { uuid: string; mensaje: string | null; rol: RolPqr; propio: boolean; usuario: string | null; fecha: string; soportes: SoportePqr[] }[];
  soportes: SoportePqr[];
  copias: { uuid: string; nombre: string }[];
  puedeEscribir: boolean;
  puedeComplementar: boolean;
}

export const pqrApi = {
  listar: () => apiRequest<{ items: PqrItem[] }>('/pqr', { query: { vista: 'mias' } }),
  detalle: (uuid: string) => apiRequest<PqrDetalle>(`/pqr/${uuid}`),
  usuarios: () => apiRequest<UsuarioPqr[]>('/pqr/usuarios'),
  crear: (datos: { tipo: TipoPqr; asunto: string; descripcion: string; copias: string[] }) => apiRequest<PqrDetalle>('/pqr', { method: 'POST', body: datos }),
  complementar: (uuid: string, mensaje: string) => apiRequest<PqrDetalle>(`/pqr/${uuid}/complemento`, { method: 'POST', body: { mensaje } }),
  responder: (uuid: string, mensaje: string) => apiRequest<PqrDetalle>(`/pqr/${uuid}/mensajes`, { method: 'POST', body: { mensaje } }),
  rutaSoporte: (uuid: string) => `/pqr/soportes/${uuid}/archivo`,
};
