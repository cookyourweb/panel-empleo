import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { conToken } from '../sesion/con-token';
import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { Sesion } from '../sesion/sesion';
import { EditorApi } from './editor-api';
import { EditorDemo, EditorLocal, elegirEditor } from './editor-de-candidaturas';

const URL_API = 'http://api.prueba';

describe('EditorApi', () => {
  let editor: EditorApi;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        // Un 401 lleva a la pantalla de entrada: tiene que existir.
        provideRouter([{ path: 'entrar', children: [] }]),
        provideHttpClient(withInterceptors([conToken])),
        provideHttpClientTesting(),
        EditorApi,
        { provide: CONFIGURACION_DE_SESION, useValue: { urlApi: URL_API, idCliente: 'cliente' } },
      ],
    });
    editor = TestBed.inject(EditorApi);
    http = TestBed.inject(HttpTestingController);
    const dentro = TestBed.inject(Sesion).entrar('token-ana');
    http.expectOne(`${URL_API}/yo`).flush({ sub: 'ana', email: 'ana@ejemplo.test', nombre: 'ana' });
    await dentro;
  });

  afterEach(() => http.verify());

  it('guarda solo los cambios con PATCH y el token de la sesion', async () => {
    const resultado = editor.guardar('f 1', { notas: 'Hola', verificada: true });
    const peticion = http.expectOne(`${URL_API}/candidaturas/f%201`);

    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ notas: 'Hola', verificada: true });
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-ana');
    peticion.flush({ ok: true });
    await expect(resultado).resolves.toBeUndefined();
  });

  it('si el servidor dice que no, el error lleva su motivo', async () => {
    const resultado = editor.guardar('f1', { estado: 'Entrevista' });
    http
      .expectOne(`${URL_API}/candidaturas/f1`)
      .flush({ ok: false, error: 'ese cambio de estado no se puede hacer desde el panel' }, { status: 409, statusText: 'Conflict' });

    await expect(resultado).rejects.toThrow('ese cambio de estado no se puede hacer desde el panel');
  });

  it('un 400 nombra el campo como se lee en la ficha, no con su clave interna', async () => {
    const resultado = editor.guardar('f1', { telefonoContacto: 'x' });
    http
      .expectOne(`${URL_API}/candidaturas/f1`)
      .flush({ ok: false, error: 'telefonoContacto: tiene que ser un texto' }, { status: 400, statusText: 'Bad Request' });

    await expect(resultado).rejects.toThrow('Teléfono contacto: tiene que ser un texto');
  });

  it('un 409 dice tambien en que estado esta, para saber por que no se puede', async () => {
    const resultado = editor.guardar('f1', { estado: 'Pendiente' });
    http.expectOne(`${URL_API}/candidaturas/f1`).flush(
      { ok: false, error: 'ya llegó a la empresa', estado_actual: 'Enviado' },
      { status: 409, statusText: 'Conflict' },
    );

    await expect(resultado).rejects.toThrow('ya llegó a la empresa. Ahora está en: Enviado.');
  });

  it.each([
    [401, 'Tu sesión ha caducado'],
    [404, 'ya no existe'],
    [503, 'no está disponible'],
  ])('un %i se explica en castellano llano, sin el texto del servidor', async (status, frase) => {
    const resultado = editor.guardar('f1', { notas: 'a' });
    http.expectOne(`${URL_API}/candidaturas/f1`).flush({ ok: false, error: 'servicio no disponible x' }, { status, statusText: 'x' });

    await expect(resultado).rejects.toThrow(frase);
    await expect(resultado).rejects.not.toThrow('servicio no disponible x');
  });

  it('encaje, avisos y fechas llegan al servidor con su tipo', async () => {
    const cambios = { encaje: 0, avisos: [], fechaEnvio: '', fuente: '' };
    const resultado = editor.guardar('f1', cambios);
    const peticion = http.expectOne(`${URL_API}/candidaturas/f1`);

    expect(peticion.request.serializeBody()).toBe('{"encaje":0,"avisos":[],"fechaEnvio":"","fuente":""}');
    peticion.flush({ ok: true });
    await resultado;
  });

  it('deshacer lo pide al servidor, que sabe como estaba, y devuelve ese estado', async () => {
    const resultado = editor.deshacerEstado('f 1');
    const peticion = http.expectOne(`${URL_API}/candidaturas/f%201/deshacer-estado`);

    expect(peticion.request.method).toBe('POST');
    peticion.flush({ ok: true, estado: 'En proceso' });
    expect(await resultado).toBe('En proceso');
  });

  it('el puente local no sabe deshacer: se manda el estado anterior', async () => {
    const pedir = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));

    expect(await new EditorLocal().deshacerEstado('f1', 'Pendiente')).toBe('Pendiente');
    expect(pedir).toHaveBeenCalledWith('/api/candidaturas/f1', expect.objectContaining({ method: 'PATCH', body: '{"estado":"Pendiente"}' }));
    pedir.mockRestore();
  });

  it('sin motivo en la respuesta, el error lleva el codigo', async () => {
    const resultado = editor.eliminar(['a']);
    http.expectOne(`${URL_API}/candidaturas/eliminar`).flush(null, { status: 503, statusText: 'Unavailable' });

    await expect(resultado).rejects.toThrow('503');
  });

  it.each(['eliminar', 'restaurar'] as const)('%s manda los ids y devuelve solo los que salieron', async (accion) => {
    const resultado = editor[accion](['a', 'b']);
    const peticion = http.expectOne(`${URL_API}/candidaturas/${accion}`);

    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ ids: ['a', 'b'] });
    peticion.flush({ hechas: ['a'], fallidas: [{ id: 'b', error: 404 }] }, { status: 207, statusText: 'Multi-Status' });
    expect(await resultado).toEqual(['a']);
  });

  it('trae las opciones de los desplegables y las eliminadas', async () => {
    const opciones = editor.opciones();
    http.expectOne(`${URL_API}/opciones`).flush({ fase: ['Final'] });
    expect(await opciones).toEqual({ fase: ['Final'] });

    const eliminadas = editor.eliminadas();
    const guardada = { cuando: '2026-10-06T08:00:00', registro: { id: 'a', empresa: 'Acme', puesto: 'Dev', estado: 'Pendiente' } };
    http.expectOne(`${URL_API}/candidaturas/eliminadas`).flush([guardada]);
    expect(await eliminadas).toEqual([guardada]);
  });

  it('si la API no responde, no se ofrece editar ni se rompe la tabla', async () => {
    const opciones = editor.opciones();
    http.expectOne(`${URL_API}/opciones`).flush(null, { status: 503, statusText: 'Unavailable' });
    expect(await opciones).toBeNull();

    const eliminadas = editor.eliminadas();
    http.expectOne(`${URL_API}/candidaturas/eliminadas`).flush(null, { status: 503, statusText: 'Unavailable' });
    expect(await eliminadas).toEqual([]);
  });
});

describe('elegirEditor', () => {
  it('en desarrollo sigue el puente local, haya sesion o no', () => {
    expect(elegirEditor(true, true)).toBe(EditorLocal);
    expect(elegirEditor(true, false)).toBe(EditorLocal);
  });

  it('fuera de desarrollo, la API para quien ha entrado y la demo para el resto', () => {
    expect(elegirEditor(false, true)).toBe(EditorApi);
    expect(elegirEditor(false, false)).toBe(EditorDemo);
  });
});
