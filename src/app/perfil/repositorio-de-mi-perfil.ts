import { Busqueda, Ficha } from './dominio';

/** El perfil de quien ha entrado. Los guardados rechazan con ErrorDeGuardado. */
export abstract class RepositorioDeMiPerfil {
  abstract leerFicha(): Promise<Ficha>;
  /** null cuando todavia no hay perfil de busqueda. */
  abstract leerBusqueda(): Promise<Busqueda | null>;
  /** Solo los campos que cambian. */
  abstract guardarFicha(cambios: Partial<Ficha>): Promise<void>;
  /** Solo los campos que cambian: el adaptador se ocupa de no borrar los demas. */
  abstract guardarBusqueda(cambios: Partial<Busqueda>): Promise<void>;
}
