import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { Consentimiento } from '../compartido/consentimiento';
import { registrarConsentimientosDelCv } from '../compartido/consentimientos';
import { ExtractorDeCv } from '../compartido/extractor-de-cv';
import { Campo, FuenteDeCv, MotivoManual, ResultadoExtraccion } from '../compartido/extraccion';
import { Sesion } from '../sesion/sesion';
import { Borrador } from './dominio';
import { RepositorioDeMiPerfil } from './repositorio-de-mi-perfil';

/** El campo de este formulario al que va cada campo que el CV propone. */
export const DESTINOS = {
  rol: 'rol',
  aniosExperiencia: 'anios_experiencia',
  stack: 'stack',
  idiomas: 'idiomas',
  ubicacion: 'ubicacion',
} as const satisfies Record<Campo, keyof Borrador>;

export type Destino = (typeof DESTINOS)[Campo];

export interface ValorAceptado {
  readonly campo: Destino;
  readonly valor: string;
}

const ESTADOS = {
  aceptada: $localize`:Estado de una propuesta del CV ya aceptada@@perfil.cv.estado.aceptada:Aceptado y puesto en el formulario. Pulsa «Guardar cambios» para guardarlo.`,
  descartada: $localize`:Estado de una propuesta del CV descartada@@perfil.cv.estado.descartada:Descartado. Tu dato se queda como estaba.`,
} as const;

interface Tarjeta {
  readonly campo: Destino;
  /** Lo que se aceptaria: lo propuesto, o lo que ella haya corregido. */
  readonly valor: string;
  readonly cita: string;
  readonly estado: keyof typeof ESTADOS | 'pendiente';
}

const ETIQUETAS: Readonly<Record<Destino, string>> = {
  rol: $localize`:Etiqueta del rol en el formulario de perfil@@alta.formulario.rol:Rol`,
  anios_experiencia: $localize`:Etiqueta de los anos de experiencia@@alta.formulario.anios:Años de experiencia`,
  stack: $localize`:Etiqueta de la lista de tecnologias@@perfil.stack:Tecnologías`,
  idiomas: $localize`:Etiqueta de la lista de idiomas@@perfil.idiomas:Idiomas`,
  ubicacion: $localize`:Etiqueta de la ubicacion@@alta.formulario.ubicacion:Ubicación`,
};

const FUENTES: Readonly<Record<FuenteDeCv, string>> = {
  subido: $localize`:De que CV se ha leido, el subido@@perfil.cv.fuente.subido:Hemos leído el CV que has subido.`,
  drive: $localize`:De que CV se ha leido, el de Drive@@perfil.cv.fuente.drive:Hemos leído tu CV maestro de Drive.`,
};

const MOTIVOS: Readonly<Record<MotivoManual, string>> = {
  desactivada: $localize`:Por que no se lee el CV, lectura apagada@@perfil.cv.motivo.desactivada:La lectura automática está desactivada por ahora. Puedes editar tu perfil a mano.`,
  ya_usada: $localize`:Por que no se lee el CV, lectura ya usada@@perfil.cv.motivo.yaUsada:Ya has usado tu lectura de bienvenida.`,
  tope: $localize`:Por que no se lee el CV, tope de gasto@@perfil.cv.motivo.tope:Se ha alcanzado el tope de gasto común de este mes.`,
  demasiadas_lecturas: $localize`:Por que no se lee el CV, demasiadas lecturas seguidas@@perfil.cv.motivo.demasiadasLecturas:Has hecho muchas lecturas seguidas. Prueba dentro de una hora.`,
  clave_invalida: $localize`:Por que no se lee el CV, su clave no funciona@@perfil.cv.motivo.claveInvalida:Tu clave de IA no funciona. Revísala en Tu cuenta.`,
  limite_de_tu_clave: $localize`:Por que no se lee el CV, limite de su clave@@perfil.cv.motivo.limiteDeTuClave:Tu clave ha llegado a su límite o no tiene saldo. Revísalo en tu proveedor.`,
  proveedor: $localize`:Por que no se lee el CV, fallo del proveedor@@perfil.cv.motivo.proveedor:El servicio que lee tu CV no ha respondido. Prueba de nuevo más tarde.`,
  cv_no_disponible: $localize`:Por que no se lee el CV, no se pudo abrir@@perfil.cv.motivo.noDisponible:No hemos podido abrir tu CV. Súbelo de nuevo en Tu cuenta o comprueba que tu CV maestro de Drive se pueda abrir.`,
  indisponible: $localize`:Por que no se lee el CV, servicio no disponible@@perfil.cv.motivo.indisponible:Ahora mismo no podemos leer tu CV. Prueba más tarde o edita tu perfil a mano.`,
};

const LEYENDO = $localize`:Titulo mientras se lee el CV ya guardado@@alta.extrayendo.leyendo:Leyendo tu CV…`;
const LEIDO = $localize`:Aviso de que hay propuestas del CV para revisar@@perfil.cv.leido:Revisa lo que hemos leído en tu CV. Nada se guarda hasta que pulses «Guardar cambios».`;
const NADA = $localize`:Aviso de que el CV no aporta ningun dato@@perfil.cv.nada:No hemos encontrado en tu CV ningún dato que proponerte.`;
const NO_DISPONIBLE = $localize`:Error al leer el perfil con el servicio caido@@perfil.error.cargaNoDisponible:El servicio no está disponible ahora mismo. Prueba en unos minutos.`;
const SIN_CV = $localize`:Aviso de que no hay ningun CV que leer@@perfil.cv.sinCv:Sube tu CV en Tu cuenta. Si usas un CV maestro de Drive, comprueba que se pueda abrir.`;

/**
 * «Rellenar desde mi CV»: pide las propuestas y las enseña para aceptar, corregir o
 * descartar una a una. No guarda nada: lo aceptado sale por `aceptada` y va al
 * formulario, que se guarda como siempre.
 */
@Component({
  selector: 'app-rellenar-desde-cv',
  imports: [Consentimiento, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../alta/alta.css', './rellenar-desde-cv.css'],
  template: `
    <section class="seccion-cv" aria-labelledby="rellenar-titulo">
      <h2 class="titulo-seccion" id="rellenar-titulo" tabindex="-1" data-titulo-cv i18n="Titulo de rellenar el perfil desde el CV@@perfil.cv.titulo">Desde tu CV</h2>
      <p class="pista" id="rellenar-coste" i18n="Coste de leer el CV con IA@@perfil.cv.coste">Usa IA. La primera lectura va por nuestra cuenta; con tu clave puedes repetirla.</p>
      <button
        type="button"
        class="boton boton--secundario"
        data-rellenar
        aria-describedby="rellenar-coste"
        [disabled]="leyendo() || pideConsentimiento() || bloqueado()"
        [attr.aria-busy]="leyendo() ? 'true' : null"
        (click)="leer()"
        i18n="Boton que rellena el perfil desde el CV@@perfil.cv.rellenar"
      >
        Rellenar desde mi CV
      </button>

      <!-- Region siempre presente: un role="status" que nace con texto no se anuncia de forma fiable. -->
      <div role="status" data-anuncio-cv>
        @if (leyendo()) {
          <p>{{ textos.leyendo }}</p>
        } @else if (aviso()) {
          <p data-aviso-cv>
            {{ aviso() }}
            @if (puedeConSuClave()) {
              <ng-container i18n="Invitacion a guardar su clave para repetir la lectura@@perfil.cv.guardaClave">Guarda tu clave de IA en Tu cuenta para repetirla.</ng-container>
            }
            @if (enlaceACuenta()) {
              <a routerLink="/cuenta" i18n="Enlace a la cuenta para subir el CV@@perfil.cv.irACuenta">Ir a Tu cuenta</a>
            }
          </p>
        } @else if (tarjetas().length > 0) {
          <p>{{ textos.leido }}</p>
        }
      </div>

      @if (pideConsentimiento()) {
        <p data-falta-consentimiento i18n="Por que hace falta consentir para leer el CV@@perfil.cv.faltaConsentimiento">
          Para leer tu CV necesitamos tu consentimiento vigente.
        </p>
        <app-consentimiento
          [conError]="errorDeConsentimiento()"
          [ocupado]="consintiendo()"
          (aceptar)="consentir()"
          (aMano)="cerrarConsentimiento()"
        />
      }

      @if (fuente(); as leida) {
        <p class="pista" data-fuente>{{ fuentes[leida] }}</p>
      }
      @for (tarjeta of tarjetas(); track tarjeta.campo) {
        <div class="propuesta panel-suave" role="group" [attr.data-propuesta]="tarjeta.campo" [attr.aria-labelledby]="'propuesta-' + tarjeta.campo">
          <h3 [id]="'propuesta-' + tarjeta.campo">{{ etiquetas[tarjeta.campo] }}</h3>
          <!-- Interpolacion, nunca innerHTML: la frase es texto del CV, no marcado. -->
          <blockquote class="cita" data-cita>{{ tarjeta.cita }}</blockquote>
          <p class="pista" data-actual>
            <ng-container i18n="Antes del valor que hay ahora en el perfil@@perfil.cv.actual">Ahora tienes:</ng-container>
            {{ actual(tarjeta.campo) }}
          </p>
          @if (tarjeta.estado === 'pendiente') {
            <label class="campo" [for]="'valor-' + tarjeta.campo" i18n="Etiqueta del valor propuesto, editable@@perfil.cv.propuesto">Propuesta (puedes corregirla)</label>
            <input type="text" [id]="'valor-' + tarjeta.campo" [value]="tarjeta.valor" [attr.aria-describedby]="esLista(tarjeta.campo) ? 'suma-' + tarjeta.campo : null" (input)="corregir(tarjeta.campo, $event)" />
            @if (esLista(tarjeta.campo)) {
              <p class="pista" [id]="'suma-' + tarjeta.campo" i18n="Aviso de que aceptar una lista no la reemplaza@@perfil.cv.suma">
                Al aceptar se añade lo que falte a tu lista; no se quita nada.
              </p>
            }
            <div class="acciones">
              <button type="button" class="boton boton--secundario boton--compacto" data-aceptar [attr.aria-describedby]="'propuesta-' + tarjeta.campo" [disabled]="bloqueado() || !tarjeta.valor.trim()" (click)="aceptar(tarjeta)" i18n="Boton que acepta un valor propuesto@@alta.revision.aceptar">Aceptar</button>
              <button type="button" class="boton boton--neutro boton--compacto" data-descartar [attr.aria-describedby]="'propuesta-' + tarjeta.campo" (click)="marcar(tarjeta.campo, 'descartada')" i18n="Boton que descarta un valor propuesto@@alta.revision.descartar">Descartar</button>
            </div>
          } @else {
            <p class="pista" tabindex="-1" data-estado>{{ estados[tarjeta.estado] }}</p>
          }
        </div>
      }
    </section>
  `,
})
export class RellenarDesdeCv {
  private readonly extractor = inject(ExtractorDeCv);
  private readonly repositorio = inject(RepositorioDeMiPerfil);
  private readonly sesion = inject(Sesion);
  private readonly injector = inject(Injector);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Lo que hay ahora en el formulario, para compararlo con lo propuesto. */
  readonly actuales = input.required<Borrador>();
  /** Mientras se guarda: la relectura pisaria lo que se aceptara. */
  readonly bloqueado = input(false);
  readonly aceptada = output<ValorAceptado>();

  protected readonly etiquetas = ETIQUETAS;
  protected readonly estados = ESTADOS;
  protected readonly fuentes = FUENTES;
  protected readonly textos = { leyendo: LEYENDO, leido: LEIDO };

  protected readonly leyendo = signal(false);
  protected readonly tarjetas = signal<readonly Tarjeta[]>([]);
  protected readonly fuente = signal<FuenteDeCv | null>(null);
  protected readonly aviso = signal('');
  protected readonly enlaceACuenta = signal(false);
  protected readonly puedeConSuClave = signal(false);
  protected readonly pideConsentimiento = signal(false);
  protected readonly consintiendo = signal(false);
  protected readonly errorDeConsentimiento = signal(false);

  /** Cada lectura cuesta dinero: nunca dos a la vez. */
  protected async leer(): Promise<void> {
    if (this.leyendo()) return;
    this.leyendo.set(true);
    this.tarjetas.set([]);
    this.fuente.set(null);
    this.aviso.set('');
    this.enlaceACuenta.set(false);
    this.puedeConSuClave.set(false);
    const resultado = await this.extractor.extraer();
    this.leyendo.set(false);
    this.mostrar(resultado);
  }

  private mostrar(resultado: ResultadoExtraccion): void {
    if (resultado.estado === 'propuesta') {
      const porCampo = new Map<Destino, Tarjeta>();
      for (const { campo, valor, cita } of resultado.propuestas) {
        const destino = DESTINOS[campo];
        porCampo.set(destino, { campo: destino, valor, cita, estado: 'pendiente' });
      }
      this.tarjetas.set([...porCampo.values()]);
      this.fuente.set(resultado.fuente ?? null);
      if (porCampo.size === 0) this.aviso.set(NADA);
    } else if (resultado.estadoHttp === 403) {
      this.errorDeConsentimiento.set(false);
      this.pideConsentimiento.set(true);
      this.enfocar('[data-titulo-de-paso]');
      return;
    } else if (resultado.estadoHttp === 404) {
      this.enlaceACuenta.set(true);
      this.aviso.set(SIN_CV);
    } else {
      this.aviso.set(resultado.estadoHttp === 503 ? NO_DISPONIBLE : MOTIVOS[resultado.motivo]);
      this.puedeConSuClave.set(resultado.puedeConSuClave === true);
      this.enlaceACuenta.set(resultado.puedeConSuClave === true || resultado.motivo === 'clave_invalida');
    }
    // El boton estuvo deshabilitado y perdio el foco: se deja donde aparece la respuesta.
    this.enfocar('[data-titulo-cv]');
  }

  protected async consentir(): Promise<void> {
    if (this.consintiendo()) return;
    this.consintiendo.set(true);
    this.errorDeConsentimiento.set(false);
    try {
      await registrarConsentimientosDelCv((tipo, version) => this.repositorio.consentir(tipo, version));
    } catch {
      this.errorDeConsentimiento.set(true);
      return;
    } finally {
      this.consintiendo.set(false);
    }
    this.sesion.consentimientosDados();
    this.pideConsentimiento.set(false);
    await this.leer();
  }

  protected cerrarConsentimiento(): void {
    this.pideConsentimiento.set(false);
    this.enfocar('[data-rellenar]');
  }

  protected actual(campo: Destino): string {
    const valor = this.actuales()[campo];
    const texto = typeof valor === 'string' ? valor : valor.join(', ');
    return texto || $localize`:Un dato del perfil que esta vacio@@perfil.cv.vacio:(nada)`;
  }

  protected esLista(campo: Destino): boolean {
    return campo === 'stack' || campo === 'idiomas';
  }

  protected corregir(campo: Destino, evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.cambiar(campo, { valor });
  }

  protected aceptar({ campo, valor }: Tarjeta): void {
    this.aceptada.emit({ campo, valor });
    this.marcar(campo, 'aceptada');
  }

  protected marcar(campo: Destino, estado: keyof typeof ESTADOS): void {
    this.cambiar(campo, { estado });
    // Los botones desaparecen: el foco va a lo que ha pasado.
    this.enfocar(`[data-propuesta="${campo}"] [data-estado]`);
  }

  private cambiar(campo: Destino, cambio: Partial<Tarjeta>): void {
    this.tarjetas.update((todas) => todas.map((t) => (t.campo === campo ? { ...t, ...cambio } : t)));
  }

  private enfocar(selector: string): void {
    afterNextRender(() => this.anfitrion.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
