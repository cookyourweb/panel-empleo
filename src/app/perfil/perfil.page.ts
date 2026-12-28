import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { ModalidadDePerfil, MODALIDADES_DE_PERFIL } from '../alta/dominio';
import {
  anadirSinRepetir,
  Borrador,
  borradorDeBusqueda,
  borradorDeFicha,
  Busqueda,
  CampoDeLista,
  CampoDeTexto,
  cambiosDeBusqueda,
  cambiosDeFicha,
  camposInvalidos,
  ErrorDeGuardado,
  Ficha,
  Invalido,
  ServicioNoDisponible,
} from './dominio';
import { ListaDeEtiquetas } from './lista-de-etiquetas';
import { RellenarDesdeCv, ValorAceptado } from './rellenar-desde-cv';
import { RepositorioDeMiPerfil } from './repositorio-de-mi-perfil';

type CampoDeDrive = 'cv_master_url' | 'cv_master_url_es';

interface CampoSimple {
  readonly nombre: CampoDeTexto;
  readonly etiqueta: string;
  readonly tipo: 'text' | 'email' | 'tel' | 'url';
  readonly drive?: CampoDeDrive;
}

const CONTACTO: readonly CampoSimple[] = [
  { nombre: 'nombre_cv', tipo: 'text', etiqueta: $localize`:Etiqueta del nombre que sale en el CV@@perfil.nombreCv:Nombre que sale en tu CV` },
  { nombre: 'email_cv', tipo: 'email', etiqueta: $localize`:Etiqueta del email que sale en el CV@@perfil.emailCv:Email que sale en tu CV` },
  { nombre: 'telefono', tipo: 'tel', etiqueta: $localize`:Etiqueta del telefono@@perfil.telefono:Teléfono` },
  { nombre: 'linkedin', tipo: 'url', etiqueta: $localize`:Etiqueta de la direccion de LinkedIn@@perfil.linkedin:Dirección de tu LinkedIn` },
  { nombre: 'cv_master_url', tipo: 'url', drive: 'cv_master_url', etiqueta: $localize`:Etiqueta del enlace al CV maestro@@perfil.cvMaestro:Enlace a tu CV maestro (inglés)` },
  { nombre: 'cv_master_url_es', tipo: 'url', drive: 'cv_master_url_es', etiqueta: $localize`:Etiqueta del enlace al CV maestro en espanol@@perfil.cvMaestroEs:Enlace a tu CV maestro (español)` },
];

const ETIQUETAS_DE_MODALIDAD: Readonly<Record<ModalidadDePerfil, string>> = {
  remoto: $localize`:Modalidad remoto@@alta.formulario.modalidad.remoto:Remoto`,
  hibrido: $localize`:Modalidad hibrido@@alta.formulario.modalidad.hibrido:Híbrido`,
  presencial: $localize`:Modalidad presencial@@alta.formulario.modalidad.presencial:Presencial`,
};

const INVALIDOS: Readonly<Record<Invalido, string>> = {
  obligatorio: $localize`:Error de campo vacio@@alta.formulario.error.obligatorio:Este campo es obligatorio.`,
  numero: $localize`:Error de un numero mal escrito en el perfil@@perfil.error.numero:Escribe un número entero, sin puntos ni letras (los años, hasta 60).`,
};

function mensajeDeCampo(campo: string, estado: number): string {
  if (campo === 'email_cv') return $localize`:Error de email no valido@@perfil.error.email:No parece un email.`;
  if (campo === 'linkedin' || campo.startsWith('cv_master_url')) {
    return $localize`:Error de direccion no valida@@perfil.error.url:Tiene que ser una dirección que empiece por http:// o https://.`;
  }
  if (campo === 'evitar' && estado === 404) {
    return $localize`:Error al guardar evitar sin perfil de busqueda@@perfil.error.evitarSinPerfil:Todavía no tienes perfil de búsqueda, así que esto no se puede guardar.`;
  }
  return $localize`:Error de un valor que el servidor rechaza@@perfil.error.rechazado:El servidor no acepta este valor. Revísalo.`;
}

function mensajeGeneral(estado: number): string {
  switch (estado) {
    case 400:
    case 422:
      return $localize`:Error al guardar por datos no validos@@perfil.error.datos:No hemos podido guardar: revisa los datos marcados. Lo que has escrito sigue aquí.`;
    case 401:
      return $localize`:Error al guardar con la sesion caducada@@perfil.error.sesion:Tu sesión ha caducado. Vuelve a entrar para guardar.`;
    case 404:
      return $localize`:Error al guardar algo que no existe@@perfil.error.noExiste:No hemos encontrado tu cuenta o tu perfil. Recarga la página.`;
    case 409:
      return $localize`:Error al guardar por un cambio simultaneo@@perfil.error.conflicto:Estos datos han cambiado mientras los editabas. Recarga la página y vuelve a intentarlo.`;
    case 503:
      return $localize`:Error al guardar con el servicio caido@@perfil.error.noDisponible:El servicio no está disponible ahora mismo. Lo que has escrito sigue aquí: prueba en unos minutos.`;
    default:
      return $localize`:Error al guardar sin causa conocida@@perfil.error.otro:No hemos podido guardar. Lo que has escrito sigue aquí: prueba de nuevo.`;
  }
}

/**
 * Mi perfil: todo lo que el sistema rellena solo se puede corregir aqui a mano.
 *
 * Se guarda unicamente lo que cambio y despues se vuelve a leer del servidor. La
 * ficha y la busqueda se guardan por separado: si una falla, la otra no se repite
 * y lo escrito en la que fallo se conserva.
 */
@Component({
  selector: 'app-perfil',
  imports: [RouterLink, ListaDeEtiquetas, RellenarDesdeCv],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../alta/alta.css', './perfil.page.css'],
  templateUrl: './perfil.page.html',
})
export class PerfilPage {
  private readonly repositorio = inject(RepositorioDeMiPerfil);
  private readonly injector = inject(Injector);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly contacto = CONTACTO;
  protected readonly modalidades = MODALIDADES_DE_PERFIL;
  protected readonly etiquetasDeModalidad = ETIQUETAS_DE_MODALIDAD;

  protected readonly cargando = signal(true);
  /** null mientras no se ha leido: nunca se ofrece un formulario vacio que al guardar borraria datos. */
  protected readonly borrador = signal<Borrador | null>(null);
  private base: Borrador | null = null;
  protected readonly conBusqueda = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errores = signal<Readonly<Record<string, string>>>({});
  protected readonly errorGeneral = signal('');
  protected readonly resultado = signal('');

  /** Lo dice la ficha. Sin permiso no se pone un enlace, pero el que haya se puede quitar. */
  protected readonly puedeEnlazarDrive = signal(false);
  /** El enlace cuya retirada espera confirmacion. */
  protected readonly quitando = signal<CampoDeDrive | null>(null);
  protected readonly servicioCaido = signal(false);

  constructor() {
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    this.cargando.set(true);
    this.servicioCaido.set(false);
    try {
      const [ficha, busqueda] = await Promise.all([this.repositorio.leerFicha(), this.repositorio.leerBusqueda()]);
      this.base = { ...borradorDeBusqueda(busqueda), ...borradorDeFicha(ficha) };
      this.conBusqueda.set(busqueda !== null);
      this.puedeEnlazarDrive.set(ficha.puede_enlazar_drive);
      this.borrador.set(this.base);
    } catch (error) {
      this.servicioCaido.set(error instanceof ServicioNoDisponible);
      this.borrador.set(null);
    } finally {
      this.cargando.set(false);
    }
  }

  protected poner(campo: CampoDeTexto, evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.cambiar({ [campo]: valor }, campo);
  }

  protected ponerLista(campo: CampoDeLista, valores: readonly string[]): void {
    this.cambiar({ [campo]: valores }, campo);
  }

  /** Lo aceptado del CV va al formulario como si se hubiera escrito: se guarda con «Guardar cambios». */
  protected aceptarDelCv({ campo, valor }: ValorAceptado): void {
    if (campo === 'stack' || campo === 'idiomas') {
      this.ponerLista(campo, anadirSinRepetir(this.borrador()![campo], valor));
    } else {
      this.cambiar({ [campo]: valor.trim() }, campo);
    }
  }

  protected alternarModalidad(modalidad: ModalidadDePerfil): void {
    const actuales = this.borrador()!.modalidad;
    this.cambiar(
      {
        modalidad: actuales.includes(modalidad)
          ? actuales.filter((m) => m !== modalidad)
          : [...actuales, modalidad],
      },
      'modalidad',
    );
  }

  protected pedirQuitar(campo: CampoDeDrive): void {
    this.quitando.set(campo);
    this.enfocar('[data-confirmar-quitar]');
  }

  protected cancelarQuitar(): void {
    const campo = this.quitando();
    this.quitando.set(null);
    this.enfocar(`[data-quitar-enlace="${campo}"]`);
  }

  /** Solo ese enlace, al momento: lo demas que se este escribiendo no se envia ni se toca. */
  protected async quitarEnlace(campo: CampoDeDrive): Promise<void> {
    if (this.guardando()) return;
    this.errores.set({});
    this.errorGeneral.set('');
    this.resultado.set('');
    this.guardando.set(true);
    try {
      await this.repositorio.guardarFicha({ [campo]: null });
    } catch (error) {
      this.explicar(error);
      this.enfocarError();
      return;
    } finally {
      this.guardando.set(false);
    }
    this.quitando.set(null);
    this.base = { ...this.base!, [campo]: '' };
    this.borrador.update((actual) => actual && { ...actual, [campo]: '' });
    this.resultado.set($localize`:Resultado de quitar un enlace al CV@@perfil.enlaceQuitado:Hemos quitado el enlace.`);
    this.enfocar('[data-drive-bloqueado]');
  }

  protected alternarActivo(): void {
    this.cambiar({ activo: !this.borrador()!.activo }, 'activo');
  }

  private cambiar(cambio: Partial<Borrador>, campo: string): void {
    this.borrador.update((actual) => actual && { ...actual, ...cambio });
    this.errores.update(({ [campo]: _, ...resto }) => resto);
    this.resultado.set('');
  }

  protected async guardar(evento: Event): Promise<void> {
    evento.preventDefault();
    const borrador = this.borrador();
    const base = this.base;
    if (!borrador || !base || this.guardando()) return;
    this.errores.set({});
    this.errorGeneral.set('');
    this.resultado.set('');

    const ficha = cambiosDeFicha(borrador, base);
    let busqueda: Partial<Busqueda> = {};
    if (this.conBusqueda()) {
      busqueda = cambiosDeBusqueda(borrador, base);
      const invalidos = Object.keys(busqueda).length > 0 ? Object.entries(camposInvalidos(borrador)) : [];
      if (invalidos.length > 0) {
        this.errores.set(Object.fromEntries(invalidos.map(([campo, motivo]) => [campo, INVALIDOS[motivo]])));
        this.enfocarError();
        return;
      }
    }
    const hayFicha = Object.keys(ficha).length > 0;
    const hayBusqueda = Object.keys(busqueda).length > 0;
    if (!hayFicha && !hayBusqueda) {
      this.resultado.set($localize`:Aviso de que no habia nada que guardar@@perfil.sinCambios:No hay cambios que guardar.`);
      return;
    }

    this.guardando.set(true);
    let guardados = 0;
    const intentos = Number(hayBusqueda) + Number(hayFicha);
    if (hayBusqueda) {
      guardados += await this.intentar(
        () => this.repositorio.guardarBusqueda(busqueda),
        async () => borradorDeBusqueda(await this.repositorio.leerBusqueda()),
        Object.keys(busqueda),
      );
    }
    if (hayFicha) {
      guardados += await this.intentar(
        () => this.repositorio.guardarFicha(ficha),
        async () => borradorDeFicha(await this.repositorio.leerFicha()),
        Object.keys(ficha),
      );
    }
    this.guardando.set(false);
    if (guardados === intentos && !this.errorGeneral()) {
      this.resultado.set($localize`:Resultado de guardar el perfil@@perfil.guardado:Hemos guardado tus cambios.`);
      return;
    }
    if (guardados > 0 && guardados < intentos) {
      this.resultado.set(
        $localize`:Resultado de guardar solo una parte del perfil@@perfil.guardadoParcial:Hemos guardado una parte de tus cambios; el resto no.`,
      );
    }
    this.enfocarError();
  }

  /** Guarda un grupo de campos y lo vuelve a leer. Devuelve 1 si el servidor lo guardo. */
  private async intentar(
    guardar: () => Promise<void>,
    releer: () => Promise<Partial<Borrador>>,
    enviados: readonly string[],
  ): Promise<number> {
    try {
      await guardar();
    } catch (error) {
      this.explicar(error);
      return 0;
    }
    try {
      const leido = await releer();
      this.base = { ...this.base!, ...leido };
      this.borrador.update((actual) => ({ ...actual!, ...leido }));
    } catch {
      // Guardado esta: se da por base lo enviado para no repetirlo.
      const enviado = Object.fromEntries(enviados.map((campo) => [campo, this.borrador()![campo as keyof Borrador]]));
      this.base = { ...this.base!, ...enviado };
      this.errorGeneral.set(
        $localize`:Aviso de que se guardo pero no se pudo releer@@perfil.error.releer:Se ha guardado, pero no hemos podido volver a leerlo. Recarga la página para verlo.`,
      );
    }
    return 1;
  }

  private explicar(error: unknown): void {
    const fallo = error instanceof ErrorDeGuardado ? error : new ErrorDeGuardado(0, []);
    if (fallo.sinPermisoDeDrive) {
      this.puedeEnlazarDrive.set(false);
      const { cv_master_url, cv_master_url_es } = this.base!;
      this.borrador.update((actual) => ({ ...actual!, cv_master_url, cv_master_url_es }));
      this.errorGeneral.set(
        $localize`:Error al enlazar un fichero de Drive sin permiso@@perfil.error.drive:Tu cuenta no puede enlazar ficheros de Drive. Hemos dejado los enlaces como estaban: vuelve a guardar para conservar el resto de cambios.`,
      );
      return;
    }
    this.errores.update((actuales) => ({
      ...actuales,
      ...Object.fromEntries(fallo.campos.map((campo) => [campo, mensajeDeCampo(campo, fallo.estado)])),
    }));
    this.errorGeneral.set(mensajeGeneral(fallo.estado));
  }

  /** Al primer campo marcado; si el servidor no nombro ninguno, al aviso. */
  private enfocarError(): void {
    this.enfocar('[aria-invalid="true"]', '[data-error-general]');
  }

  /** Tras pintar, el primero de esos selectores que exista. */
  private enfocar(...selectores: readonly string[]): void {
    afterNextRender(
      () => {
        const raiz = this.anfitrion.nativeElement;
        selectores.map((s) => raiz.querySelector<HTMLElement>(s)).find(Boolean)?.focus();
      },
      { injector: this.injector },
    );
  }
}
