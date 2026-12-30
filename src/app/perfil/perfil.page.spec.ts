import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ExtractorDeCv } from '../compartido/extractor-de-cv';
import { ResultadoExtraccion } from '../compartido/extraccion';
import { Sesion } from '../sesion/sesion';

import { Busqueda, ErrorDeGuardado, Ficha, ServicioNoDisponible } from './dominio';
import { PerfilPage } from './perfil.page';
import { RepositorioDeMiPerfil } from './repositorio-de-mi-perfil';

const FICHA: Ficha = {
  nombre_cv: 'Vero Serna', email_cv: 'vero@example.com', telefono: '600', linkedin: 'https://linkedin.com/in/v',
  perfil: 'Hago frontend.', cv_master_url: 'https://docs.google.com/en', cv_master_url_es: null,
  evitar: 'soporte, guardias, PHP', activo: true, puede_enlazar_drive: true,
};

const BUSQUEDA: Busqueda = {
  rol: 'Frontend', anios_experiencia: 8, stack: ['angular', 'react'], idiomas: ['es'], ubicacion: 'Madrid',
  modalidad: ['remoto'], salario_min: 60000, salario_moneda: 'EUR', regiones_remoto: ['UE'],
  ciudades_hibrido: ['Madrid'], tarifa_dia_min: 380,
};

describe('PerfilPage', () => {
  const repositorio = { leerFicha: vi.fn(), leerBusqueda: vi.fn(), guardarFicha: vi.fn(), guardarBusqueda: vi.fn(), consentir: vi.fn() };
  const extractor = { subir: vi.fn(), extraer: vi.fn() };
  const sesion = { consentimientosDados: vi.fn() };
  let fixture: ComponentFixture<PerfilPage>;
  let raiz: HTMLElement;

  async function estable(): Promise<void> {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r));
      await fixture.whenStable();
    }
  }

  async function montar(): Promise<void> {
    fixture = TestBed.createComponent(PerfilPage);
    raiz = fixture.nativeElement;
    document.body.appendChild(raiz);
    await estable();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    repositorio.leerFicha.mockResolvedValue(FICHA);
    repositorio.leerBusqueda.mockResolvedValue(BUSQUEDA);
    repositorio.guardarFicha.mockResolvedValue(undefined);
    repositorio.guardarBusqueda.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RepositorioDeMiPerfil, useValue: repositorio },
        { provide: ExtractorDeCv, useValue: extractor },
        { provide: Sesion, useValue: sesion },
      ],
    });
  });

  afterEach(() => raiz?.remove());

  const campo = <T extends HTMLElement = HTMLInputElement>(nombre: string) => raiz.querySelector<T>(`#perfil-${nombre}`)!;

  async function escribir(nombre: string, valor: string): Promise<void> {
    const control = campo(nombre);
    control.value = valor;
    control.dispatchEvent(new Event('input'));
    await estable();
  }

  async function pulsar(selector: string): Promise<void> {
    raiz.querySelector<HTMLElement>(selector)!.click();
    await estable();
  }

  const guardar = () => pulsar('[data-guardar]');
  const chips = (nombre: string) =>
    [...raiz.querySelectorAll(`[data-lista="${nombre}"] [data-etiqueta]`)].map((e) => e.getAttribute('data-etiqueta'));

  it('carga lo que hay en el servidor, sin convertir evitar en lista', async () => {
    await montar();
    expect(campo('nombre_cv').value).toBe('Vero Serna');
    expect(campo<HTMLTextAreaElement>('perfil').value).toBe('Hago frontend.');
    expect(campo('salario_min').value).toBe('60000');
    expect(campo('tarifa_dia_min').value).toBe('380');
    expect(campo<HTMLTextAreaElement>('evitar').value).toBe('soporte, guardias, PHP');
    expect(chips('stack')).toEqual(['angular', 'react']);
    expect(campo('modalidad-remoto').checked).toBe(true);
    expect(campo('activo').checked).toBe(true);
  });

  it('si no puede leer no pinta un formulario vacio (guardarlo borraria datos) y deja reintentar', async () => {
    repositorio.leerFicha.mockRejectedValueOnce(new Error('x'));
    await montar();
    expect(raiz.querySelector('form')).toBeNull();
    expect(raiz.querySelector('[data-error-de-carga][role="alert"]')).not.toBeNull();
    await pulsar('[data-reintentar]');
    expect(campo('nombre_cv').value).toBe('Vero Serna');
  });

  it('sin cambios no escribe nada', async () => {
    await montar();
    await guardar();
    expect(repositorio.guardarFicha).not.toHaveBeenCalled();
    expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
  });

  it('manda solo lo cambiado: un cambio de ficha no toca /perfil', async () => {
    await montar();
    await escribir('telefono', ' 611 ');
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenCalledWith({ telefono: '611' });
    expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
  });

  it('un cambio de busqueda no toca la ficha', async () => {
    await montar();
    await escribir('salario_min', '70000');
    await guardar();
    expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({ salario_min: 70000 });
    expect(repositorio.guardarFicha).not.toHaveBeenCalled();
  });

  it('vaciar un campo manda null; vaciar la tarifa tambien', async () => {
    await montar();
    await escribir('telefono', '');
    await escribir('tarifa_dia_min', '');
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenCalledWith({ telefono: null });
    expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({ tarifa_dia_min: null });
  });

  it('evitar viaja tal cual, con sus comas', async () => {
    await montar();
    await escribir('evitar', 'guardias, soporte, ventas');
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenCalledWith({ evitar: 'guardias, soporte, ventas' });
  });

  it('las ciudades solo se ven con hibrido, y ocultarlas no las borra', async () => {
    await montar();
    expect(raiz.querySelector('[data-lista="ciudades_hibrido"]')).toBeNull();
    await pulsar('#perfil-modalidad-hibrido');
    expect(chips('ciudades_hibrido')).toEqual(['Madrid']);
    await escribir('ciudades_hibrido', 'Barcelona');
    campo('ciudades_hibrido').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await estable();
    await guardar();
    expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({
      modalidad: ['remoto', 'hibrido'], ciudades_hibrido: ['Madrid', 'Barcelona'],
    });
  });

  it('marcar y desmarcar una modalidad no cuenta como cambio', async () => {
    await montar();
    await pulsar('#perfil-modalidad-presencial');
    await pulsar('#perfil-modalidad-presencial');
    await guardar();
    expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
  });

  it('chips con teclado: Enter anade sin enviar el formulario, y cada quitar es un boton con nombre', async () => {
    await montar();
    await escribir('stack', 'vue, svelte');
    const intro = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    campo('stack').dispatchEvent(intro);
    await estable();
    expect(intro.defaultPrevented).toBe(true);
    expect(chips('stack')).toEqual(['angular', 'react', 'vue', 'svelte']);
    expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();

    const quitar = raiz.querySelector<HTMLButtonElement>('[data-quitar="react"]')!;
    expect(quitar.tagName).toBe('BUTTON');
    expect(quitar.type).toBe('button');
    expect(quitar.getAttribute('aria-label')).toContain('react');
    quitar.click();
    await estable();
    expect(chips('stack')).toEqual(['angular', 'vue', 'svelte']);
    expect(document.activeElement).toBe(campo('stack'));
  });

  it('lo escrito en una lista sin pulsar Anadir no se pierde al salir del campo', async () => {
    await montar();
    await escribir('idiomas', 'en');
    campo('idiomas').dispatchEvent(new Event('blur'));
    await estable();
    await guardar();
    expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({ idiomas: ['es', 'en'] });
  });

  it('cada control tiene su etiqueta', async () => {
    await montar();
    await pulsar('#perfil-modalidad-hibrido');
    const controles = [...raiz.querySelectorAll<HTMLInputElement>('input, textarea, select')];
    expect(controles.length).toBeGreaterThan(15);
    expect(controles.filter((c) => !c.id || !raiz.querySelector(`label[for="${c.id}"]`)).map((c) => c.id)).toEqual([]);
  });

  it('el valor no numerico no se envia: error en el campo, anunciado y con el foco', async () => {
    await montar();
    await escribir('salario_min', '60k');
    await escribir('telefono', '611');
    await guardar();
    expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
    expect(repositorio.guardarFicha).not.toHaveBeenCalled();
    const salario = campo('salario_min');
    expect(salario.getAttribute('aria-invalid')).toBe('true');
    expect(raiz.querySelector(`#${salario.getAttribute('aria-describedby')}`)?.getAttribute('role')).toBe('alert');
    expect(document.activeElement).toBe(salario);
  });

  it.each([['anios_experiencia', '61'], ['rol', ' '], ['ubicacion', '']])('no envia %s = "%s"', async (nombre, valor) => {
    await montar();
    await escribir(nombre, valor);
    await guardar();
    expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
    expect(campo(nombre).getAttribute('aria-invalid')).toBe('true');
  });

  it('tras guardar vuelve a leer y pinta lo que dice el servidor', async () => {
    await montar();
    repositorio.leerBusqueda.mockResolvedValue({ ...BUSQUEDA, stack: ['Vue'] });
    await escribir('stack', 'Svelte');
    campo('stack').dispatchEvent(new Event('blur'));
    await estable();
    await guardar();
    expect(chips('stack')).toEqual(['Vue']);
    expect(raiz.querySelector('[data-resultado][role="status"]')?.textContent).toContain('guardado');
  });

  it('«React Native» es un solo chip, al anadirlo y al volver del servidor, con sus mayusculas', async () => {
    const stack = ['angular', 'react', 'React Native'];
    await montar();
    repositorio.leerBusqueda.mockResolvedValue({ ...BUSQUEDA, stack });
    await escribir('stack', 'React Native');
    campo('stack').dispatchEvent(new Event('blur'));
    await estable();
    expect(chips('stack')).toEqual(stack);
    await guardar();
    expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({ stack });
    expect(chips('stack')).toEqual(stack);
    expect(raiz.querySelector('#pista-stack')?.textContent).not.toContain('minúsculas');
  });

  it.each([
    [400, ['email_cv'], 'email_cv'],
    [404, ['evitar'], 'evitar'],
  ])('un %i pinta el error junto a %s y conserva lo escrito', async (estado, campos, nombre) => {
    repositorio.guardarFicha.mockRejectedValue(new ErrorDeGuardado(estado, campos));
    await montar();
    await escribir(nombre, 'algo');
    await guardar();
    expect(campo(nombre).value).toBe('algo');
    expect(campo(nombre).getAttribute('aria-invalid')).toBe('true');
    expect(raiz.querySelector(`#error-${nombre}`)?.textContent?.trim()).not.toBe('');
  });

  it.each([[401], [409], [503], [500]])('un %i se explica en la pagina', async (estado) => {
    repositorio.guardarFicha.mockRejectedValue(new ErrorDeGuardado(estado, []));
    await montar();
    await escribir('telefono', '1');
    await guardar();
    expect(raiz.querySelector('[data-error-general][role="alert"]')?.textContent?.trim()).not.toBe('');
    expect(raiz.querySelector('[data-resultado]')?.textContent?.trim()).toBe('');
  });

  it('un fallo en la busqueda no pierde lo escrito aunque la ficha si se guarde', async () => {
    repositorio.guardarBusqueda.mockRejectedValue(new ErrorDeGuardado(422, ['salario_min']));
    await montar();
    await escribir('salario_min', '99');
    await escribir('telefono', '611');
    repositorio.leerFicha.mockResolvedValue({ ...FICHA, telefono: '611' });
    await guardar();
    expect(campo('salario_min').value).toBe('99');
    expect(campo('salario_min').getAttribute('aria-invalid')).toBe('true');
    expect(raiz.querySelector('[data-resultado]')?.textContent).toContain('una parte');
    repositorio.guardarBusqueda.mockResolvedValue(undefined);
    repositorio.guardarFicha.mockClear();
    await guardar();
    expect(repositorio.guardarBusqueda).toHaveBeenLastCalledWith({ salario_min: 99 });
    expect(repositorio.guardarFicha).not.toHaveBeenCalled();
  });

  it('si guarda pero no puede releer lo dice, y no repite el envio', async () => {
    await montar();
    repositorio.leerFicha.mockRejectedValueOnce(new Error('x'));
    await escribir('telefono', '611');
    await guardar();
    expect(raiz.querySelector('[data-error-general]')?.textContent).toContain('Se ha guardado');
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenCalledTimes(1);
  });

  const INVITADA: Ficha = { ...FICHA, puede_enlazar_drive: false };
  const avisoDeDrive = () => raiz.querySelector('[data-drive-bloqueado]');

  it('con puede_enlazar_drive los enlaces se editan, sin aviso ni boton de quitar', async () => {
    await montar();
    expect(campo('cv_master_url').readOnly).toBe(false);
    expect(campo('cv_master_url_es').readOnly).toBe(false);
    expect(avisoDeDrive()).toBeNull();
    expect(raiz.querySelector('[data-quitar-enlace]')).toBeNull();
  });

  it('sin puede_enlazar_drive: el enlace que hay se ve sin editar, con Quitar; el que no hay no se ofrece', async () => {
    repositorio.leerFicha.mockResolvedValue(INVITADA);
    await montar();
    expect(campo('cv_master_url').readOnly).toBe(true);
    expect(campo('cv_master_url').value).toBe(FICHA.cv_master_url);
    expect(campo('cv_master_url_es')).toBeNull();
    expect(avisoDeDrive()?.textContent).toContain('Las cuentas invitadas suben su CV desde Tu cuenta');
    expect(raiz.querySelector('[data-quitar-enlace="cv_master_url"]')).not.toBeNull();
    expect(raiz.querySelector('[data-quitar-enlace="cv_master_url_es"]')).toBeNull();
  });

  it('Quitar pide confirmacion en la pagina; Cancelar no escribe y devuelve el foco', async () => {
    repositorio.leerFicha.mockResolvedValue(INVITADA);
    await montar();
    await pulsar('[data-quitar-enlace="cv_master_url"]');
    expect(document.activeElement).toBe(raiz.querySelector('[data-confirmar-quitar]'));
    expect(repositorio.guardarFicha).not.toHaveBeenCalled();
    await pulsar('[data-cancelar-quitar]');
    expect(raiz.querySelector('[data-confirmar-quitar]')).toBeNull();
    expect(document.activeElement).toBe(raiz.querySelector('[data-quitar-enlace="cv_master_url"]'));
    expect(repositorio.guardarFicha).not.toHaveBeenCalled();
  });

  it('confirmar manda solo {cv_master_url: null} y conserva lo que se estaba escribiendo', async () => {
    repositorio.leerFicha.mockResolvedValue(INVITADA);
    await montar();
    await escribir('telefono', '611');
    await pulsar('[data-quitar-enlace="cv_master_url"]');
    await pulsar('[data-confirmar-quitar]');
    expect(repositorio.guardarFicha.mock.calls).toEqual([[{ cv_master_url: null }]]);
    expect(campo('cv_master_url')).toBeNull();
    expect(campo('telefono').value).toBe('611');
    expect(raiz.querySelector('[data-resultado]')?.textContent).toContain('quitado');
    expect(document.activeElement).toBe(avisoDeDrive());
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenLastCalledWith({ telefono: '611' });
  });

  it('si no se puede quitar lo explica y el enlace sigue ahi', async () => {
    repositorio.leerFicha.mockResolvedValue(INVITADA);
    repositorio.guardarFicha.mockRejectedValue(new ErrorDeGuardado(503, []));
    await montar();
    await pulsar('[data-quitar-enlace="cv_master_url"]');
    await pulsar('[data-confirmar-quitar]');
    expect(campo('cv_master_url').value).toBe(FICHA.cv_master_url);
    expect(raiz.querySelector('[data-error-general]')?.textContent).toContain('El servicio no está disponible');
  });

  it('puede_enlazar_drive nunca viaja en el PATCH', async () => {
    await montar();
    for (const nombre of ['nombre_cv', 'telefono', 'cv_master_url', 'cv_master_url_es']) await escribir(nombre, 'x');
    await pulsar('#perfil-activo');
    await guardar();
    const enviado = repositorio.guardarFicha.mock.calls[0][0];
    expect(Object.keys(enviado).sort()).toEqual(['activo', 'cv_master_url', 'cv_master_url_es', 'nombre_cv', 'telefono']);
  });

  it('si el servidor rechaza un enlace, pasan a solo lectura y vuelven a su valor', async () => {
    repositorio.guardarFicha.mockRejectedValueOnce(new ErrorDeGuardado(400, ['cv_master_url'], true));
    await montar();
    await escribir('cv_master_url', 'https://docs.google.com/otro');
    await escribir('telefono', '611');
    await guardar();
    expect(campo('cv_master_url').readOnly).toBe(true);
    expect(campo('cv_master_url').value).toBe(FICHA.cv_master_url);
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenLastCalledWith({ telefono: '611' });
  });

  it('al leer con el servicio caido (503) lo dice en claro', async () => {
    repositorio.leerFicha.mockRejectedValueOnce(new ServicioNoDisponible());
    await montar();
    expect(raiz.querySelector('[data-error-de-carga]')?.textContent).toContain('El servicio no está disponible');
    await pulsar('[data-reintentar]');
    expect(campo('nombre_cv').value).toBe('Vero Serna');
  });

  it('desactivar la busqueda avisa y manda activo false', async () => {
    await montar();
    expect(raiz.querySelector('[data-aviso-inactiva]')).toBeNull();
    await pulsar('#perfil-activo');
    expect(raiz.querySelector('[data-aviso-inactiva]')).not.toBeNull();
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenCalledWith({ activo: false });
  });

  it('sin perfil de busqueda: se edita el contacto, no hay campos de busqueda ni evitar', async () => {
    repositorio.leerBusqueda.mockResolvedValue(null);
    await montar();
    expect(campo('rol')).toBeNull();
    expect(campo('evitar')).toBeNull();
    expect(raiz.querySelector('[data-sin-busqueda] a')?.getAttribute('href')).toBe('/alta');
    await escribir('telefono', '611');
    await guardar();
    expect(repositorio.guardarFicha).toHaveBeenCalledWith({ telefono: '611' });
  });

  describe('Rellenar desde mi CV', () => {
    const PROPUESTAS: ResultadoExtraccion = {
      estado: 'propuesta',
      propuestas: [
        { campo: 'rol', valor: 'Tech Lead', cita: 'Tech Lead desde 2020' },
        { campo: 'aniosExperiencia', valor: '12', cita: 'Más de 12 años' },
        { campo: 'stack', valor: 'React, TypeScript, React Native', cita: 'React, TypeScript, React Native' },
        { campo: 'idiomas', valor: 'ES, en', cita: 'Español e inglés' },
        { campo: 'ubicacion', valor: 'Getafe', cita: '<img src=x onerror="alert(1)"> Getafe' },
      ],
    };

    const el = <T extends HTMLElement = HTMLElement>(selector: string) => raiz.querySelector<T>(selector)!;
    const boton = () => el<HTMLButtonElement>('[data-rellenar]');
    const tarjeta = (campo: string) => el(`[data-propuesta="${campo}"]`);
    const enTarjeta = <T extends HTMLElement = HTMLElement>(campo: string, selector: string) =>
      tarjeta(campo).querySelector<T>(selector)!;
    const anuncio = () => el('[data-anuncio-cv]').textContent!.trim();

    async function pulsar(elemento: HTMLElement): Promise<void> {
      elemento.click();
      await estable();
    }

    async function escribir(input: HTMLInputElement, valor: string): Promise<void> {
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      await estable();
    }

    async function rellenar(resultado: ResultadoExtraccion = PROPUESTAS): Promise<void> {
      extractor.extraer.mockResolvedValue(resultado);
      await montar();
      await pulsar(boton());
    }

    const etiquetas = (campo: string) =>
      [...raiz.querySelectorAll(`[data-lista="${campo}"] [data-etiqueta]`)].map((e) => e.getAttribute('data-etiqueta'));

    async function guardar(): Promise<void> {
      await pulsar(el('[data-guardar]'));
    }

    beforeEach(() => {
      repositorio.consentir.mockResolvedValue(undefined);
    });

    it('no lee el CV hasta que se pulsa, y avisa de que usa IA y quien paga', async () => {
      await montar();

      expect(extractor.extraer).not.toHaveBeenCalled();
      expect(boton().textContent!.trim()).toBe('Rellenar desde mi CV');
      expect(boton().type).toBe('button');
      expect(raiz.textContent).toContain('Usa IA. La primera lectura va por nuestra cuenta; con tu clave puedes repetirla.');
    });

    it('sin perfil de busqueda no se ofrece: no habria donde guardar lo propuesto', async () => {
      repositorio.leerBusqueda.mockResolvedValue(null);
      await montar();

      expect(boton()).toBeNull();
    });

    it('mientras lee deshabilita el boton, lo anuncia y no pide dos veces', async () => {
      let resolver!: (r: ResultadoExtraccion) => void;
      extractor.extraer.mockReturnValue(new Promise<ResultadoExtraccion>((r) => (resolver = r)));
      await montar();
      const region = el('[data-anuncio-cv]');
      expect(region.getAttribute('role')).toBe('status');

      boton().click();
      boton().click();
      await estable();

      expect(extractor.extraer).toHaveBeenCalledTimes(1);
      expect(boton().disabled).toBe(true);
      expect(boton().getAttribute('aria-busy')).toBe('true');
      expect(anuncio()).toContain('Leyendo tu CV');

      resolver(PROPUESTAS);
      await estable();
      expect(boton().disabled).toBe(false);
    });

    it('enseña el valor propuesto, la frase del CV y el valor actual de cada campo', async () => {
      await rellenar();

      expect(enTarjeta<HTMLInputElement>('rol', 'input').value).toBe('Tech Lead');
      expect(enTarjeta('rol', '[data-cita]').textContent).toContain('Tech Lead desde 2020');
      expect(enTarjeta('rol', '[data-actual]').textContent).toContain('Frontend');
      expect(enTarjeta('stack', '[data-actual]').textContent).toContain('angular, react');
      expect(raiz.querySelectorAll('[data-propuesta]')).toHaveLength(5);
      expect(el<HTMLInputElement>('#perfil-rol').value).toBe('Frontend');
    });

    it('la frase del CV se pinta como texto, no como HTML', async () => {
      await rellenar();

      expect(enTarjeta('ubicacion', '[data-cita]').textContent).toContain('<img src=x onerror="alert(1)">');
      expect(raiz.querySelector('img')).toBeNull();
    });

    it('aceptar lleva el valor al formulario sin guardar nada', async () => {
      await rellenar();

      await pulsar(enTarjeta('rol', '[data-aceptar]'));

      expect(el<HTMLInputElement>('#perfil-rol').value).toBe('Tech Lead');
      expect(tarjeta('rol').textContent).toContain('Guardar cambios');
      expect(enTarjeta('rol', '[data-aceptar]')).toBeNull();
      expect(document.activeElement).toBe(enTarjeta('rol', '[data-estado]'));
      expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
      expect(repositorio.guardarFicha).not.toHaveBeenCalled();
    });

    it('guardar despues de aceptar usa el guardado de siempre, solo con lo aceptado', async () => {
      await rellenar();
      await pulsar(enTarjeta('rol', '[data-aceptar]'));
      await pulsar(enTarjeta('anios_experiencia', '[data-aceptar]'));

      await guardar();

      expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({ rol: 'Tech Lead', anios_experiencia: 12 });
      expect(repositorio.guardarFicha).not.toHaveBeenCalled();
    });

    it('se puede editar la propuesta antes de aceptarla', async () => {
      await rellenar();

      await escribir(enTarjeta<HTMLInputElement>('rol', 'input'), 'Arquitecta frontend');
      await pulsar(enTarjeta('rol', '[data-aceptar]'));

      expect(el<HTMLInputElement>('#perfil-rol').value).toBe('Arquitecta frontend');
    });

    it('una propuesta vaciada no se puede aceptar', async () => {
      await rellenar();

      await escribir(enTarjeta<HTMLInputElement>('rol', 'input'), '  ');

      expect(enTarjeta<HTMLButtonElement>('rol', '[data-aceptar]').disabled).toBe(true);
    });

    it('Enter en una propuesta no guarda el perfil', async () => {
      await rellenar();

      expect(enTarjeta('rol', 'input').closest('form')).toBeNull();
    });

    it('descartar deja el formulario como estaba', async () => {
      await rellenar();

      await pulsar(enTarjeta('rol', '[data-descartar]'));

      expect(el<HTMLInputElement>('#perfil-rol').value).toBe('Frontend');
      expect(tarjeta('rol').textContent).toContain('Descartado');
      expect(enTarjeta('rol', '[data-aceptar]')).toBeNull();
      expect(document.activeElement).toBe(enTarjeta('rol', '[data-estado]'));
      await guardar();
      expect(repositorio.guardarBusqueda).not.toHaveBeenCalled();
    });

    it('aceptar tecnologias e idiomas añade lo que falta y no reemplaza la lista', async () => {
      await rellenar();

      await pulsar(enTarjeta('stack', '[data-aceptar]'));
      await pulsar(enTarjeta('idiomas', '[data-aceptar]'));

      expect(etiquetas('stack')).toEqual(['angular', 'react', 'TypeScript', 'React Native']);
      expect(etiquetas('idiomas')).toEqual(['es', 'en']);
      expect(el('[data-lista="stack"] [data-quitar="TypeScript"]')).not.toBeNull();
      await guardar();
      expect(repositorio.guardarBusqueda).toHaveBeenCalledWith({
        stack: ['angular', 'react', 'TypeScript', 'React Native'],
        idiomas: ['es', 'en'],
      });
    });

    it('mientras se guarda no se puede aceptar: la relectura lo pisaria', async () => {
      repositorio.guardarBusqueda.mockReturnValue(new Promise(() => {}));
      await rellenar();
      await pulsar(enTarjeta('rol', '[data-aceptar]'));

      await guardar();

      expect(enTarjeta<HTMLButtonElement>('ubicacion', '[data-aceptar]').disabled).toBe(true);
      expect(boton().disabled).toBe(true);
    });

    it.each([
      ['subido', 'el CV que has subido'],
      ['drive', 'CV maestro de Drive'],
    ] as const)('dice de que CV ha leido: %s', async (fuente, texto) => {
      await rellenar({ ...PROPUESTAS, fuente } as ResultadoExtraccion);

      expect(el('[data-fuente]').textContent).toContain(texto);
    });

    it('si el CV no aporta nada, lo dice', async () => {
      await rellenar({ estado: 'propuesta', propuestas: [] });

      expect(el('[data-aviso-cv]').textContent).toContain('No hemos encontrado');
    });

    it('403: explica el consentimiento con el mismo texto del alta, sin dialogos del navegador', async () => {
      const dialogo = vi.spyOn(window, 'confirm');
      await rellenar({ estado: 'manual', motivo: 'indisponible', estadoHttp: 403 });

      expect(el('[data-falta-consentimiento]').textContent).toContain('consentimiento');
      expect(el('app-consentimiento #consentimiento-texto')).not.toBeNull();
      expect(boton().disabled).toBe(true);
      expect(repositorio.consentir).not.toHaveBeenCalled();
      expect(dialogo).not.toHaveBeenCalled();
    });

    async function consentir(): Promise<void> {
      await pulsar(el('#consentimiento-casilla'));
      await pulsar(el('#consentimiento-mayor'));
      await pulsar(el('[data-continuar]'));
    }

    it('403: al consentir registra los dos consentimientos y vuelve a leer', async () => {
      await rellenar({ estado: 'manual', motivo: 'indisponible', estadoHttp: 403 });
      extractor.extraer.mockResolvedValue(PROPUESTAS);

      await consentir();

      expect(repositorio.consentir.mock.calls).toEqual([['almacenar_cv', 'v3'], ['enviar_cv_a_ia', 'v3']]);
      expect(sesion.consentimientosDados).toHaveBeenCalled();
      expect(extractor.extraer).toHaveBeenCalledTimes(2);
      expect(el('app-consentimiento')).toBeNull();
      expect(tarjeta('rol')).not.toBeNull();
    });

    it('403: si no se puede registrar el consentimiento no se lee el CV', async () => {
      repositorio.consentir.mockRejectedValue(new Error('x'));
      await rellenar({ estado: 'manual', motivo: 'indisponible', estadoHttp: 403 });

      await consentir();

      expect(el('app-consentimiento .error')).not.toBeNull();
      expect(sesion.consentimientosDados).not.toHaveBeenCalled();
      expect(extractor.extraer).toHaveBeenCalledTimes(1);
    });

    it('403: «a mano» cierra el consentimiento sin registrar nada', async () => {
      await rellenar({ estado: 'manual', motivo: 'indisponible', estadoHttp: 403 });

      await pulsar(el('[data-a-mano]'));

      expect(el('app-consentimiento')).toBeNull();
      expect(boton().disabled).toBe(false);
      expect(repositorio.consentir).not.toHaveBeenCalled();
    });

    it('404: manda a subir el CV en Tu cuenta', async () => {
      await rellenar({ estado: 'manual', motivo: 'indisponible', estadoHttp: 404 });

      expect(el('[data-aviso-cv]').textContent).toContain('Sube tu CV en Tu cuenta');
      expect(el('[data-aviso-cv] a[href="/cuenta"]')).not.toBeNull();
    });

    it('503: dice que el servicio no esta disponible y deja probar otra vez', async () => {
      await rellenar({ estado: 'manual', motivo: 'indisponible', estadoHttp: 503 });

      expect(el('[data-aviso-cv]').textContent).toContain('El servicio no está disponible ahora mismo');
      expect(boton().disabled).toBe(false);
    });

    it.each([
      ['desactivada', 'desactivada'],
      ['ya_usada', 'Ya has usado tu lectura de bienvenida.'],
      ['tope', 'Se ha alcanzado el tope de gasto común de este mes.'],
      ['demasiadas_lecturas', 'Has hecho muchas lecturas seguidas. Prueba dentro de una hora.'],
      ['clave_invalida', 'Tu clave de IA no funciona. Revísala en Tu cuenta.'],
      ['limite_de_tu_clave', 'Tu clave ha llegado a su límite o no tiene saldo. Revísalo en tu proveedor.'],
      ['proveedor', 'no ha respondido'],
      ['cv_no_disponible', 'No hemos podido abrir tu CV'],
      ['indisponible', 'no podemos leer tu CV'],
    ] as const)('motivo %s: mensaje en claro', async (motivo, texto) => {
      await rellenar({ estado: 'manual', motivo } as ResultadoExtraccion);

      expect(el('[data-aviso-cv]').textContent).toContain(texto);
      expect(raiz.querySelectorAll('[data-propuesta]')).toHaveLength(0);
    });

    it.each(['ya_usada', 'tope'] as const)('%s sin clave guardada: invita a guardarla, con enlace a Tu cuenta', async (motivo) => {
      await rellenar({ estado: 'manual', motivo, puedeConSuClave: true });

      expect(el('[data-aviso-cv]').textContent).toContain('Guarda tu clave de IA en Tu cuenta para repetirla.');
      expect(el('[data-aviso-cv] a[href="/cuenta"]')).not.toBeNull();
    });

    it.each(['ya_usada', 'tope'] as const)('%s sin la marca del servidor: no invita a guardar clave', async (motivo) => {
      await rellenar({ estado: 'manual', motivo });

      expect(el('[data-aviso-cv]').textContent).not.toContain('Guarda tu clave');
      expect(el('[data-aviso-cv] a')).toBeNull();
    });

    it('clave_invalida: enlaza a Tu cuenta para revisarla', async () => {
      await rellenar({ estado: 'manual', motivo: 'clave_invalida' });

      expect(el('[data-aviso-cv] a[href="/cuenta"]')).not.toBeNull();
    });

    it('volver a leer quita el aviso y las propuestas anteriores', async () => {
      await rellenar();
      await pulsar(enTarjeta('rol', '[data-descartar]'));

      await pulsar(boton());

      expect(enTarjeta('rol', '[data-aceptar]')).not.toBeNull();
    });
  });
});
