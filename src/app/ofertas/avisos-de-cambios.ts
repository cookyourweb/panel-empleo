import { inject, Injectable, OnDestroy, signal } from '@angular/core';

import { CandidaturasStore } from './candidaturas.store';
import { EstadoDeCandidatura } from './dominio';
import { nombreDeEstado } from './nombre-de-estado';

/** Lo que dura un aviso: mas si se puede deshacer, para que de tiempo. */
const DURACION_AVISO = 4500;
const DURACION_AVISO_CON_DESHACER = 10000;

export interface Aviso {
  texto: string;
  deshacer?: () => Promise<unknown>;
}

/** El aviso de lo que acaba de pasar en una pantalla. Lo provee cada una. */
@Injectable()
export class AvisosDeCambios implements OnDestroy {
  private readonly store = inject(CandidaturasStore);
  private temporizador?: ReturnType<typeof setTimeout>;
  readonly aviso = signal<Aviso | null>(null);

  /** Uno o varios: el mismo aviso, con Deshacer, para la barra y para la ficha. */
  async cambiarEstado(ids: string[], estado: EstadoDeCandidatura): Promise<void> {
    await this.intentar(async () => {
      const antes = await this.store.cambiarEstado(ids, estado);
      if (!antes.length) {
        const nuevo = nombreDeEstado(estado);
        this.avisar({
          texto: $localize`:Aviso de que ningun cambio de estado hizo falta@@ofertas.aviso.sinCambios:Ninguna cambia: ya estaban en ${nuevo}:estado:.`,
        });
        return;
      }
      this.avisar({
        texto:
          antes.length === 1
            ? $localize`:Aviso de que una ficha cambio de estado@@ofertas.aviso.cambioUna:${antes.length}:cuantas: ficha pasa a ${nombreDeEstado(estado)}:estado:.`
            : $localize`:Aviso de que varias fichas cambiaron de estado@@ofertas.aviso.cambioVarias:${antes.length}:cuantas: fichas pasan a ${nombreDeEstado(estado)}:estado:.`,
        deshacer: async () => {
          await this.store.devolverEstados(antes);
          this.avisar({ texto: $localize`:Aviso tras deshacer un cambio de estado@@ofertas.aviso.deshecho:Cambio deshecho.` });
        },
      });
    });
  }

  async deshacer(): Promise<void> {
    const deshacer = this.aviso()?.deshacer;
    this.aviso.set(null);
    if (deshacer) {
      await this.intentar(deshacer);
    }
  }

  pausar(): void {
    clearTimeout(this.temporizador);
  }

  reanudar(): void {
    this.temporizador = setTimeout(() => this.aviso.set(null), DURACION_AVISO);
  }

  avisar(aviso: Aviso): void {
    clearTimeout(this.temporizador);
    this.aviso.set(aviso);
    this.temporizador = setTimeout(
      () => this.aviso.set(null),
      aviso.deshacer ? DURACION_AVISO_CON_DESHACER : DURACION_AVISO,
    );
  }

  /** Un fallo de Notion se dice en el aviso; la tabla se queda como estaba. */
  async intentar(accion: () => Promise<unknown>): Promise<void> {
    try {
      await accion();
    } catch (e) {
      const motivo = e instanceof Error ? e.message : $localize`:Motivo cuando el error no trae mensaje@@ofertas.aviso.errorDesconocido:error desconocido`;
      this.avisar({ texto: $localize`:Aviso de que una accion fallo, con el motivo@@ofertas.aviso.fallo:No se pudo: ${motivo}:motivo:` });
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizador);
  }
}
