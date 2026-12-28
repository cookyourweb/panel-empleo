import { TipoDeConsentimiento } from '../compartido/consentimientos';
import { Busqueda, CambiosDeFicha, Ficha } from './dominio';

/**
 * El perfil de quien ha entrado. Los guardados rechazan con ErrorDeGuardado; las
 * lecturas, con ServicioNoDisponible si el servidor contesta 503.
 */
export abstract class RepositorioDeMiPerfil {
  abstract leerFicha(): Promise<Ficha>;
  /** null cuando todavia no hay perfil de busqueda. */
  abstract leerBusqueda(): Promise<Busqueda | null>;
  /** Solo los campos que cambian. */
  abstract guardarFicha(cambios: CambiosDeFicha): Promise<void>;
  /** Solo los campos que cambian: el adaptador se ocupa de no borrar los demas. */
  abstract guardarBusqueda(cambios: Partial<Busqueda>): Promise<void>;
  /** El que hace falta para leer el CV. Rechaza si el servidor no lo registro. */
  abstract consentir(tipo: TipoDeConsentimiento, version: string): Promise<void>;
}
