import { inject, isDevMode } from '@angular/core';
import { Routes } from '@angular/router';

import { conPerfil, sinPerfil } from './alta/con-perfil';
import { elegirAdaptadoresDeAlta } from './alta/elegir-adaptadores';
import { ExtractorDeCv } from './compartido/extractor-de-cv';
import { RepositorioDePerfil } from './alta/repositorio-de-perfil';
import { ExtractorDeCvHttp } from './compartido/extractor-de-cv-http';
import { elegirRepositorioDeCuenta } from './cuenta/elegir-repositorio-de-cuenta';
import { RepositorioDeCuenta } from './cuenta/repositorio-de-cuenta';
import { elegirFuenteDeCuota } from './cuota/elegir-fuente-de-cuota';
import { FuenteDeCuota } from './cuota/fuente-de-cuota';
import { elegirListaDeEspera } from './espera/elegir-lista-de-espera';
import { ListaDeEspera } from './espera/lista-de-espera';
import { CandidaturasStore } from './ofertas/candidaturas.store';
import { EditorDeCandidaturas, elegirEditor } from './ofertas/editor-de-candidaturas';
import { elegirFuenteDeEncaje } from './ofertas/elegir-fuente-de-encaje';
import { FuenteDeEncaje } from './ofertas/encaje';
import { elegirRepositorio } from './ofertas/elegir-repositorio';
import { elegirFuenteDeAcciones, FuenteDeAcciones } from './ofertas/fuente-de-acciones';
import { RepositorioDeCandidaturas } from './ofertas/repositorio-de-candidaturas';
import { RepositorioDeMiPerfil } from './perfil/repositorio-de-mi-perfil';
import { RepositorioDeMiPerfilHttp } from './perfil/repositorio-de-mi-perfil-http';
import { ALTA_CON_BACKEND, ENCAJE_CON_BACKEND } from './configuracion';
import { Sesion } from './sesion/sesion';
import { soloConSesion } from './sesion/solo-con-sesion';

/** Which backend-dependent features are exposed. See configuracion.ts. */
export interface InterruptoresDeRutas {
  readonly alta: boolean;
  readonly encaje: boolean;
}

/**
 * Builds the route table. With `alta` off, /alta and /cuenta do not exist (the
 * wildcard sends stray URLs to the welcome page) and /panel skips the profile
 * check, which would only add a /yo round trip that cannot change anything.
 */
export function crearRutas({ alta, encaje }: InterruptoresDeRutas): Routes {
  const adaptadoresDeAlta = elegirAdaptadoresDeAlta(alta);
  const altaYCuenta: Routes = [
    {
      path: 'alta',
      // Con perfil no se repite el alta: sinPerfil manda al panel.
      canActivate: [soloConSesion, sinPerfil],
      title: $localize`:Titulo de la pestana en el alta@@ruta.alta:Tu perfil`,
      providers: [
        { provide: RepositorioDePerfil, useClass: adaptadoresDeAlta.repositorio },
        { provide: ExtractorDeCv, useClass: adaptadoresDeAlta.extractor },
      ],
      loadComponent: () => import('./alta/alta.page').then((m) => m.AltaPage),
    },
    {
      path: 'cuenta',
      canActivate: [soloConSesion],
      title: $localize`:Titulo de la pestana en la cuenta@@ruta.cuenta:Tu cuenta`,
      providers: [{ provide: RepositorioDeCuenta, useClass: elegirRepositorioDeCuenta(alta) }],
      loadComponent: () => import('./cuenta/cuenta.page').then((m) => m.CuentaPage),
    },
    {
      path: 'cuenta/perfil',
      canActivate: [soloConSesion],
      title: $localize`:Titulo de la pestana en mi perfil@@ruta.perfil:Mi perfil`,
      providers: [
        { provide: RepositorioDeMiPerfil, useClass: RepositorioDeMiPerfilHttp },
        { provide: ExtractorDeCv, useClass: ExtractorDeCvHttp },
      ],
      loadComponent: () => import('./perfil/perfil.page').then((m) => m.PerfilPage),
    },
  ];
  return [
    {
      path: '',
      pathMatch: 'full',
      providers: [{ provide: ListaDeEspera, useClass: elegirListaDeEspera(isDevMode()) }],
      title: $localize`:Titulo de la pestana en la pagina de bienvenida@@ruta.bienvenida:Empleo | CookYourWebAI`,
      loadComponent: () => import('./bienvenida/bienvenida.page').then((m) => m.BienvenidaPage),
    },
    {
      path: 'entrar',
      title: $localize`:Titulo de la pestana en la pantalla de entrada@@ruta.entrar:Entrar`,
      loadComponent: () => import('./entrada/entrada.page').then((m) => m.EntradaPage),
    },
    ...(alta ? altaYCuenta : []),
    {
      path: 'panel',
      // Session required in every environment: even the demo is for invited users only.
      // conPerfil va despues: necesita el token y solo redirige ante un "no" claro.
      // Sin backend de alta no se comprueba: no hay perfil que exigir.
      canActivate: alta ? [soloConSesion, conPerfil] : [soloConSesion],
      // El store vive en la ruta y no en cada pantalla: la lista y el detalle
      // comparten las mismas candidaturas, y abrir una no vuelve a pedirlas.
      providers: [
        CandidaturasStore,
        // Factoria y no useClass: la eleccion depende de la sesion, que solo se sabe en ejecucion.
        {
          provide: RepositorioDeCandidaturas,
          useFactory: () => new (elegirRepositorio(isDevMode(), inject(Sesion).activa()))(),
        },
        { provide: FuenteDeAcciones, useClass: elegirFuenteDeAcciones(isDevMode()) },
        {
          provide: EditorDeCandidaturas,
          useFactory: () => new (elegirEditor(isDevMode(), inject(Sesion).activa()))(),
        },
        { provide: FuenteDeEncaje, useClass: elegirFuenteDeEncaje(encaje) },
        // /yo con cuota y /interes son del mismo backend que el alta.
        { provide: FuenteDeCuota, useClass: elegirFuenteDeCuota(alta) },
      ],
      children: [
        {
          path: '',
          title: $localize`:Titulo de la pestana en la tabla@@ruta.candidaturas:Candidaturas`,
          loadComponent: () => import('./ofertas/ofertas.page').then((m) => m.OfertasPage),
        },
        {
          path: 'candidatura/:id',
          title: $localize`:Titulo de la pestana en la ficha@@ruta.candidatura:Candidatura`,
          loadComponent: () => import('./ofertas/detalle.page').then((m) => m.DetallePage),
        },
      ],
    },
    // Unknown routes go to the public welcome page, never to the panel.
    { path: '**', redirectTo: '' },
  ];
}

export const routes: Routes = crearRutas({ alta: ALTA_CON_BACKEND, encaje: ENCAJE_CON_BACKEND });
