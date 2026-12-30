/**
 * El perfil que se edita a mano. Los campos se llaman como en la API (snake_case) a proposito:
 * El servidor nombra el campo que rechaza y PUT /perfil exige casi todos, asi que
 * traducirlos solo abriria la puerta a perder uno por el camino.
 */
import { ModalidadDePerfil, MODALIDADES_DE_PERFIL } from '../alta/dominio';

/** GET/PATCH /cuenta/ficha: contacto, CV maestro, texto del perfil, evitar y activo. */
export interface Ficha {
  nombre_cv: string | null;
  email_cv: string | null;
  telefono: string | null;
  linkedin: string | null;
  perfil: string | null;
  cv_master_url: string | null;
  cv_master_url_es: string | null;
  /** Texto libre: las comas son suyas, no separan nada. */
  evitar: string | null;
  activo: boolean;
  /** Solo lectura: lo decide el servidor y un PATCH que lo lleve responde 400. */
  readonly puede_enlazar_drive: boolean;
}

export type CambiosDeFicha = Partial<Omit<Ficha, 'puede_enlazar_drive'>>;

/** Lectura con la base de datos caida (503): se dice en claro, no como un fallo cualquiera. */
export class ServicioNoDisponible extends Error {}

/** GET/PUT /perfil sin `evitar`, que se edita por la ficha. */
export interface Busqueda {
  rol: string;
  anios_experiencia: number;
  stack: string[];
  idiomas: string[];
  ubicacion: string;
  modalidad: ModalidadDePerfil[];
  salario_min: number;
  salario_moneda: string;
  regiones_remoto: string[];
  ciudades_hibrido: string[];
  tarifa_dia_min: number | null;
}

export const TEXTOS_DE_FICHA = [
  'nombre_cv', 'email_cv', 'telefono', 'linkedin', 'perfil', 'cv_master_url', 'cv_master_url_es', 'evitar',
] as const;
export const TEXTOS_DE_BUSQUEDA = ['rol', 'ubicacion', 'salario_moneda'] as const;
export const NUMEROS_DE_BUSQUEDA = ['anios_experiencia', 'salario_min', 'tarifa_dia_min'] as const;
export const LISTAS_DE_BUSQUEDA = ['stack', 'idiomas', 'regiones_remoto', 'ciudades_hibrido'] as const;

export type TextoDeFicha = (typeof TEXTOS_DE_FICHA)[number];
export type CampoDeTexto =
  | TextoDeFicha
  | (typeof TEXTOS_DE_BUSQUEDA)[number]
  | (typeof NUMEROS_DE_BUSQUEDA)[number];
export type CampoDeLista = (typeof LISTAS_DE_BUSQUEDA)[number];

/** Lo que hay escrito en la pantalla: los numeros son texto hasta que se comprueban. */
export type Borrador = Record<CampoDeTexto, string> &
  Record<CampoDeLista, readonly string[]> & { modalidad: readonly ModalidadDePerfil[]; activo: boolean };

export function borradorDeFicha(ficha: Ficha): Pick<Borrador, TextoDeFicha | 'activo'> {
  const textos = Object.fromEntries(TEXTOS_DE_FICHA.map((campo) => [campo, ficha[campo] ?? '']));
  return { ...(textos as Record<TextoDeFicha, string>), activo: ficha.activo };
}

export function borradorDeBusqueda(busqueda: Busqueda | null): Omit<Borrador, TextoDeFicha | 'activo'> {
  return {
    rol: busqueda?.rol ?? '',
    ubicacion: busqueda?.ubicacion ?? '',
    salario_moneda: busqueda?.salario_moneda ?? '',
    anios_experiencia: String(busqueda?.anios_experiencia ?? ''),
    salario_min: String(busqueda?.salario_min ?? ''),
    tarifa_dia_min: String(busqueda?.tarifa_dia_min ?? ''),
    stack: busqueda?.stack ?? [],
    idiomas: busqueda?.idiomas ?? [],
    regiones_remoto: busqueda?.regiones_remoto ?? [],
    ciudades_hibrido: busqueda?.ciudades_hibrido ?? [],
    modalidad: busqueda?.modalidad ?? [],
  };
}

/** Solo lo que cambio; un texto vaciado viaja como null. */
export function cambiosDeFicha(borrador: Borrador, base: Borrador): CambiosDeFicha {
  const cambios: CambiosDeFicha = {};
  for (const campo of TEXTOS_DE_FICHA) {
    const valor = borrador[campo].trim();
    if (valor !== base[campo].trim()) cambios[campo] = valor || null;
  }
  if (borrador.activo !== base.activo) cambios.activo = borrador.activo;
  return cambios;
}

/** Solo lo que cambio. Se llama despues de `camposInvalidos`, asi que los numeros ya son numeros. */
export function cambiosDeBusqueda(borrador: Borrador, base: Borrador): Partial<Busqueda> {
  const cambios: Partial<Busqueda> = {};
  for (const campo of TEXTOS_DE_BUSQUEDA) {
    const valor = borrador[campo].trim();
    if (valor !== base[campo].trim()) cambios[campo] = valor;
  }
  for (const campo of NUMEROS_DE_BUSQUEDA) {
    const valor = borrador[campo].trim();
    if (valor === base[campo].trim()) continue;
    if (campo === 'tarifa_dia_min') cambios[campo] = valor === '' ? null : Number(valor);
    else cambios[campo] = Number(valor);
  }
  for (const campo of LISTAS_DE_BUSQUEDA) {
    if (JSON.stringify(borrador[campo]) !== JSON.stringify(base[campo])) cambios[campo] = [...borrador[campo]];
  }
  const ordenadas = (lista: readonly ModalidadDePerfil[]) => MODALIDADES_DE_PERFIL.filter((m) => lista.includes(m));
  const modalidad = ordenadas(borrador.modalidad);
  if (modalidad.join() !== ordenadas(base.modalidad).join()) cambios.modalidad = modalidad;
  return cambios;
}

/** Añade a la lista lo que falte de un texto separado por comas; nunca quita ni repite. */
export function anadirSinRepetir(lista: readonly string[], texto: string): string[] {
  const todas = [...lista];
  for (const nuevo of texto.split(',').map((valor) => valor.trim()).filter((valor) => valor !== '')) {
    if (!todas.some((valor) => valor.toLowerCase() === nuevo.toLowerCase())) todas.push(nuevo);
  }
  return todas;
}

export type Invalido = 'obligatorio' | 'numero';

/** Lo que PUT /perfil rechazaria seguro, dicho antes de enviar. */
export function camposInvalidos(borrador: Borrador): Partial<Record<CampoDeTexto, Invalido>> {
  const errores: Partial<Record<CampoDeTexto, Invalido>> = {};
  for (const campo of TEXTOS_DE_BUSQUEDA) {
    if (borrador[campo].trim() === '') errores[campo] = 'obligatorio';
  }
  const entero = (campo: CampoDeTexto, maximo: number) => {
    const valor = borrador[campo].trim();
    if (!/^\d+$/.test(valor) || Number(valor) > maximo) errores[campo] = 'numero';
  };
  entero('anios_experiencia', 60);
  entero('salario_min', 100_000_000);
  if (borrador.tarifa_dia_min.trim() !== '') entero('tarifa_dia_min', 100_000_000);
  return errores;
}

/** Un guardado que el servidor no acepto: estado HTTP y campos que nombro. */
export class ErrorDeGuardado extends Error {
  constructor(
    readonly estado: number,
    readonly campos: readonly string[],
    /** La cuenta no puede enlazar ficheros de Drive (solo las exentas). */
    readonly sinPermisoDeDrive = false,
  ) {
    super(`save failed with ${estado}`);
  }
}
