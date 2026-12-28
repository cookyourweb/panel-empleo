import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';

/**
 * Una lista corta editable (tecnologias, ciudades...). Enter o «Añadir» la agregan, las
 * comas separan y salir del campo tambien agrega: lo escrito no se pierde al guardar.
 */
@Component({
  selector: 'app-lista-de-etiquetas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../alta/alta.css', './lista-de-etiquetas.css'],
  template: `
    <div [attr.data-lista]="campo()">
      <label class="campo" [for]="'perfil-' + campo()">{{ etiqueta() }}</label>
      @if (valores().length > 0) {
        <ul class="etiquetas">
          @for (valor of valores(); track $index) {
            <li class="etiqueta" [attr.data-etiqueta]="valor">
              <span>{{ valor }}</span>
              <button type="button" class="boton boton--neutro boton--compacto quitar" [attr.data-quitar]="valor" [attr.aria-label]="nombreDeQuitar(valor)" (click)="quitar(valor)">
                <span aria-hidden="true">×</span>
              </button>
            </li>
          }
        </ul>
      }
      <div class="alta">
        <input
          #entrada
          type="text"
          [id]="'perfil-' + campo()"
          [value]="pendiente()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="error() ? 'error-' + campo() : pista() ? 'pista-' + campo() : null"
          (input)="pendiente.set(entrada.value)"
          (keydown.enter)="$event.preventDefault(); anadir()"
          (blur)="anadir()"
        />
        <button type="button" class="boton boton--secundario boton--compacto" [attr.aria-describedby]="'perfil-' + campo()" (click)="anadir()" i18n="Boton que anade un elemento a una lista del perfil@@perfil.lista.anadir">Añadir</button>
      </div>
      @if (error()) {
        <p class="error" role="alert" [id]="'error-' + campo()">{{ error() }}</p>
      } @else if (pista()) {
        <p class="pista" [id]="'pista-' + campo()">{{ pista() }}</p>
      }
    </div>
  `,
})
export class ListaDeEtiquetas {
  readonly campo = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly valores = input.required<readonly string[]>();
  readonly pista = input('');
  readonly error = input<string | undefined>();
  readonly cambia = output<readonly string[]>();

  protected readonly pendiente = signal('');
  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');

  protected nombreDeQuitar(valor: string): string {
    return $localize`:Nombre accesible del boton que quita un elemento de una lista@@perfil.lista.quitar:Quitar ${valor}:valor:`;
  }

  protected anadir(): void {
    const nuevos = this.pendiente()
      .split(',')
      .map((valor) => valor.trim())
      .filter((valor) => valor !== '');
    this.pendiente.set('');
    const lista = [...this.valores()];
    for (const nuevo of nuevos) {
      if (!lista.some((valor) => valor.toLowerCase() === nuevo.toLowerCase())) lista.push(nuevo);
    }
    if (lista.length !== this.valores().length) this.cambia.emit(lista);
  }

  protected quitar(valor: string): void {
    // El boton pulsado desaparece: el foco va al campo, no al principio de la pagina.
    this.entrada().nativeElement.focus();
    this.cambia.emit(this.valores().filter((v) => v !== valor));
  }
}
