import { Candidatura, ESTADOS, Modalidad, MODALIDADES, Oferta } from './dominio';
import { AYUDAS, ETIQUETAS, IDIOMAS_DE_OFERTA, nombreDeAviso } from './etiquetas';
import { nombreDeEstado } from './nombre-de-estado';

export type ValorDeCampo = string | boolean | number | null | string[];

/** Lo que se cambia al editar: el campo y su valor nuevo. Vacio, false, null o [] lo borra. */
export type CambiosDeCandidatura = Record<string, ValorDeCampo>;

/** Las opciones de cada desplegable, tal como estan en Notion. */
export type OpcionesDeEdicion = Record<string, string[]>;

export type TipoDeEntrada = 'texto' | 'largo' | 'fecha' | 'email' | 'tel' | 'enlace' | 'casilla' | 'opcion' | 'numero' | 'lista';

export interface CampoEditable {
  clave: string;
  etiqueta: string;
  tipo: TipoDeEntrada;
  seccion: 'Cabecera' | 'Oferta' | 'Candidatura' | 'Documentos';
  /** Si vive en la oferta; si no, en la candidatura. */
  enOferta: boolean;
  /** Si lo rellena el sistema: que hace y que se puede corregir. */
  ayuda?: string;
}

const campo = (
  clave: string,
  etiqueta: string,
  tipo: TipoDeEntrada,
  seccion: CampoEditable['seccion'],
  enOferta = seccion === 'Oferta' || seccion === 'Cabecera',
): CampoEditable => ({ clave, etiqueta, tipo, seccion, enOferta, ayuda: (AYUDAS as Record<string, string>)[clave] });

/**
 * Lo que se puede cambiar desde la ficha, en el orden en que se ve.
 *
 * Tiene que coincidir con lo que admite cv-server (rutas_ofertas.py) y con
 * CAMPOS de puente.py: lo que no esta alli se rechaza. Todo lo que el sistema
 * rellena solo se puede corregir aqui. No estan los tags, que solo se leen.
 */
export const CAMPOS_EDITABLES: readonly CampoEditable[] = [
  campo('empresa', ETIQUETAS.empresa, 'texto', 'Cabecera'),
  campo('puesto', ETIQUETAS.puesto, 'texto', 'Cabecera'),
  campo('enlace', ETIQUETAS.linkOferta, 'enlace', 'Cabecera'),
  campo('fuente', ETIQUETAS.fuente, 'texto', 'Oferta'),
  campo('idioma', ETIQUETAS.idioma, 'opcion', 'Oferta'),
  campo('modalidad', ETIQUETAS.modalidad, 'opcion', 'Oferta'),
  campo('ubicacion', ETIQUETAS.ubicacion, 'texto', 'Oferta'),
  campo('salario', ETIQUETAS.salario, 'texto', 'Oferta'),
  campo('fechaPublicacion', ETIQUETAS.fechaPublicacion, 'fecha', 'Oferta'),
  campo('tipoContrato', ETIQUETAS.tipoContrato, 'texto', 'Oferta'),
  campo('modoContratacion', ETIQUETAS.modoContratacion, 'opcion', 'Oferta'),
  campo('verificada', ETIQUETAS.verificada, 'casilla', 'Oferta'),
  campo('palabrasClave', ETIQUETAS.palabrasClave, 'largo', 'Oferta'),
  campo('descripcion', ETIQUETAS.descripcion, 'largo', 'Oferta'),
  campo('estado', ETIQUETAS.estado, 'opcion', 'Candidatura'),
  campo('encaje', ETIQUETAS.encaje, 'numero', 'Candidatura'),
  campo('avisos', ETIQUETAS.avisos, 'lista', 'Candidatura'),
  campo('fase', ETIQUETAS.fase, 'opcion', 'Candidatura'),
  campo('viaEnvio', ETIQUETAS.viaEnvio, 'opcion', 'Candidatura'),
  campo('fechaEnvio', ETIQUETAS.fechaEnvio, 'fecha', 'Candidatura'),
  campo('seguimiento', ETIQUETAS.seguimiento, 'fecha', 'Candidatura'),
  campo('fechaEntrevista', ETIQUETAS.fechaEntrevista, 'fecha', 'Candidatura'),
  campo('formatoTecnico', ETIQUETAS.formatoTecnico, 'opcion', 'Candidatura'),
  campo('nombreContacto', ETIQUETAS.nombreContacto, 'texto', 'Candidatura'),
  campo('telefonoContacto', ETIQUETAS.telefonoContacto, 'tel', 'Candidatura'),
  campo('emailEmpresa', ETIQUETAS.emailEmpresa, 'email', 'Candidatura'),
  campo('emailEnviado', ETIQUETAS.emailEnviado, 'email', 'Candidatura'),
  campo('notas', ETIQUETAS.notas, 'largo', 'Candidatura'),
  campo('cv', ETIQUETAS.cvGeneradoEnlace, 'enlace', 'Documentos'),
  campo('carta', ETIQUETAS.cartaDePresentacion, 'largo', 'Documentos'),
  campo('cvUsado', ETIQUETAS.cvUsado, 'texto', 'Documentos'),
  campo('prep', ETIQUETAS.preparacionEnlace, 'enlace', 'Documentos'),
  campo('avisoAutonoma', ETIQUETAS.avisoAutonomaEnCarta, 'casilla', 'Documentos'),
];

/**
 * Las que decide el panel y no Notion. Aprobado no se ofrece: a mano haria que
 * el sistema generase un CV.
 */
export const OPCIONES_FIJAS: OpcionesDeEdicion = {
  modalidad: [...MODALIDADES],
  idioma: ['es', 'en'],
  estado: ESTADOS.filter((e) => e !== 'Aprobado'),
};

/** Los que caben en una puntuacion (cv-server: MAXIMO_ENCAJE). */
const MAXIMO_ENCAJE = 2000;
/** Limites de cv-server para los avisos. */
export const MAXIMO_AVISOS = 50;
export const MAXIMO_AVISO = 200;

/** Como se lee una opcion de un desplegable; lo que se guarda es el valor. */
export function nombreDeOpcion(clave: string, valor: string): string {
  if (clave === 'idioma') return IDIOMAS_DE_OFERTA[valor as keyof typeof IDIOMAS_DE_OFERTA] ?? valor;
  if (clave === 'estado') return nombreDeEstado(valor as Candidatura['estado']);
  return valor;
}

export { nombreDeAviso };

type Lugar = Record<string, unknown>;

function lugarDe(una: Candidatura | { oferta: Oferta }, def: CampoEditable): Lugar {
  return (def.enOferta ? una.oferta : una) as unknown as Lugar;
}

/** Un valor por campo editable, con los vacios en blanco para poder rellenarlos. */
export function valoresEditables(una: Candidatura): CambiosDeCandidatura {
  const valores: CambiosDeCandidatura = {};
  for (const def of CAMPOS_EDITABLES) {
    const valor = lugarDe(una, def)[def.clave];
    if (def.tipo === 'casilla') {
      valores[def.clave] = valor === true;
    } else if (def.tipo === 'lista') {
      valores[def.clave] = Array.isArray(valor) ? [...(valor as string[])] : [];
    } else if (def.tipo === 'numero') {
      valores[def.clave] = typeof valor === 'number' ? String(valor) : '';
    } else {
      valores[def.clave] = typeof valor === 'string' ? valor : '';
    }
  }
  if (una.oferta.idiomaSinDato) {
    valores['idioma'] = '';
  }
  return valores;
}

/** El valor tal como se manda: sin espacios sobrantes y los numeros como numeros. */
function normal(clave: string, valor: ValorDeCampo | undefined): ValorDeCampo | undefined {
  if (typeof valor !== 'string') return valor;
  const texto = valor.trim();
  if (CAMPOS_EDITABLES.find((c) => c.clave === clave)?.tipo === 'numero') {
    return texto === '' ? null : Number(texto);
  }
  return texto;
}

/** Solo lo que cambio. Espacios sobrantes en los extremos no son un cambio. */
export function cambiosEntre(antes: CambiosDeCandidatura, despues: CambiosDeCandidatura): CambiosDeCandidatura {
  const cambios: CambiosDeCandidatura = {};
  for (const [clave, valor] of Object.entries(despues)) {
    const nuevo = normal(clave, valor);
    if (JSON.stringify(nuevo) !== JSON.stringify(normal(clave, antes[clave]))) {
      cambios[clave] = nuevo as ValorDeCampo;
    }
  }
  return cambios;
}

/** Lo que no tiene sentido mandar, dicho antes de mandarlo; null si todo vale. */
export function errorDeBorrador(borrador: CambiosDeCandidatura): string | null {
  const encaje = String(borrador['encaje'] ?? '').trim();
  if (encaje && !(/^-?\d+$/.test(encaje) && Math.abs(Number(encaje)) <= MAXIMO_ENCAJE)) {
    const etiqueta = ETIQUETAS.encaje;
    return $localize`:Puntuacion fuera de rango@@ficha.encajeNoValido:${etiqueta}:campo: tiene que ser un número entero entre -2000 y 2000.`;
  }
  return null;
}

/**
 * La candidatura con los cambios ya puestos, sin tocar la original.
 *
 * Deja el mismo dato que dejaria volver a leerla: lo vaciado desaparece, y una
 * modalidad que el dominio no conoce no entra.
 */
export function aplicarCambios(una: Candidatura, cambios: CambiosDeCandidatura): Candidatura {
  const copia: Candidatura = { ...una, oferta: { ...una.oferta } };
  for (const [clave, valor] of Object.entries(cambios)) {
    const def = CAMPOS_EDITABLES.find((c) => c.clave === clave);
    if (!def) {
      continue;
    }
    const lugar = lugarDe(copia, def);
    const vacio = valor === '' || valor === false || valor === null || (Array.isArray(valor) && !valor.length);
    const desconocida = clave === 'modalidad' && !(MODALIDADES as readonly unknown[]).includes(valor);
    if (clave === 'idioma') {
      // El idioma es obligatorio en el dominio: sin dato, español y anotado.
      copia.oferta.idioma = valor === 'en' ? 'en' : 'es';
      if (vacio) copia.oferta.idiomaSinDato = true;
      else delete copia.oferta.idiomaSinDato;
    } else if (vacio || desconocida) {
      delete lugar[clave];
    } else {
      lugar[clave] = clave === 'modalidad' ? (valor as Modalidad) : valor;
    }
  }
  return copia;
}
