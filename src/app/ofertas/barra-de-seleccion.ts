import { Component, input, output, signal } from '@angular/core';

import { EstadoDeCandidatura, ESTADOS_MANUALES } from './dominio';
import { OpcionesDeEstado } from './opciones-de-estado';
import { plural } from './plural';

/** La barra que aparece al marcar filas, con las acciones en bloque de la maqueta. */
@Component({
  selector: 'app-barra-de-seleccion',
  imports: [OpcionesDeEstado],
  template: `
    <div class="barra" data-bloque role="region" aria-label="Acciones en bloque" i18n-aria-label="Nombre de la barra de acciones sobre varias filas@@barra.etiqueta">
      <span class="cuantas" aria-live="polite">{{ texto() }}</span>
      <button type="button" class="boton boton--peligro boton--compacto" data-eliminar (click)="eliminar.emit()" i18n="Boton que elimina las filas marcadas@@barra.eliminar">Eliminar</button>
      <span class="menu-envoltorio">
        <button
          type="button"
          class="boton boton--neutro boton--compacto"
          data-cambiar-estado
          aria-haspopup="menu"
          [attr.aria-expanded]="menuAbierto()"
          aria-controls="menu-estados"
          (click)="menuAbierto.set(!menuAbierto())"
          i18n="Boton que abre el menu de estados@@barra.cambiarEstado"
        >
          Cambiar estado
        </button>
        @if (menuAbierto()) {
          <app-opciones-de-estado idMenu="menu-estados" [estados]="estados" (elegido)="elegir($event)" (escapado)="menuAbierto.set(false)" />
        }
      </span>
      <button type="button" class="boton boton--neutro boton--compacto" data-caducada (click)="caducar.emit()" i18n="Boton que pasa las filas marcadas a Caducada@@barra.marcarCaducada">Marcar caducada</button>
      <span class="hueco"></span>
      <button type="button" class="boton boton--neutro boton--compacto" (click)="limpiar.emit()" i18n="Boton que desmarca todas las filas@@barra.quitarSeleccion">Quitar selección</button>
    </div>
  `,
  styleUrl: './barra-de-seleccion.css',
})
export class BarraDeSeleccion {
  readonly cuantas = input.required<number>();
  readonly eliminar = output<void>();
  readonly cambiarEstado = output<EstadoDeCandidatura>();
  readonly caducar = output<void>();
  readonly limpiar = output<void>();

  protected readonly estados = ESTADOS_MANUALES;
  protected readonly menuAbierto = signal(false);
  protected texto(): string {
    return plural(
      this.cuantas(),
      $localize`:Una fila marcada, detras del numero@@barra.seleccionada:seleccionada`,
      $localize`:Varias filas marcadas, detras del numero@@barra.seleccionadas:seleccionadas`,
    );
  }

  protected elegir(estado: EstadoDeCandidatura): void {
    this.menuAbierto.set(false);
    this.cambiarEstado.emit(estado);
  }
}
