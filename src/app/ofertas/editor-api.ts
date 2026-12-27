import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { EstadoDeCandidatura } from './dominio';
import { CambiosDeCandidatura, OpcionesDeEdicion } from './edicion';
import { EditorDeCandidaturas, EliminadaGuardada } from './editor-de-candidaturas';

/**
 * Los cambios de quien ha entrado, guardados en cv-server. El contrato es el del
 * puente local, asi que la ficha no se entera. El token lo pone el interceptor
 * conToken, y de quien es cada ficha lo decide el servidor.
 */
@Injectable()
export class EditorApi implements EditorDeCandidaturas {
  private readonly http = inject(HttpClient);
  private readonly url = inject(CONFIGURACION_DE_SESION).urlApi;

  /** Sin opciones no se ofrece editar: mejor que un boton que va a fallar. */
  opciones(): Promise<OpcionesDeEdicion | null> {
    return firstValueFrom(this.http.get<OpcionesDeEdicion>(`${this.url}/opciones`)).catch(() => null);
  }

  async guardar(id: string, cambios: CambiosDeCandidatura): Promise<void> {
    await this.pedir(this.http.patch(`${this.url}/candidaturas/${encodeURIComponent(id)}`, cambios));
  }

  /** El servidor sabe como estaba y que fechas puso el cambio: no se le manda un estado. */
  async deshacerEstado(id: string): Promise<EstadoDeCandidatura> {
    const url = `${this.url}/candidaturas/${encodeURIComponent(id)}/deshacer-estado`;
    return (await this.pedir(this.http.post<{ estado: EstadoDeCandidatura }>(url, {}))).estado;
  }

  eliminar(ids: string[]): Promise<string[]> {
    return this.enLote('eliminar', ids);
  }

  restaurar(ids: string[]): Promise<string[]> {
    return this.enLote('restaurar', ids);
  }

  eliminadas(): Promise<EliminadaGuardada[]> {
    return firstValueFrom(this.http.get<EliminadaGuardada[]>(`${this.url}/candidaturas/eliminadas`)).catch(() => []);
  }

  /** Si unas salen y otras no (207), devuelve solo las que salieron: no se finge el resto. */
  private async enLote(accion: 'eliminar' | 'restaurar', ids: string[]): Promise<string[]> {
    const respuesta = await this.pedir(this.http.post<{ hechas: string[] }>(`${this.url}/candidaturas/${accion}`, { ids }));
    return respuesta.hechas;
  }

  /** El aviso de la pantalla enseña el mensaje del error: que sea el motivo del servidor. */
  private async pedir<T>(peticion: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(peticion);
    } catch (e) {
      if (!(e instanceof HttpErrorResponse)) throw e;
      const motivo = (e.error as { error?: string } | null)?.error;
      throw new Error(motivo ?? $localize`:Error de cv-server con su codigo HTTP@@editor.api.respuesta:El servidor respondió ${e.status}:estado:`);
    }
  }
}
