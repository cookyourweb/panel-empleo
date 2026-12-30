/**
 * Los estados por los que pasa una candidatura, en el orden en que se avanza.
 *
 * Aprobado es un paso real y no un detalle de Pendiente: el CV y la carta ya
 * estan hechos y solo falta enviarlos. Cada uno pide una accion distinta.
 *
 * Descartado y Rechazado no son lo mismo: el primero lo decide quien busca, el
 * segundo la empresa. Fundirlos perderia el dato de cuantas puertas se cierran
 * fuera y cuantas se cierran dentro.
 */
export const ESTADOS = [
  'Pendiente',
  'Aprobado',
  'En proceso',
  'Enviado',
  'Entrevista',
  'Rechazado',
  'Descartado',
  'Caducada',
  'Contactada directamente',
] as const;

export type EstadoDeCandidatura = (typeof ESTADOS)[number];

/**
 * Los que se pueden poner a mano. Aprobado no: cv-server lo rechaza (409), porque
 * a mano haria que el sistema generase un CV.
 */
export const ESTADOS_MANUALES: readonly EstadoDeCandidatura[] = ESTADOS.filter((e) => e !== 'Aprobado');

export const MODALIDADES = ['Remoto', 'Hibrido', 'Presencial', 'Sin confirmar'] as const;

export type Modalidad = (typeof MODALIDADES)[number];

export type Idioma = 'es' | 'en';

/**
 * La oferta: lo que describe el puesto y no depende de quien lo mire.
 *
 * No lleva estado. El estado es de la candidatura, no de la oferta: una oferta
 * puede existir sin que nadie se haya presentado, y dos personas pueden
 * presentarse a la misma con estados distintos.
 */
export interface Oferta {
  id: string;
  empresa: string;
  puesto: string;
  /** En que idioma esta escrita. Decide en que idioma se genera el curriculum. */
  idioma: Idioma;
  /** Nadie ha dicho el idioma: se muestra español, pero se puede elegir a mano. */
  idiomaSinDato?: true;

  /**
   * Lo que sigue es opcional a proposito: la captacion no siempre lo encuentra.
   * Un campo obligatorio que a veces falta obliga a inventarse un valor, y un
   * valor inventado no se distingue de uno real.
   */
  descripcion?: string;
  enlace?: string;
  ubicacion?: string;
  modalidad?: Modalidad;
  salario?: string;
  /** Fecha ISO (AAAA-MM-DD) en que la empresa publico la oferta. */
  fechaPublicacion?: string;
  tipoContrato?: string;
  modoContratacion?: string;
  palabrasClave?: string;
  /** De donde salio la oferta. */
  fuente?: string;
  /** Las etiquetas, ya unidas por comas: aqui solo se leen. */
  tags?: string;
  /** Que alguien comprobo que la oferta existe de verdad. */
  verificada?: boolean;
}

/**
 * Un trozo del contenido de la pagina de Notion (historial, encaje...).
 *
 * Llega con estructura y no como HTML: asi se pinta con la plantilla, sin
 * innerHTML, y un texto raro en Notion no puede colar nada en el panel.
 */
export const TIPOS_DE_BLOQUE = [
  'titulo',
  'subtitulo',
  'parrafo',
  'vineta',
  'numerado',
  'tarea',
  'cita',
  'codigo',
  'separador',
] as const;

export type TipoDeBloque = (typeof TIPOS_DE_BLOQUE)[number];

export interface Bloque {
  tipo: TipoDeBloque;
  texto: string;
  /** Anidamiento en las listas: 1 es un elemento dentro de otro. */
  nivel?: number;
  /** Solo en las tareas. */
  hecho?: boolean;
}

/** La candidatura: una persona sobre una oferta. Aqui vive el seguimiento. */
export interface Candidatura {
  id: string;
  oferta: Oferta;
  estado: EstadoDeCandidatura;
  /** La puntuacion que calcula el sistema, o la que se pone a mano. 0 es un valor. */
  encaje?: number;
  /** Lo que conviene mirar antes de presentarse: codigos del sistema o texto propio. */
  avisos?: string[];

  /** Por donde se mando: LinkedIn, portal de la empresa, email... */
  viaEnvio?: string;
  /** Fecha ISO (AAAA-MM-DD) en que salio la candidatura. */
  fechaEnvio?: string;
  /** Enlace al CV que se mando, para saber que version vio la empresa. */
  cv?: string;
  /** La carta tal como se mando, con sus saltos de linea. */
  carta?: string;

  /** En que punto del proceso esta, mas fino que el estado. */
  fase?: string;
  /** Fecha ISO del proximo seguimiento. */
  seguimiento?: string;
  fechaEntrevista?: string;
  formatoTecnico?: string;
  nombreContacto?: string;
  telefonoContacto?: string;
  emailEmpresa?: string;
  emailEnviado?: string;
  notas?: string;
  /** De que CV base salio el que se mando. */
  cvUsado?: string;
  /** Enlace a la preparacion de la entrevista. */
  prep?: string;
  /** Que la carta avisa de que se trabaja como autonoma. */
  avisoAutonoma?: boolean;
  /** La ficha original en Notion. */
  notion?: string;
  /** El contenido de la pagina de Notion, si tiene. */
  cuerpo?: Bloque[];
  /** Fecha y hora ISO en que entro en el sistema. Ordena la tabla por defecto. */
  creada?: string;
}
