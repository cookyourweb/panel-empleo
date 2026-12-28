/**
 * Los campos del perfil que el CV puede proponer.
 *
 * Salario y modalidad NO estan: nunca se extraen, siempre se preguntan
 * (REQ-4.6, REQ-5.3). Que no esten aqui es lo que lo garantiza en tipos.
 */
export const CAMPOS = ['rol', 'aniosExperiencia', 'stack', 'idiomas', 'ubicacion'] as const;

export type Campo = (typeof CAMPOS)[number];

export function esCampo(valor: unknown): valor is Campo {
  return typeof valor === 'string' && (CAMPOS as readonly string[]).includes(valor);
}

/** Un valor propuesto desde el CV, con la frase literal que lo respalda. */
export interface Propuesta {
  campo: Campo;
  valor: string;
  cita: string;
}

/** Por que la extraccion no se hizo y toca el formulario manual. */
export const MOTIVOS_MANUAL = [
  'desactivada',
  'ya_usada',
  'tope',
  'demasiadas_lecturas',
  'clave_invalida',
  'limite_de_tu_clave',
  'proveedor',
  'indisponible',
  'cv_no_disponible',
] as const;

export type MotivoManual = (typeof MOTIVOS_MANUAL)[number];

/** Que CV se leyo, cuando el servidor lo dice. */
export const FUENTES_DE_CV = ['subido', 'drive'] as const;

export type FuenteDeCv = (typeof FUENTES_DE_CV)[number];

/** Codigos que «Mi perfil» explica por separado; el alta solo mira el motivo. */
export const ESTADOS_CON_EXPLICACION = [403, 404, 503] as const;

export type EstadoConExplicacion = (typeof ESTADOS_CON_EXPLICACION)[number];

export type ResultadoExtraccion =
  | { estado: 'propuesta'; propuestas: Propuesta[]; fuente?: FuenteDeCv }
  | {
      estado: 'manual';
      motivo: MotivoManual;
      estadoHttp?: EstadoConExplicacion;
      /** No tiene clave guardada y con la suya podria repetir la lectura. */
      puedeConSuClave?: boolean;
    };
