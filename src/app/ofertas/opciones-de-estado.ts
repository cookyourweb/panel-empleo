import { afterRenderEffect, Component, ElementRef, inject, input, output } from '@angular/core';

import { EstadoDeCandidatura } from './dominio';
import { EtiquetaEstado } from './etiqueta-estado';

/**
 * La lista desplegada de estados, igual en la barra de seleccion y en la ficha.
 * Quien la abre decide cuando se ve; aqui van el foco y el teclado.
 */
@Component({
  selector: 'app-opciones-de-estado',
  imports: [EtiquetaEstado],
  template: `
    <div [id]="idMenu()" class="menu" role="menu" aria-label="Nuevo estado" i18n-aria-label="Nombre del menu de estados@@barra.menuEstados" (keydown)="tecla($event)">
      @for (estado of estados(); track estado) {
        <button type="button" role="menuitem" (click)="elegido.emit(estado)"><app-estado [estado]="estado" /></button>
      }
    </div>
  `,
  styleUrl: './opciones-de-estado.css',
})
export class OpcionesDeEstado {
  readonly estados = input.required<readonly EstadoDeCandidatura[]>();
  readonly idMenu = input.required<string>();
  /** En que opcion entra el foco al abrirse. */
  readonly foco = input<'primera' | 'ultima'>('primera');
  readonly elegido = output<EstadoDeCandidatura>();
  readonly escapado = output<void>();

  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterRenderEffect(() => this.botones().at(this.foco() === 'ultima' ? -1 : 0)?.focus());
  }

  /** Flechas, Inicio y Fin para moverse. Escape no sigue hacia arriba: cerraria tambien el panel. */
  protected tecla(evento: KeyboardEvent): void {
    const botones = this.botones();
    const actual = botones.indexOf(document.activeElement as HTMLButtonElement);
    const destinos: Record<string, number> = {
      ArrowDown: (actual + 1) % botones.length,
      ArrowUp: (actual - 1 + botones.length) % botones.length,
      Home: 0,
      End: botones.length - 1,
    };
    if (evento.key === 'Escape') {
      evento.stopPropagation();
      this.escapado.emit();
    } else if (evento.key in destinos) {
      evento.preventDefault();
      botones[destinos[evento.key]]?.focus();
    }
  }

  private botones(): HTMLButtonElement[] {
    return [...this.raiz.nativeElement.querySelectorAll('button')];
  }
}
