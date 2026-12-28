import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { ErrorDeGuardado, ServicioNoDisponible } from './dominio';
import { RepositorioDeMiPerfilHttp } from './repositorio-de-mi-perfil-http';

const API = 'http://api.prueba';

const PERFIL = {
  rol: 'Frontend', anios_experiencia: 8, stack: ['angular'], idiomas: ['es', 'en'], ubicacion: 'Madrid',
  modalidad: ['remoto', 'hibrido'], salario_min: 60000, salario_moneda: 'EUR', regiones_remoto: ['UE'],
  ciudades_hibrido: ['Madrid', 'Barcelona'], tarifa_dia_min: 380, evitar: 'soporte, guardias',
};

describe('RepositorioDeMiPerfilHttp', () => {
  let repositorio: RepositorioDeMiPerfilHttp;
  let http: HttpTestingController;
  const tick = () => new Promise((r) => setTimeout(r));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        RepositorioDeMiPerfilHttp,
        { provide: CONFIGURACION_DE_SESION, useValue: { urlApi: API, idCliente: 'cliente' } },
      ],
    });
    repositorio = TestBed.inject(RepositorioDeMiPerfilHttp);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee la ficha con GET /cuenta/ficha', async () => {
    const lectura = repositorio.leerFicha();
    http.expectOne(`${API}/cuenta/ficha`).flush({ nombre_cv: 'Vero', activo: true });
    await expect(lectura).resolves.toEqual({ nombre_cv: 'Vero', activo: true });
  });

  it('sin perfil de busqueda (404) devuelve null; otro fallo se propaga', async () => {
    const sinPerfil = repositorio.leerBusqueda();
    http.expectOne(`${API}/perfil`).flush({}, { status: 404, statusText: 'Not Found' });
    await expect(sinPerfil).resolves.toBeNull();

    const caido = repositorio.leerBusqueda();
    http.expectOne(`${API}/perfil`).flush({}, { status: 503, statusText: 'x' });
    await expect(caido).rejects.toBeDefined();
  });

  it('un 503 al leer la ficha o el perfil es ServicioNoDisponible', async () => {
    const cuerpo = { ok: false, error: 'servicio no disponible' };
    const ficha = repositorio.leerFicha().catch((e) => e);
    http.expectOne(`${API}/cuenta/ficha`).flush(cuerpo, { status: 503, statusText: 'x' });
    await expect(ficha).resolves.toBeInstanceOf(ServicioNoDisponible);

    const perfil = repositorio.leerBusqueda().catch((e) => e);
    http.expectOne(`${API}/perfil`).flush(cuerpo, { status: 503, statusText: 'x' });
    await expect(perfil).resolves.toBeInstanceOf(ServicioNoDisponible);
  });

  it('PUT /perfil manda el perfil COMPLETO y recien leido con solo los cambios encima, sin evitar', async () => {
    const guardado = repositorio.guardarBusqueda({ salario_min: 70000 });
    // Otro proceso cambio el rol despues de cargar la pantalla: no se pisa.
    http.expectOne({ method: 'GET', url: `${API}/perfil` }).flush({ ...PERFIL, rol: 'Lead' });
    await tick();
    const put = http.expectOne({ method: 'PUT', url: `${API}/perfil` });
    const { evitar: _, ...sinEvitar } = PERFIL;
    expect(put.request.body).toEqual({ ...sinEvitar, rol: 'Lead', salario_min: 70000 });
    expect('evitar' in put.request.body).toBe(false);
    put.flush(PERFIL);
    await guardado;
  });

  it('si no puede releer el perfil no hace PUT: nunca un objeto parcial', async () => {
    const guardado = repositorio.guardarBusqueda({ salario_min: 70000 });
    http.expectOne(`${API}/perfil`).flush({}, { status: 503, statusText: 'x' });
    await expect(guardado).rejects.toMatchObject({ estado: 503 });
  });

  it('PATCH /cuenta/ficha manda exactamente los cambios, con las comas de evitar', async () => {
    const guardado = repositorio.guardarFicha({ evitar: 'soporte, guardias, PHP', telefono: null });
    const patch = http.expectOne({ method: 'PATCH', url: `${API}/cuenta/ficha` });
    expect(patch.request.body).toEqual({ evitar: 'soporte, guardias, PHP', telefono: null });
    patch.flush({ ok: true });
    await guardado;
  });

  async function fallo(cuerpo: object, status: number): Promise<ErrorDeGuardado> {
    const guardado = repositorio.guardarFicha({ evitar: 'x' }).catch((e) => e);
    http.expectOne(`${API}/cuenta/ficha`).flush(cuerpo, { status, statusText: 'x' });
    return guardado;
  }

  it('saca el campo de los errores 400 y 404 de la ficha', async () => {
    expect((await fallo({ error: 'email_cv: no parece un email' }, 400)).campos).toEqual(['email_cv']);
    expect((await fallo({ error: 'no tienes perfil de búsqueda todavía' }, 404)).campos).toEqual(['evitar']);
    expect((await fallo({ error: 'no existe' }, 404)).campos).toEqual([]);
  });

  it('reconoce el rechazo de los enlaces de Drive', async () => {
    const error = await fallo({ error: 'cv_master_url_es: tu cuenta no puede enlazar ficheros de Drive; sube tu CV' }, 400);
    expect(error.sinPermisoDeDrive).toBe(true);
    expect((await fallo({ error: 'linkedin: tiene que ser una dirección http o https' }, 400)).sinPermisoDeDrive).toBe(false);
  });

  it.each([
    [{ detail: [{ loc: ['body', 'salario_min'], msg: 'x' }, { loc: ['body', 'stack', 0], msg: 'x' }] }],
    [{ ok: false, campos: ['salario_min', 'stack'] }],
  ])('saca los campos de un 422 de PUT /perfil: %o', async (cuerpo) => {
    const guardado = repositorio.guardarBusqueda({ salario_min: 1 }).catch((e) => e);
    http.expectOne(`${API}/perfil`).flush(PERFIL);
    await tick();
    http.expectOne(`${API}/perfil`).flush(cuerpo, { status: 422, statusText: 'x' });
    const error: ErrorDeGuardado = await guardado;
    expect(error.estado).toBe(422);
    expect(error.campos).toEqual(['salario_min', 'stack']);
  });

  it('registra el consentimiento con POST /consentimientos', async () => {
    const hecho = repositorio.consentir('enviar_cv_a_ia', 'v2');
    const peticion = http.expectOne(`${API}/consentimientos`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ tipo: 'enviar_cv_a_ia', version: 'v2' });
    peticion.flush(null);
    await hecho;
  });
});
