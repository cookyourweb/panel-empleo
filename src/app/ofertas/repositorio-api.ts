import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { Sesion } from '../sesion/sesion';
import { candidaturaDesdeRegistro, RegistroLocal } from './desde-notion';
import { Candidatura } from './dominio';
import { RepositorioDeCandidaturas } from './repositorio-de-candidaturas';

/**
 * Las candidaturas de quien ha entrado, leidas de cv-server. El servidor manda
 * la misma ficha que el fichero local, asi que la traduccion es la misma. El
 * token lo pone el interceptor conToken: aqui solo se conoce la ruta.
 */
@Injectable()
export class RepositorioApi implements RepositorioDeCandidaturas {
  private readonly http = inject(HttpClient);
  private readonly configuracion = inject(CONFIGURACION_DE_SESION);
  private readonly sesion = inject(Sesion);

  readonly alDia = true;

  duena(): string | null {
    return this.sesion.usuaria()?.sub ?? null;
  }

  async listar(): Promise<Candidatura[]> {
    const registros = await firstValueFrom(
      this.http.get<RegistroLocal[]>(`${this.configuracion.urlApi}/candidaturas`),
    );
    return registros.map(candidaturaDesdeRegistro).filter((una): una is Candidatura => una !== null);
  }
}
