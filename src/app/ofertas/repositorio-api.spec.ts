import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { conToken } from '../sesion/con-token';
import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { Sesion } from '../sesion/sesion';
import { RepositorioApi } from './repositorio-api';

const URL_API = 'http://api.prueba';

describe('RepositorioApi', () => {
  let repositorio: RepositorioApi;
  let http: HttpTestingController;

  async function entrar(sub = 'ana'): Promise<void> {
    const dentro = TestBed.inject(Sesion).entrar(`token-${sub}`);
    http.expectOne(`${URL_API}/yo`).flush({ sub, email: `${sub}@ejemplo.test`, nombre: sub });
    await dentro;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([conToken])),
        provideHttpClientTesting(),
        RepositorioApi,
        { provide: CONFIGURACION_DE_SESION, useValue: { urlApi: URL_API, idCliente: 'cliente' } },
      ],
    });
    repositorio = TestBed.inject(RepositorioApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee GET /candidaturas con el token de la sesion y lo traduce al dominio', async () => {
    await entrar();
    const resultado = repositorio.listar();
    const peticion = http.expectOne(`${URL_API}/candidaturas`);

    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-ana');
    peticion.flush([
      { id: 'f1', empresa: 'Acme', puesto: 'Dev', estado: 'Enviado a empresa', idioma: 'en', carta: 'Hola' },
      { id: 'f2', empresa: '', puesto: 'sin empresa', estado: 'Pendiente' },
    ]);

    expect(await resultado).toEqual([
      { id: 'f1', estado: 'Enviado', carta: 'Hola', oferta: { id: 'f1', empresa: 'Acme', puesto: 'Dev', idioma: 'en' } },
    ]);
  });

  it('un fallo del servidor no se disfraza de lista vacia', async () => {
    await entrar();
    const resultado = repositorio.listar();
    http.expectOne(`${URL_API}/candidaturas`).flush(null, { status: 503, statusText: 'Unavailable' });

    await expect(resultado).rejects.toMatchObject({ status: 503 });
  });

  it('dice de quien son los datos: de quien haya entrado ahora', async () => {
    expect(repositorio.duena()).toBeNull();
    await entrar('ana');
    expect(repositorio.duena()).toBe('ana');
    TestBed.inject(Sesion).cerrar();
    expect(repositorio.duena()).toBeNull();
  });

  it('volver a leer trae lo recien guardado: el panel relee tras cada cambio', () => {
    expect(repositorio.alDia).toBe(true);
  });
});
