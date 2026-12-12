export type LetraOpcion = 'A' | 'B' | 'C' | 'D';

export type SeveridadHallazgo = 'problema' | 'observacion';

export type Semaforo = 'verde' | 'amarillo' | 'rojo';

export type ScreenId = 'inicio' | 'auditoria' | 'resultados' | 'registros' | 'exportar';

export interface Banco {
  id: number;
  nombre: string;
  materia: string;
  creado_en: string;
  actualizado_en: string;
  total_reactivos?: number;
  ultima_auditoria_en?: string | null;
  ultimo_resumen?: {
    bien: number;
    observaciones: number;
    problemas: number;
    desbalance: boolean;
  } | null;
}

export interface ReactivoInput {
  pregunta: string;
  opcion_a: string;
  opcion_b: string;
  opcion_c: string;
  opcion_d: string;
  respuesta_correcta: LetraOpcion;
  resultado_aprendizaje: string;
  nivel_cognitivo: string;
}

export interface Reactivo extends ReactivoInput {
  id: number;
  banco_id: number;
  orden: number;
  creado_en: string;
  actualizado_en: string;
}

export interface Hallazgo {
  reglaId: string;
  codigo: number;
  titulo: string;
  severidad: SeveridadHallazgo;
  queSeDetecto: string;
  porQueEsProblema: string;
  sugerencia: string;
}

export interface ReactivoAuditado {
  reactivoId: number;
  orden: number;
  pregunta: string;
  respuestaCorrecta: LetraOpcion;
  semaforo: Semaforo;
  hallazgos: Hallazgo[];
}

export interface DistribucionClaves {
  A: number;
  B: number;
  C: number;
  D: number;
  porcentajes: Record<LetraOpcion, number>;
}

export interface ResultadoAuditoriaBanco {
  totalReactivos: number;
  bienCount: number;
  observacionesCount: number;
  problemasCount: number;
  distribucion: DistribucionClaves;
  desbalanceAlerta: boolean;
  desbalanceLetra: LetraOpcion | null;
  desbalancePorcentaje: number;
  desbalanceDetalle: string;
  desbalanceSugerencia: string;
  reactivos: ReactivoAuditado[];
}

export interface AuditoriaRegistro {
  id: number;
  banco_id: number;
  banco_nombre?: string;
  fecha_hora: string;
  total_reactivos: number;
  bien_count: number;
  observaciones_count: number;
  problemas_count: number;
  desbalance_alerta: boolean;
  desbalance_detalle: string;
  distribucion: DistribucionClaves;
  hallazgos: ReactivoAuditado[];
}

export interface CorreccionRegistro {
  id: number;
  banco_id: number;
  banco_nombre?: string;
  reactivo_id: number;
  reactivo_orden?: number;
  fecha_hora: string;
  resumen_cambio: string;
  antes: ReactivoInput;
  despues: ReactivoInput;
}

export interface RespuestaAlumno {
  alumno: string;
  respuestas: Record<number, string>; // key: orden (1-based) -> 'A'|'B'|'C'|'D'|''
}

export type EstadoPsicometrico = 'adecuado' | 'revisar_extremo' | 'discrimina_reves';

export interface AnalisisReactivoResultado {
  reactivoId: number;
  orden: number;
  pregunta: string;
  respuestaCorrecta: LetraOpcion;
  totalRespuestas: number;
  aciertos: number;
  porcentajeAciertos: number; // 0 - 100
  aciertosTercioAlto: number; // 0 - 100
  aciertosTercioBajo: number; // 0 - 100
  indiceDiscriminacion: number; // -1.00 a 1.00
  semaforo: Semaforo;
  estado: EstadoPsicometrico;
  etiquetaEstado: string;
  explicacionClara: string;
  recomendacion: string;
  conteoOpciones: {
    A: number;
    B: number;
    C: number;
    D: number;
    sinResponder: number;
  };
}

export interface AplicacionExamen {
  id: number;
  banco_id: number;
  banco_nombre?: string;
  grupo: string;
  fecha_aplicacion: string;
  creado_en: string;
  total_alumnos: number;
  promedio_general: number; // 0 - 100
  respuestas: RespuestaAlumno[];
  analisis: AnalisisReactivoResultado[];
}

export type TipoMovimiento =
  | 'banco_creado'
  | 'banco_eliminado'
  | 'reactivo_agregado'
  | 'auditoria_ejecutada'
  | 'reactivo_corregido'
  | 'aplicacion_registrada'
  | 'respaldo_exportado'
  | 'respaldo_importado';

export interface MovimientoRegistro {
  id: number;
  tipo: TipoMovimiento;
  banco_id: number | null;
  banco_nombre: string;
  descripcion: string;
  fecha_hora: string;
}

declare global {
  interface Window {
    examenJustoDesktop?: {
      isElectron: boolean;
      readDatabase: () => Promise<number[] | null>;
      writeDatabase: (bytes: number[]) => Promise<boolean>;
      getDatabasePath: () => Promise<string>;
      printToPdf: () => Promise<boolean>;
    };
  }
}
