import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { CONFIGURACION_DE_SESION } from '../sesion/configuracion';
import { FuenteDeCuota } from '../cuota/fuente-de-cuota';
import { FuenteDeCuotaDemo } from '../cuota/fuente-de-cuota-demo';
import { CandidaturasStore } from './candidaturas.store';
import { DetallePage } from './detalle.page';
import { CambiosDeCandidatura } from './edicion';
import { EditorApi } from './editor-api';
import { EditorDeCandidaturas } from './editor-de-candidaturas';
import { FuenteDeEncaje } from './encaje';
import { FuenteDeAcciones, FuenteDeAccionesDemo } from './fuente-de-acciones';
import { FuenteDeEncajeDemo } from './fuente-de-encaje-demo';
import { OfertasPage } from './ofertas.page';
import { RepositorioDemo } from './repositorio-demo';
import { RepositorioDeCandidaturas } from './repositorio-de-candidaturas';

/** Cambiar el estado desde la cabecera de la ficha. Demo: c1 Northwind, Pendiente. */
describe('Estado desde la ficha', () => {
  let guardados: [string, CambiosDeCandidatura][];
  let deshechos: string[];

  const editorFalso = (conEdicion: boolean) => ({
    opciones: async () => (conEdicion ? {} : null),
    guardar: async (id: string, cambios: CambiosDeCandidatura) => {
      guardados.push([id, cambios]);
    },
    deshacerEstado: async (id: string, anterior: string) => {
      deshechos.push(id);
      return anterior;
    },
    eliminar: async (ids: string[]) => ids,
    restaurar: async (ids: string[]) => ids,
    eliminadas: async () => [],
  });

  function configurar(extra: (Provider | EnvironmentProviders)[] = [], conEdicion = true): void {
    localStorage.clear();
    guardados = [];
    deshechos = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        CandidaturasStore,
        { provide: RepositorioDeCandidaturas, useClass: RepositorioDemo },
        { provide: FuenteDeAcciones, useClass: FuenteDeAccionesDemo },
        { provide: FuenteDeEncaje, useClass: FuenteDeEncajeDemo },
        { provide: FuenteDeCuota, useClass: FuenteDeCuotaDemo },
        { provide: EditorDeCandidaturas, useValue: editorFalso(conEdicion) },
        ...extra,
      ],
    });
  }

  function ayudas(fixture: ComponentFixture<unknown>) {
    const pagina = fixture.nativeElement as HTMLElement;
    document.body.appendChild(pagina);
    const estable = async () => {
      await new Promise((listo) => setTimeout(listo));
      await fixture.whenStable();
    };
    const boton = () => pagina.querySelector<HTMLButtonElement>('app-ficha-candidatura [data-estado-ficha]')!;
    const insignia = () => pagina.querySelector('app-ficha-candidatura header .estado')?.getAttribute('data-estado');
    const menu = () => pagina.querySelector<HTMLElement>('app-ficha-candidatura [role="menu"]');
    const opciones = () => [...(menu()?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const nombres = () => opciones().map((o) => o.textContent?.trim());
    const enFoco = () => document.activeElement?.textContent?.trim();
    const tecla = async (key: string, donde: Element = document.activeElement!) => {
      donde.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      await estable();
    };
    const pulsar = async (elemento: HTMLElement) => {
      elemento.click();
      await estable();
    };
    const elegir = async (nombre: string) => {
      await pulsar(boton());
      await pulsar(opciones().find((o) => o.textContent?.trim() === nombre)!);
    };
    const aviso = () => pagina.querySelector('[data-aviso-general]');
    return { pagina, estable, boton, insignia, menu, opciones, nombres, enFoco, tecla, pulsar, elegir, aviso };
  }

  async function panel(id = 'c1', conEdicion = true) {
    configurar([], conEdicion);
    const fixture = TestBed.createComponent(OfertasPage);
    fixture.componentRef.setInput('ficha', id);
    await fixture.whenStable();
    return ayudas(fixture);
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('la etiqueta de estado es un boton de menu, con un nombre que dice el estado y que se puede cambiar', async () => {
    const { boton, insignia, menu } = await panel();

    expect(boton().tagName).toBe('BUTTON');
    expect(boton().type).toBe('button');
    expect(boton().getAttribute('aria-label')).toBe('Estado: Pendiente, cambiar');
    expect(boton().getAttribute('aria-haspopup')).toBe('menu');
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(insignia()).toBe('Pendiente');
    expect(menu()).toBeNull();
  });

  it('sin poder editar, el estado es solo una etiqueta', async () => {
    const { boton, insignia } = await panel('c1', false);

    expect(boton()).toBeNull();
    expect(insignia()).toBe('Pendiente');
  });

  it('mientras se edita la ficha no hay menu: el estado se cambia en el formulario', async () => {
    const { pagina, boton, insignia, pulsar } = await panel();

    await pulsar(pagina.querySelector<HTMLButtonElement>('[data-editar]')!);

    expect(boton()).toBeNull();
    expect(insignia()).toBe('Pendiente');
  });

  it('al abrirlo ofrece los estados de mano menos el actual, sin Aprobado, y el foco entra', async () => {
    const { boton, menu, nombres, enFoco, pulsar } = await panel();

    await pulsar(boton());

    expect(boton().getAttribute('aria-expanded')).toBe('true');
    expect(boton().getAttribute('aria-controls')).toBe(menu()!.id);
    expect(nombres()).toEqual([
      'En proceso',
      'Enviado',
      'Entrevista',
      'Rechazado',
      'Descartado',
      'Caducada',
      'Contactada directamente',
    ]);
    expect(enFoco()).toBe('En proceso');
  });

  it('una que ya esta en Aprobado puede salir de ahi, pero Aprobado no se ofrece', async () => {
    const { boton, nombres, pulsar } = await panel('c13');
    expect(boton().getAttribute('aria-label')).toBe('Estado: Aprobado, cambiar');

    await pulsar(boton());

    expect(nombres()).toHaveLength(8);
    expect(nombres()).not.toContain('Aprobado');
  });

  it('las flechas dan la vuelta, e Inicio y Fin van a los extremos', async () => {
    const { boton, enFoco, pulsar, tecla } = await panel();
    await pulsar(boton());

    await tecla('ArrowDown');
    expect(enFoco()).toBe('Enviado');
    await tecla('ArrowUp');
    await tecla('ArrowUp');
    expect(enFoco()).toBe('Contactada directamente');
    await tecla('ArrowDown');
    expect(enFoco()).toBe('En proceso');
    await tecla('End');
    expect(enFoco()).toBe('Contactada directamente');
    await tecla('Home');
    expect(enFoco()).toBe('En proceso');
  });

  it('con flecha abajo o arriba en el boton se abre en la primera o en la ultima', async () => {
    const { boton, enFoco, tecla } = await panel();

    await tecla('ArrowDown', boton());
    expect(enFoco()).toBe('En proceso');
    await tecla('Escape');

    await tecla('ArrowUp', boton());
    expect(enFoco()).toBe('Contactada directamente');
  });

  it('Escape cierra solo el menu, devuelve el foco al boton y la ficha sigue abierta', async () => {
    const { boton, menu, pulsar, tecla } = await panel();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    await pulsar(boton());

    await tecla('Escape');

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(boton());
    expect(navegar).not.toHaveBeenCalled();
    expect(guardados).toEqual([]);
  });

  it('al irse el foco fuera (Tab o un clic) el menu se cierra', async () => {
    const { pagina, boton, menu, estable, pulsar } = await panel();
    await pulsar(boton());

    pagina.querySelector<HTMLButtonElement>('[data-cerrar]')!.focus();
    await estable();

    expect(menu()).toBeNull();
  });

  it('pulsar dentro con el raton no quita el foco, que en Safari cerraria el menu antes del clic', async () => {
    const { boton, opciones, pulsar } = await panel();
    await pulsar(boton());

    const bajada = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    opciones()[0].dispatchEvent(bajada);

    expect(bajada.defaultPrevented).toBe(true);
  });

  it('el boton tambien cierra el menu que abrio', async () => {
    const { boton, menu, pulsar } = await panel();
    await pulsar(boton());

    await pulsar(boton());

    expect(menu()).toBeNull();
  });

  it('elegir un estado usa el mismo metodo del store que la barra, con solo esa ficha', async () => {
    const { boton, menu, elegir } = await panel();
    const cambiar = vi.spyOn(TestBed.inject(CandidaturasStore), 'cambiarEstado');

    await elegir('Entrevista');

    expect(cambiar).toHaveBeenCalledExactlyOnceWith(['c1'], 'Entrevista');
    expect(guardados).toEqual([['c1', { estado: 'Entrevista' }]]);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(boton());
  });

  it('la etiqueta enseña el estado nuevo, y al deshacer vuelve el de antes', async () => {
    const { pagina, boton, insignia, aviso, elegir, pulsar } = await panel();

    await elegir('Entrevista');

    expect(insignia()).toBe('Entrevista');
    expect(boton().getAttribute('aria-label')).toBe('Estado: Entrevista, cambiar');
    expect(aviso()?.textContent).toContain('1 ficha pasa a Entrevista.');

    await pulsar(pagina.querySelector<HTMLButtonElement>('[data-deshacer]')!);

    expect(deshechos).toEqual(['c1']);
    expect(insignia()).toBe('Pendiente');
    expect(aviso()?.textContent).toContain('Cambio deshecho.');
  });

  it('en la ficha a pantalla completa se cambia igual, con su aviso y su Deshacer', async () => {
    configurar();
    const fixture = TestBed.createComponent(DetallePage);
    fixture.componentRef.setInput('id', 'c1');
    await fixture.whenStable();
    const { pagina, insignia, aviso, elegir, pulsar } = ayudas(fixture);

    await elegir('Enviado');

    expect(guardados).toEqual([['c1', { estado: 'Enviado' }]]);
    expect(insignia()).toBe('Enviado');
    expect(aviso()?.textContent).toContain('1 ficha pasa a Enviado.');

    await pulsar(pagina.querySelector<HTMLButtonElement>('[data-deshacer]')!);

    expect(insignia()).toBe('Pendiente');
  });

  describe('cuando cv-server dice que no', () => {
    const URL_API = 'http://api.prueba';

    async function conServidor(estado: number, cuerpo: object) {
      configurar([
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CONFIGURACION_DE_SESION, useValue: { urlApi: URL_API, idCliente: 'cliente' } },
        { provide: EditorDeCandidaturas, useClass: EditorApi },
      ]);
      const fixture = TestBed.createComponent(OfertasPage);
      fixture.componentRef.setInput('ficha', 'c1');
      fixture.detectChanges();
      const http = TestBed.inject(HttpTestingController);
      http.expectOne(`${URL_API}/opciones`).flush({});
      http.expectOne(`${URL_API}/candidaturas/eliminadas`).flush([]);
      await fixture.whenStable();
      const vista = ayudas(fixture);

      await vista.elegir('En proceso');
      http.expectOne(`${URL_API}/candidaturas/c1`).flush(cuerpo, { status: estado, statusText: 'Error' });
      await vista.estable();
      return vista;
    }

    it('un 409 lo explica con el estado en que esta, sin cambiar la etiqueta ni ofrecer Deshacer', async () => {
      const { pagina, insignia, aviso } = await conServidor(409, {
        error: 'ya llegó a la empresa',
        estado_actual: 'Enviado',
      });

      expect(aviso()?.textContent).toContain('No se pudo: ya llegó a la empresa. Ahora está en: Enviado.');
      expect(insignia()).toBe('Pendiente');
      expect(pagina.querySelector('[data-deshacer]')).toBeNull();
    });

    it('un 503 dice que el servicio no esta disponible', async () => {
      const { insignia, aviso } = await conServidor(503, {});

      expect(aviso()?.textContent).toContain('No se pudo: El servicio no está disponible (503).');
      expect(insignia()).toBe('Pendiente');
    });
  });
});
