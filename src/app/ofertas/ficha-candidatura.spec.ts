import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Candidatura } from './dominio';
import { CambiosDeCandidatura, OpcionesDeEdicion } from './edicion';
import { FichaCandidatura } from './ficha-candidatura';

const BASE: Candidatura = {
  id: 'n1',
  estado: 'En proceso',
  oferta: { id: 'o1', empresa: 'Acme', puesto: 'Frontend', idioma: 'en' },
};

async function pintar(
  una: Candidatura,
  edicion?: { opciones: OpcionesDeEdicion; alGuardar: (id: string, cambios: CambiosDeCandidatura) => Promise<void> },
): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(FichaCandidatura);
  fixture.componentRef.setInput('candidatura', una);
  if (edicion) {
    fixture.componentRef.setInput('opciones', edicion.opciones);
    fixture.componentRef.setInput('alGuardar', edicion.alGuardar);
  }
  await fixture.whenStable();
  pintada = fixture;
  return fixture.nativeElement as HTMLElement;
}

let pintada: ComponentFixture<FichaCandidatura>;

async function estable(): Promise<void> {
  await pintada.whenStable();
}

function escribir(ficha: HTMLElement, clave: string, valor: string): void {
  const campo = ficha.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`#editar-${clave}`)!;
  campo.value = valor;
  campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
}

describe('FichaCandidatura', () => {
  it('no carga nada de Google hasta que se pide la vista previa: ni iframe ni peticion', async () => {
    const ficha = await pintar({ ...BASE, cv: 'https://docs.google.com/document/d/abc/edit' });

    expect(ficha.querySelector('iframe')).toBeNull();
    const boton = ficha.querySelector<HTMLButtonElement>('[data-campo="cv"] [data-ver-vista-previa]')!;
    expect(boton.textContent?.trim()).toBe('Ver vista previa');
    expect(boton.type).toBe('button');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    // El enlace plano sigue, para abrirlo en grande o editarlo.
    expect(ficha.querySelector('[data-campo="cv"] a')?.getAttribute('href')).toBe(
      'https://docs.google.com/document/d/abc/edit',
    );
  });

  it('con un clic en "Ver vista previa" enseña el CV dentro de la ficha, para revisarlo sin salir', async () => {
    const ficha = await pintar({ ...BASE, cv: 'https://docs.google.com/document/d/abc/edit' });

    ficha.querySelector<HTMLButtonElement>('[data-ver-vista-previa]')!.click();
    await estable();

    const visor = ficha.querySelector<HTMLIFrameElement>('[data-campo="cv"] iframe');
    expect(visor?.src).toBe('https://docs.google.com/document/d/abc/preview');
    expect(visor?.title).toContain('CV');
    const boton = ficha.querySelector<HTMLButtonElement>('[data-ver-vista-previa]')!;
    expect(boton.textContent?.trim()).toBe('Ocultar vista previa');
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(ficha.querySelector('[data-campo="cv"] a')?.getAttribute('href')).toBe(
      'https://docs.google.com/document/d/abc/edit',
    );
  });

  it('el boton avisa de que Google pondra su contenido, con el aviso asociado al boton', async () => {
    const ficha = await pintar({ ...BASE, cv: 'https://docs.google.com/document/d/abc/edit' });

    const boton = ficha.querySelector<HTMLButtonElement>('[data-ver-vista-previa]')!;
    const aviso = ficha.querySelector(`#${boton.getAttribute('aria-describedby')}`);

    expect(aviso?.textContent).toContain('Google');
  });

  it('pulsar otra vez oculta la vista previa y descarga el iframe', async () => {
    const ficha = await pintar({ ...BASE, cv: 'https://docs.google.com/document/d/abc/edit' });
    ficha.querySelector<HTMLButtonElement>('[data-ver-vista-previa]')!.click();
    await estable();

    ficha.querySelector<HTMLButtonElement>('[data-ver-vista-previa]')!.click();
    await estable();

    expect(ficha.querySelector('iframe')).toBeNull();
  });

  it('al pasar a otra ficha la vista previa vuelve a estar cerrada', async () => {
    const ficha = await pintar({ ...BASE, cv: 'https://docs.google.com/document/d/abc/edit' });
    ficha.querySelector<HTMLButtonElement>('[data-ver-vista-previa]')!.click();
    await estable();

    pintada.componentRef.setInput('candidatura', { ...BASE, id: 'n2', cv: 'https://docs.google.com/document/d/def/edit' });
    await estable();

    expect(ficha.querySelector('iframe')).toBeNull();
  });

  it('un CV fuera de Google se enlaza pero no se incrusta', async () => {
    const ficha = await pintar({ ...BASE, cv: 'https://ejemplo.test/cv' });

    expect(ficha.querySelector('[data-campo="cv"] iframe')).toBeNull();
    expect(ficha.querySelector('[data-campo="cv"] [data-ver-vista-previa]')).toBeNull();
    expect(ficha.querySelector('[data-campo="cv"] a')).not.toBeNull();
  });

  describe('edicion', () => {
    const OPCIONES: OpcionesDeEdicion = { fase: ['CV enviado', 'Entrevista técnica'] };

    it('sin puente no se ofrece editar', async () => {
      const ficha = await pintar(BASE);

      expect(ficha.querySelector('[data-editar]')).toBeNull();
    });

    it('una candidatura que aun no esta en Notion no se puede editar', async () => {
      const ficha = await pintar({ ...BASE, id: 'local-2026-10-05-x' }, { opciones: OPCIONES, alGuardar: async () => undefined });

      expect(ficha.querySelector('[data-editar]')).toBeNull();
    });

    it('Editar convierte la ficha en formulario, con los campos vacios incluidos', async () => {
      const ficha = await pintar(BASE, { opciones: OPCIONES, alGuardar: async () => undefined });

      ficha.querySelector<HTMLButtonElement>('[data-editar]')!.click();
      await estable();

      expect(ficha.querySelector<HTMLInputElement>('#editar-empresa')?.value).toBe('Acme');
      expect(ficha.querySelector<HTMLInputElement>('#editar-ubicacion')?.value).toBe('');
      expect(ficha.querySelector<HTMLInputElement>('#editar-seguimiento')?.type).toBe('date');
      expect(ficha.querySelector('label[for="editar-notas"]')?.textContent).toContain('Notas');
      const fases = [...ficha.querySelectorAll<HTMLOptionElement>('#editar-fase option')].map((o) => o.value);
      expect(fases).toEqual(['', 'CV enviado', 'Entrevista técnica']);
    });

    it('Guardar manda solo lo cambiado y vuelve a la lectura', async () => {
      const guardadas: [string, CambiosDeCandidatura][] = [];
      const ficha = await pintar(BASE, {
        opciones: OPCIONES,
        alGuardar: async (id, cambios) => {
          guardadas.push([id, cambios]);
        },
      });
      ficha.querySelector<HTMLButtonElement>('[data-editar]')!.click();
      await estable();

      escribir(ficha, 'notas', 'Llamar el lunes');
      escribir(ficha, 'fase', 'Entrevista técnica');
      ficha.querySelector<HTMLButtonElement>('[data-guardar]')!.click();
      await estable();

      expect(guardadas).toEqual([['n1', { notas: 'Llamar el lunes', fase: 'Entrevista técnica' }]]);
      expect(ficha.querySelector('form')).toBeNull();
    });

    it('si no se pudo guardar, lo dice y no pierde lo escrito', async () => {
      const ficha = await pintar(BASE, {
        opciones: OPCIONES,
        alGuardar: async () => {
          throw new Error('Notion no responde');
        },
      });
      ficha.querySelector<HTMLButtonElement>('[data-editar]')!.click();
      await estable();

      escribir(ficha, 'notas', 'Algo importante');
      ficha.querySelector<HTMLButtonElement>('[data-guardar]')!.click();
      await estable();

      expect(ficha.querySelector('[role="alert"]')?.textContent).toContain('Notion no responde');
      expect(ficha.querySelector<HTMLTextAreaElement>('#editar-notas')?.value).toBe('Algo importante');
    });

    it('Cancelar descarta lo escrito', async () => {
      const ficha = await pintar(BASE, { opciones: OPCIONES, alGuardar: async () => undefined });
      ficha.querySelector<HTMLButtonElement>('[data-editar]')!.click();
      await estable();

      escribir(ficha, 'notas', 'No quiero esto');
      ficha.querySelector<HTMLButtonElement>('[data-cancelar]')!.click();
      await estable();

      expect(ficha.querySelector('form')).toBeNull();
      expect(ficha.textContent).not.toContain('No quiero esto');
    });

    /** Abre la edicion y recoge lo que se manda al guardar. */
    async function editando(una: Candidatura = BASE) {
      const guardadas: CambiosDeCandidatura[] = [];
      const ficha = await pintar(una, {
        opciones: OPCIONES,
        alGuardar: async (_id, cambios) => {
          guardadas.push(cambios);
        },
      });
      ficha.querySelector<HTMLButtonElement>('[data-editar]')!.click();
      await estable();
      return { ficha, guardadas };
    }

    async function guardarYa(ficha: HTMLElement) {
      ficha.querySelector<HTMLButtonElement>('[data-guardar]')!.click();
      await estable();
    }

    const chips = (ficha: HTMLElement) => [...ficha.querySelectorAll('[data-aviso] span')].map((e) => e.textContent?.trim());

    async function anadirAviso(ficha: HTMLElement, texto: string) {
      escribir(ficha, 'avisos', texto);
      await estable();
      ficha.querySelector<HTMLButtonElement>('[data-anadir-aviso]')!.click();
      await estable();
    }

    it('cada campo nuevo tiene su control: fecha, numero, idioma, texto y lista', async () => {
      const { ficha } = await editando();
      const tipo = (clave: string) => ficha.querySelector<HTMLInputElement>(`#editar-${clave}`)?.type;

      expect(tipo('fechaEnvio')).toBe('date');
      expect(tipo('encaje')).toBe('number');
      expect(tipo('fuente')).toBe('text');
      expect([...ficha.querySelectorAll<HTMLOptionElement>('#editar-idioma option')].map((o) => o.value)).toEqual(['', 'es', 'en']);
      expect(ficha.querySelector('label[for="editar-avisos"]')?.textContent).toContain('Avisos');
    });

    it('el estado se puede poner a mano, salvo Aprobado, que genera un CV', async () => {
      const { ficha, guardadas } = await editando();
      const estados = [...ficha.querySelectorAll<HTMLOptionElement>('#editar-estado option')].map((o) => o.value);

      expect(estados).not.toContain('Aprobado');
      expect(estados).not.toContain('');
      escribir(ficha, 'estado', 'Entrevista');
      await guardarYa(ficha);
      expect(guardadas).toEqual([{ estado: 'Entrevista' }]);
    });

    it('una que ya esta en Aprobado lo enseña, y no lo reenvia si no se toca', async () => {
      const { ficha, guardadas } = await editando({ ...BASE, estado: 'Aprobado' });

      expect(ficha.querySelector<HTMLSelectElement>('#editar-estado')?.value).toBe('Aprobado');
      escribir(ficha, 'notas', 'x');
      await guardarYa(ficha);
      expect(guardadas).toEqual([{ notas: 'x' }]);
    });

    it('cada campo automatico lleva una ayuda que se lee con el campo', async () => {
      const { ficha } = await editando();

      for (const clave of ['estado', 'fechaEnvio', 'fechaEntrevista', 'encaje', 'avisos', 'idioma', 'fuente', 'cv', 'carta', 'cvUsado', 'avisoAutonoma', 'emailEnviado']) {
        const id = ficha.querySelector(`#editar-${clave}`)?.getAttribute('aria-describedby');
        expect(ficha.querySelector(`#${id}`)?.textContent?.trim(), clave).toBeTruthy();
      }
      expect(ficha.querySelector('#editar-notas')?.getAttribute('aria-describedby')).toBeNull();
      expect(ficha.querySelector('#ayuda-fechaEnvio')?.textContent).toContain('Enviado');
    });

    it('quitar y añadir avisos manda la lista que queda', async () => {
      const { ficha, guardadas } = await editando({ ...BASE, avisos: ['salario_bajo', 'ubicacion'] });

      expect(chips(ficha)).toEqual(['Salario bajo', 'Ubicación lejana']);
      const quitar = ficha.querySelector<HTMLButtonElement>('[data-aviso] button')!;
      expect(quitar.getAttribute('aria-label')).toContain('Salario bajo');
      quitar.click();
      await estable();
      await anadirAviso(ficha, '  Piden viajar ');
      expect(ficha.querySelector<HTMLInputElement>('#editar-avisos')?.value).toBe('');
      await guardarYa(ficha);

      expect(guardadas).toEqual([{ avisos: ['ubicacion', 'Piden viajar'] }]);
    });

    it('Enter en el aviso lo añade sin guardar la ficha', async () => {
      const { ficha, guardadas } = await editando();
      escribir(ficha, 'avisos', 'Piden viajar');
      const tecla = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      ficha.querySelector('#editar-avisos')!.dispatchEvent(tecla);
      await estable();

      expect(tecla.defaultPrevented).toBe(true);
      expect(chips(ficha)).toEqual(['Piden viajar']);
      expect(guardadas).toEqual([]);
    });

    it('ni vacios ni repetidos', async () => {
      const { ficha } = await editando({ ...BASE, avisos: ['a'] });

      await anadirAviso(ficha, '   ');
      await anadirAviso(ficha, 'a');

      expect(chips(ficha)).toEqual(['a']);
    });

    it('un aviso escrito y sin añadir no se pierde al guardar', async () => {
      const { ficha, guardadas } = await editando();

      escribir(ficha, 'avisos', 'Piden viajar');
      await guardarYa(ficha);

      expect(guardadas).toEqual([{ avisos: ['Piden viajar'] }]);
    });

    it('el formulario se guarda tambien con su propio boton de envio (Enter)', async () => {
      const { ficha, guardadas } = await editando();

      escribir(ficha, 'notas', 'x');
      ficha.querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
      await estable();

      expect(guardadas).toEqual([{ notas: 'x' }]);
    });

    it('un encaje imposible se dice en la ficha y no se manda nada', async () => {
      const { ficha, guardadas } = await editando();

      escribir(ficha, 'encaje', '5000');
      await guardarYa(ficha);

      expect(ficha.querySelector('[role="alert"]')?.textContent).toContain('-2000');
      expect(guardadas).toEqual([]);
    });

    it('una fecha o un numero a medias no se toma por vaciado', async () => {
      const { ficha, guardadas } = await editando({ ...BASE, fechaEnvio: '2026-09-01' });
      const fecha = ficha.querySelector<HTMLInputElement>('#editar-fechaEnvio')!;

      escribir(ficha, 'fechaEnvio', '');
      Object.defineProperty(fecha, 'validity', { value: { badInput: true } });
      await guardarYa(ficha);

      expect(ficha.querySelector('[role="alert"]')?.textContent).toContain('Fecha envío');
      expect(guardadas).toEqual([]);
    });

    it('lo que cambie por detras mientras se edita no se reenvia como propio', async () => {
      const { ficha, guardadas } = await editando({ ...BASE, fechaEnvio: '2026-09-01' });

      pintada.componentRef.setInput('candidatura', { ...BASE, fechaEnvio: '2026-09-05' });
      await estable();
      escribir(ficha, 'notas', 'x');
      await guardarYa(ficha);

      expect(guardadas).toEqual([{ notas: 'x' }]);
    });

    it('la lectura enseña encaje 0, avisos legibles y la fuente', async () => {
      const ficha = await pintar({ ...BASE, encaje: 0, avisos: ['posible_duplicada', 'otro'], oferta: { ...BASE.oferta, fuente: 'LinkedIn' } });
      const dato = (clave: string) => ficha.querySelector(`[data-campo="${clave}"] dd`)?.textContent?.trim();

      expect(dato('encaje')).toBe('0');
      expect(dato('avisos')).toBe('Posible duplicada, otro');
      expect(dato('fuente')).toBe('LinkedIn');
    });
  });
});
