import { Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';

import { EstadoDeCandidatura, ESTADOS_MANUALES } from './dominio';
import { EtiquetaEstado } from './etiqueta-estado';
import { nombreDeEstado } from './nombre-de-estado';
import { OpcionesDeEstado } from './opciones-de-estado';

/** La etiqueta de estado de la ficha, que ademas es el boton que la cambia. */
@Component({
  selector: 'app-menu-de-estado',
  imports: [EtiquetaEstado, OpcionesDeEstado],
  // Sin mousedown: en Safari un boton pulsado no toma el foco, y el menu se cerraria antes del clic.
  template: `
    <span class="menu-envoltorio" (mousedown)="$event.preventDefault()" (focusout)="alPerderElFoco($event)">
      <button
        #boton
        type="button"
        class="boton boton--neutro boton--compacto disparador"
        data-estado-ficha
        aria-haspopup="menu"
        [attr.aria-expanded]="abierto() !== null"
        [attr.aria-controls]="abierto() ? 'menu-estado-ficha' : null"
        [attr.aria-label]="etiqueta()"
        (click)="alternar()"
        (keydown)="teclaEnBoton($event)"
      >
        <app-estado [estado]="estado()" />
        <span aria-hidden="true">▾</span>
      </button>
      @if (abierto(); as foco) {
        <app-opciones-de-estado idMenu="menu-estado-ficha" [estados]="opciones()" [foco]="foco" (elegido)="elegir($event)" (escapado)="cerrar()" />
      }
    </span>
  `,
  styleUrl: './menu-de-estado.css',
})
export class MenuDeEstado {
  readonly estado = input.required<EstadoDeCandidatura>();
  readonly elegido = output<EstadoDeCandidatura>();

  /** Cerrado, o en que opcion entra el foco al abrirse. */
  protected readonly abierto = signal<'primera' | 'ultima' | null>(null);
  protected readonly opciones = computed(() => ESTADOS_MANUALES.filter((e) => e !== this.estado()));
  protected readonly etiqueta = computed(() => {
    const estado = nombreDeEstado(this.estado());
    return $localize`:Nombre accesible del boton que cambia el estado desde la ficha@@ficha.estado.cambiar:Estado: ${estado}:estado:, cambiar`;
  });
  private readonly boton = viewChild.required<ElementRef<HTMLButtonElement>>('boton');
  protected alternar(): void {
    if (this.abierto()) {
      this.cerrar();
    } else {
      this.abierto.set('primera');
    }
  }

  protected teclaEnBoton(evento: KeyboardEvent): void {
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      this.abierto.set(evento.key === 'ArrowDown' ? 'primera' : 'ultima');
    }
  }

  /** Tab o un clic fuera. */
  protected alPerderElFoco(evento: FocusEvent): void {
    const envoltorio = evento.currentTarget as HTMLElement;
    if (!envoltorio.contains(evento.relatedTarget as Node | null)) {
      this.abierto.set(null);
    }
  }

  protected elegir(estado: EstadoDeCandidatura): void {
    this.cerrar();
    this.elegido.emit(estado);
  }

  protected cerrar(): void {
    this.abierto.set(null);
    this.boton().nativeElement.focus();
  }
}
