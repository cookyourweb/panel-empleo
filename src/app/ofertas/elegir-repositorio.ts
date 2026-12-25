import { Type } from '@angular/core';

import { RepositorioApi } from './repositorio-api';
import { RepositorioDeCandidaturas } from './repositorio-de-candidaturas';
import { RepositorioDemo } from './repositorio-demo';
import { RepositorioLocal } from './repositorio-local';

/**
 * Que adaptador se conecta al puerto.
 *
 * Recibe el entorno y la sesion como argumentos en vez de preguntarlos dentro
 * para poder probar cada rama. La regla que protege: fuera de desarrollo, datos
 * reales solo para quien ha entrado, y solo los suyos (los filtra cv-server).
 */
export function elegirRepositorio(esDesarrollo: boolean, conSesion: boolean): Type<RepositorioDeCandidaturas> {
  if (esDesarrollo) return RepositorioLocal;
  return conSesion ? RepositorioApi : RepositorioDemo;
}
