import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { EstadoDeCandidatura } from './dominio';
import { ETIQUETAS } from './etiquetas';
import { CAMPOS_EDITABLES, CambiosDeCandidatura, OpcionesDeEdicion } from './edicion';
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

  /** El aviso de la pantalla enseña el mensaje del error: que se entienda. */
  private async pedir<T>(peticion: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(peticion);
    } catch (e) {
      if (!(e instanceof HttpErrorResponse)) throw e;
      throw new Error(explicacion(e));
    }
  }
}

/** Lo que se le dice a la persona. El 400 y el 409 traen un motivo util; el resto, no. */
function explicacion(e: HttpErrorResponse): string {
  if (e.status === 401) {
    return $localize`:Error al guardar con la sesion caducada@@editor.api.sesion:Tu sesión ha caducado. Vuelve a entrar y guarda otra vez.`;
  }
  if (e.status === 404) {
    return $localize`:Error al guardar una candidatura que no esta@@editor.api.noExiste:Esta candidatura ya no existe en tu lista. Recarga la página.`;
  }
  if (e.status === 503) {
    return $localize`:Error al guardar con el servicio caido@@editor.api.noDisponible:El servicio no está disponible (503). Vuelve a intentarlo en un momento.`;
  }
  const cuerpo = e.error as { error?: string; estado_actual?: string } | null;
  if (!cuerpo?.error) {
    return $localize`:Error de cv-server con su codigo HTTP@@editor.api.respuesta:El servidor respondió ${e.status}:estado:`;
  }
  // El servidor nombra el campo por su clave (telefonoContacto): aqui, como en la ficha.
  const motivo = cuerpo.error.replace(/^(\w+):/, (todo, clave: string) => {
    const etiqueta = CAMPOS_EDITABLES.find((c) => c.clave === clave)?.etiqueta;
    return etiqueta ? `${etiqueta}:` : todo;
  });
  if (!cuerpo.estado_actual) return motivo;
  const estado = cuerpo.estado_actual;
  return `${motivo}. ${$localize`:Estado que tiene la candidatura cuando no se puede cambiar@@editor.api.estadoActual:Ahora está en: ${estado}:estado:.`}`;
}
