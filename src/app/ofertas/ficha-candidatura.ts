import { Component, computed, effect, ElementRef, inject, input, LOCALE_ID, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { Accion } from './acciones';
import { Bloque, Candidatura, EstadoDeCandidatura } from './dominio';
import {
  CAMPOS_EDITABLES,
  CambiosDeCandidatura,
  cambiosEntre,
  CampoEditable,
  errorDeBorrador,
  MAXIMO_AVISO,
  MAXIMO_AVISOS,
  nombreDeAviso,
  nombreDeOpcion,
  OpcionesDeEdicion,
  OPCIONES_FIJAS,
  valoresEditables,
} from './edicion';
import { EtiquetaEstado } from './etiqueta-estado';
import { MenuDeEstado } from './menu-de-estado';
import { AYUDAS, TITULOS_DE_GRUPO } from './etiquetas';
import { agruparBloques, GrupoDeBloques, seccionesDeFicha } from './ficha-campos';

/**
 * Lo que se sabe de una candidatura, sin saber donde se pinta.
 *
 * La usan la pagina de detalle y el panel lateral de la tabla: si cada una
 * tuviera su copia, acabarian enseñando cosas distintas de la misma oferta.
 * Sigue la ficha de la maqueta aprobada: cabecera, tres grupos de campos y
 * el contenido de la pagina de Notion.
 */
@Component({
  selector: 'app-ficha-candidatura',
  imports: [EtiquetaEstado, MenuDeEstado],
  templateUrl: './ficha-candidatura.html',
  styleUrl: './ficha-candidatura.css',
})
export class FichaCandidatura {
  readonly candidatura = input.required<Candidatura>();
  readonly acciones = input<Accion[]>([]);
  /** Para que quien la contiene pueda nombrarse con el titulo (aria-labelledby). */
  readonly idTitulo = input('titulo-ficha');
  /**
   * Nivel del titular de la ficha. En su propia pantalla es el h1 de la pagina (1) y
   * sus secciones cuelgan como h2; dentro del panel de la tabla, que ya tiene su
   * h1, el titular es un h2 (2) y las secciones h3. Asi nunca se salta un nivel.
   */
  readonly nivel = input<1 | 2>(2);

  /** Sin opciones no hay puente, y sin puente no se ofrece editar. */
  readonly opciones = input<OpcionesDeEdicion | null>(null);
  /** Quien la contiene decide donde se guarda: la ficha solo entrega los cambios. */
  readonly alGuardar = input<((id: string, cambios: CambiosDeCandidatura) => Promise<void>) | null>(null);

  /** Cambiar el estado desde la cabecera, sin abrir el formulario. */
  readonly alCambiarEstado = input<((id: string, estado: EstadoDeCandidatura) => Promise<void>) | null>(null);

  protected readonly editable = computed(
    () => !!this.opciones() && !!this.alGuardar() && !this.candidatura().id.startsWith('local-'),
  );
  protected readonly editando = signal(false);
  /** La vista previa de Drive solo se carga tras pedirla: sin clic no hay peticion a Google. */
  protected readonly vistaPreviaAbierta = signal(false);
  /** Solo el id: que la misma ficha se refresque al guardar no cuenta como cambiar de ficha. */
  private readonly idActual = computed(() => this.candidatura().id);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly borrador = signal<CambiosDeCandidatura>({});
  /** Como estaba al empezar a editar: contra esto se sabe que ha tocado la persona. */
  private base: CambiosDeCandidatura = {};
  /** El aviso que se esta escribiendo, aun sin añadir. */
  protected readonly nuevoAviso = signal('');

  protected readonly ayudaDeOferta = AYUDAS.oferta;
  protected readonly maximoDeAvisos = MAXIMO_AVISOS;
  protected readonly maximoDeAviso = MAXIMO_AVISO;
  protected readonly nombreDeAviso = nombreDeAviso;
  protected readonly nombreDeOpcion = nombreDeOpcion;
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Los campos editables por secciones, en el mismo orden que la lectura. */
  protected readonly gruposEditables = (['Cabecera', 'Oferta', 'Candidatura', 'Documentos'] as const).map((seccion) => ({
    seccion,
    titulo: TITULOS_DE_GRUPO[seccion],
    campos: CAMPOS_EDITABLES.filter((c) => c.seccion === seccion),
  }));

  constructor() {
    // Pasar a otra ficha (Anterior, Siguiente) sale de la edicion: un borrador
    // de una oferta no puede acabar guardado en otra.
    effect(() => {
      this.idActual();
      this.vistaPreviaAbierta.set(false);
      this.editando.set(false);
      this.error.set(null);
    });
  }

  private readonly locale = inject(LOCALE_ID);
  protected readonly ficha = computed(() => seccionesDeFicha(this.candidatura(), this.locale));
  protected readonly grupos = computed(() => agruparBloques(this.candidatura().cuerpo ?? []));

  /** La plantilla no estrecha el tipo en el @else de una lista. */
  protected comoBloque(grupo: GrupoDeBloques): Bloque {
    return grupo as Bloque;
  }

  private readonly sanitizer = inject(DomSanitizer);

  /**
   * Angular no deja poner una direccion en un iframe sin decirle que es de
   * fiar. Solo llegan aqui las que monta vistaPreviaDeCv, nunca una de Notion.
   */
  protected incrustable(vistaPrevia: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(vistaPrevia);
  }

  /** Nombre accesible del formulario: lleva la empresa para distinguirlo de otros. */
  protected descripcionDelFormulario(empresa: string): string {
    return $localize`:Nombre accesible del formulario de edicion@@ficha.formulario.etiqueta:Editar ${empresa}:empresa:`;
  }

  protected descripcionDeQuitar(aviso: string): string {
    const nombre = nombreDeAviso(aviso);
    return $localize`:Nombre accesible del boton que quita un aviso@@ficha.aviso.quitarEtiqueta:Quitar aviso: ${nombre}:aviso:`;
  }

  protected tituloDelVisor(empresa: string): string {
    return $localize`:Titulo del visor incrustado con el CV@@ficha.visor.titulo:CV generado para ${empresa}:empresa:`;
  }

  protected alternarVistaPrevia(): void {
    this.vistaPreviaAbierta.update((abierta) => !abierta);
  }

  protected editar(): void {
    this.base = valoresEditables(this.candidatura());
    this.borrador.set(this.base);
    this.nuevoAviso.set('');
    this.error.set(null);
    this.editando.set(true);
  }

  protected cancelar(): void {
    this.editando.set(false);
    this.error.set(null);
  }

  protected cambiar(clave: string, evento: Event): void {
    const elemento = evento.target as HTMLInputElement;
    const valor = elemento.type === 'checkbox' ? elemento.checked : elemento.value;
    this.borrador.update((b) => ({ ...b, [clave]: valor }));
  }

  /** Las opciones del desplegable, con el valor actual aunque Notion ya no lo tenga. */
  protected opcionesDe(campo: CampoEditable): string[] {
    const lista = OPCIONES_FIJAS[campo.clave] ?? this.opciones()?.[campo.clave] ?? [];
    const actual = this.borrador()[campo.clave];
    return typeof actual === 'string' && actual && !lista.includes(actual) ? [actual, ...lista] : lista;
  }

  protected texto(clave: string): string {
    const valor = this.borrador()[clave];
    return typeof valor === 'string' ? valor : '';
  }

  protected avisos(): string[] {
    const valor = this.borrador()['avisos'];
    return Array.isArray(valor) ? valor : [];
  }

  protected escribirAviso(evento: Event): void {
    this.nuevoAviso.set((evento.target as HTMLInputElement).value);
  }

  protected anadirAviso(): void {
    const aviso = this.nuevoAviso().trim();
    const actuales = this.avisos();
    if (aviso && !actuales.includes(aviso) && actuales.length < MAXIMO_AVISOS) {
      this.borrador.update((b) => ({ ...b, avisos: [...actuales, aviso] }));
    }
    this.nuevoAviso.set('');
  }

  /** El foco vuelve al campo: el boton pulsado deja de existir. */
  protected quitarAviso(aviso: string): void {
    this.borrador.update((b) => ({ ...b, avisos: this.avisos().filter((a) => a !== aviso) }));
    this.raiz.nativeElement.querySelector<HTMLInputElement>('#editar-avisos')?.focus();
  }

  /**
   * Una fecha o un numero a medias llegan como texto vacio: sin mirar esto se
   * tomarian por un campo borrado.
   */
  private campoAMedias(): string | null {
    const roto = [...this.raiz.nativeElement.querySelectorAll('input')].find((i) => i.validity?.badInput);
    const etiqueta = CAMPOS_EDITABLES.find((c) => `editar-${c.clave}` === roto?.id)?.etiqueta;
    return etiqueta
      ? $localize`:Campo escrito a medias@@ficha.campoIncompleto:${etiqueta}:campo: está a medias o no es válido.`
      : null;
  }

  protected async guardar(): Promise<void> {
    if (this.guardando()) return;
    const guardar = this.alGuardar();
    this.anadirAviso();
    const problema = this.campoAMedias() ?? errorDeBorrador(this.borrador());
    if (problema) {
      this.error.set(problema);
      return;
    }
    const cambios = cambiosEntre(this.base, this.borrador());
    if (!guardar || !Object.keys(cambios).length) {
      this.editando.set(false);
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    try {
      await guardar(this.candidatura().id, cambios);
      this.editando.set(false);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : $localize`:Error al guardar sin motivo conocido@@ficha.errorDesconocido:No se pudo guardar`);
    } finally {
      this.guardando.set(false);
    }
  }

  protected tipoDeEntrada(campo: CampoEditable): string {
    return { fecha: 'date', email: 'email', tel: 'tel', enlace: 'url', numero: 'number' }[campo.tipo as string] ?? 'text';
  }

  protected sinEspacios(telefono: string): string {
    return telefono.replace(/\s+/g, '');
  }
}
