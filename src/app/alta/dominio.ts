import type { Campo } from '../compartido/extraccion';
import type { TipoDeConsentimiento } from '../compartido/consentimientos';

export const MODALIDADES_DE_PERFIL = ['remoto', 'hibrido', 'presencial'] as const;

export type ModalidadDePerfil = (typeof MODALIDADES_DE_PERFIL)[number];

export interface Perfil {
  rol: string;
  aniosExperiencia: number;
  stack: string[];
  idiomas: string[];
  ubicacion: string;
  modalidad: ModalidadDePerfil[];
  salarioMin: number;
  salarioMoneda: string;
}

// La extraccion y el consentimiento los usa tambien «Mi perfil»: viven en compartido/ y se reexportan aqui.
export { CAMPOS, esCampo, MOTIVOS_MANUAL } from '../compartido/extraccion';
export type { Campo, MotivoManual, Propuesta, ResultadoExtraccion } from '../compartido/extraccion';
export { TIPOS_DE_CONSENTIMIENTO, VERSION_DE_CONSENTIMIENTO } from '../compartido/consentimientos';
export type { TipoDeConsentimiento } from '../compartido/consentimientos';

// La subida del CV la comparten el alta y Tu cuenta: vive en compartido/ y se reexporta aqui.
export { MOTIVOS_DE_SUBIDA, SubidaRechazada } from '../compartido/subida-rechazada';
export type { MotivoDeSubida } from '../compartido/subida-rechazada';
