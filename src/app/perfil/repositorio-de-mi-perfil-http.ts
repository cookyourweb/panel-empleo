import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { Busqueda, ErrorDeGuardado, Ficha } from './dominio';
import { RepositorioDeMiPerfil } from './repositorio-de-mi-perfil';

type BusquedaDeApi = Busqueda & { evitar?: string | null };

/** El token lo pone el interceptor conToken: aqui solo se conoce la ruta. */
@Injectable()
export class RepositorioDeMiPerfilHttp implements RepositorioDeMiPerfil {
  private readonly http = inject(HttpClient);
  private readonly configuracion = inject(CONFIGURACION_DE_SESION);

  leerFicha(): Promise<Ficha> {
    return firstValueFrom(this.http.get<Ficha>(`${this.configuracion.urlApi}/cuenta/ficha`));
  }

  async leerBusqueda(): Promise<Busqueda | null> {
    try {
      return await this.pedirBusqueda();
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) return null;
      throw error;
    }
  }

  async guardarFicha(cambios: Partial<Ficha>): Promise<void> {
    try {
      await firstValueFrom(this.http.patch(`${this.configuracion.urlApi}/cuenta/ficha`, cambios));
    } catch (error) {
      throw errorDeGuardado(error);
    }
  }

  /**
   * PUT /perfil reemplaza el perfil entero (lo que no viaja se borra), asi que se relee
   * justo antes y se ponen los cambios encima. `evitar` no viaja: el servidor solo lo
   * toca si se le manda, y lo edita la ficha.
   */
  async guardarBusqueda(cambios: Partial<Busqueda>): Promise<void> {
    try {
      const actual = await this.pedirBusqueda();
      await firstValueFrom(this.http.put(`${this.configuracion.urlApi}/perfil`, { ...actual, ...cambios }));
    } catch (error) {
      throw errorDeGuardado(error);
    }
  }

  private async pedirBusqueda(): Promise<Busqueda> {
    const { evitar: _, ...busqueda } = await firstValueFrom(
      this.http.get<BusquedaDeApi>(`${this.configuracion.urlApi}/perfil`),
    );
    return busqueda;
  }
}

/**
 * La ficha responde {error: "campo: motivo"}; PUT /perfil responde 422 con
 * detail[].loc (FastAPI) o con campos[] (Flask).
 */
function errorDeGuardado(error: unknown): ErrorDeGuardado {
  if (!(error instanceof HttpErrorResponse)) return new ErrorDeGuardado(0, []);
  const cuerpo = (error.error ?? {}) as {
    error?: unknown;
    campos?: unknown;
    detail?: unknown;
  };
  const texto = typeof cuerpo.error === 'string' ? cuerpo.error : '';
  let campos: unknown[] = [];
  if (Array.isArray(cuerpo.campos)) campos = cuerpo.campos;
  else if (Array.isArray(cuerpo.detail)) campos = cuerpo.detail.map((d) => d?.loc?.[1]);
  else if (error.status === 404 && texto.includes('perfil de búsqueda')) campos = ['evitar'];
  else campos = [/^(\w+):/.exec(texto)?.[1]];
  return new ErrorDeGuardado(
    error.status,
    [...new Set(campos.filter((campo): campo is string => typeof campo === 'string'))],
    texto.includes('ficheros de Drive'),
  );
}
