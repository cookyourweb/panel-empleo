import { Component, inject } from '@angular/core';

import { AvisosDeCambios } from './avisos-de-cambios';

/** La caja del aviso, igual en la tabla que en la pagina de la ficha. */
@Component({
  selector: 'app-aviso-general',
  template: `
    <!-- El aviso de lo que acaba de pasar, con Deshacer cuando se puede. Se queda
         mientras el raton esta encima, para que de tiempo a leerlo. -->
    @if (avisos.aviso(); as a) {
      <div
        class="aviso-general"
        data-aviso-general
        role="status"
        aria-live="polite"
        (mouseenter)="avisos.pausar()"
        (mouseleave)="avisos.reanudar()"
      >
        <span>{{ a.texto }}</span>
        @if (a.deshacer) {
          <button type="button" class="boton boton--secundario boton--compacto" data-deshacer (click)="avisos.deshacer()" i18n="Boton que revierte la ultima accion@@ofertas.aviso.deshacer">Deshacer</button>
        }
      </div>
    }
  `,
  styleUrl: './aviso-general.css',
})
export class AvisoGeneral {
  protected readonly avisos = inject(AvisosDeCambios);
}
