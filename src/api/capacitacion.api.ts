import { apiRequest } from '@/api/client';

// Capacitaciones (se programan en la web; aquí se habilita la marcación, se marca y se toma la asistencia biométrica).
export type EstadoCapacitacion = 'PROGRAMADA' | 'ABIERTA' | 'CERRADA';

export interface PreguntaCapacitacion {
  uuid: string;
  texto: string;
  tipo: 'ABIERTA' | 'OPCIONES';
  opciones: string[];
  /** Tiene respuesta correcta (se califica). */
  califica?: boolean;
}

export interface Calificacion {
  aciertos: number;
  total: number;
  porcentaje: number;
}

export interface ResultadoRespuestas {
  detalle: { pregunta: string; respuesta: string | null; correcta: boolean | null; respuestaCorrecta: string | null }[];
  calificacion: Calificacion | null;
}

export interface InvitadoCapacitacion {
  uuid: string;
  tipo: 'USUARIO' | 'COLABORADOR';
  nombre: string;
  documento: string | null;
  cargo: string | null;
  fincaNombre: string | null;
  asistioEn: string | null;
  metodo: 'APP' | 'BIOMETRICO' | null;
}

export interface CapacitacionResumen {
  uuid: string;
  tema: string;
  fecha: string;
  hora: string | null;
  duracion: string | null;
  capacitadorNombre: string | null;
  estado: EstadoCapacitacion;
  finca: { uuid: string; nombre: string } | null;
  lugar: { uuid: string; nombre: string } | null;
  creador: { uuid: string; nombre: string } | null;
  soyCreador: boolean;
  puedoGestionar: boolean;
  soyInvitado?: boolean;
  miAsistencia?: string | null;
  totalInvitados: number;
  totalAsistentes: number;
  totalPreguntas: number;
  firmada?: boolean;
}

export interface CapacitacionDetalle extends CapacitacionResumen {
  objetivos: string | null;
  temasTratados: string | null;
  enlaces: { titulo: string | null; url: string }[];
  preguntas: PreguntaCapacitacion[];
  invitados: InvitadoCapacitacion[];
  miCalificacion?: Calificacion | null;
}

export interface Respuesta {
  preguntaUuid: string;
  respuesta: string;
}

export type DatoFicha = 'documento' | 'sexo' | 'cargo' | 'firma';
export interface DatosFicha {
  documento?: string;
  sexo?: string;
  cargo?: string;
  firma?: { ancho: number; alto: number; trazos: number[][][] };
}

export interface ResultadoBiometrico {
  estado: 'MARCADA' | 'YA_MARCADA' | 'NO_RECONOCIDA' | 'AMBIGUA' | 'FALTAN_DATOS';
  /** Datos que faltan en la ficha (con estado FALTAN_DATOS). */
  faltan?: DatoFicha[];
  nombre?: string;
  mensaje?: string;
  detalle?: ResultadoRespuestas['detalle'];
  calificacion?: Calificacion | null;
}

export const capacitacionApi = {
  mias: () => apiRequest<{ items: CapacitacionResumen[] }>('/capacitaciones/mias'),
  detalle: (uuid: string) => apiRequest<CapacitacionDetalle>(`/capacitaciones/${uuid}`),
  habilitar: (uuid: string) => apiRequest<CapacitacionDetalle>(`/capacitaciones/${uuid}/habilitar`, { method: 'POST' }),
  cerrar: (uuid: string) => apiRequest<CapacitacionDetalle>(`/capacitaciones/${uuid}/cerrar`, { method: 'POST' }),
  firmar: (uuid: string, firma: { ancho: number; alto: number; trazos: number[][][] }) =>
    apiRequest<CapacitacionDetalle>(`/capacitaciones/${uuid}/firma`, { method: 'POST', body: { firma } }),
  marcar: (uuid: string, respuestas: Respuesta[], datos?: DatosFicha) =>
    apiRequest<{ yaMarcada?: boolean; asistioEn?: string; estado?: 'FALTAN_DATOS'; faltan?: DatoFicha[]; nombre?: string } & Partial<ResultadoRespuestas>>(
      `/capacitaciones/${uuid}/marcar`,
      { method: 'POST', body: { respuestas, ...(datos ? { datos } : {}) } },
    ),
  marcarBiometrico: (uuid: string, descriptor: number[], respuestas: Respuesta[], datos?: DatosFicha) =>
    apiRequest<ResultadoBiometrico>(`/capacitaciones/${uuid}/marcar-biometrico`, { method: 'POST', body: { descriptor, respuestas, ...(datos ? { datos } : {}) } }),
};
