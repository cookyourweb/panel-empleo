import { Injectable, Type } from '@angular/core';

import { RegistroLocal } from './desde-notion';
import { EstadoDeCandidatura } from './dominio';
import { CambiosDeCandidatura, OpcionesDeEdicion } from './edicion';
import { EditorApi } from './editor-api';

/** Una ficha eliminada desde el panel: cuando, y como estaba para poder devolverla. */
export interface EliminadaGuardada {
  cuando: string;
  registro: RegistroLocal;
}

/**
 * Donde se guardan los cambios hechos desde la ficha. Mismo patron que el
 * repositorio: cv-server para quien ha entrado, el puente local a Notion en
 * desarrollo, y la ficha no se entera.
 */
export abstract class EditorDeCandidaturas {
  /** null si no se puede editar: la ficha entonces no ofrece el boton. */
  abstract opciones(): Promise<OpcionesDeEdicion | null>;
  abstract guardar(id: string, cambios: CambiosDeCandidatura): Promise<void>;
  /** Vuelve al estado de antes del ultimo cambio. Devuelve en cual quedo. */
  abstract deshacerEstado(id: string, anterior: EstadoDeCandidatura): Promise<EstadoDeCandidatura>;
  /** A la papelera de Notion, nunca un borrado del todo. Devuelve las que fueron. */
  abstract eliminar(ids: string[]): Promise<string[]>;
  /** De vuelta desde la papelera. Devuelve las que volvieron. */
  abstract restaurar(ids: string[]): Promise<string[]>;
  abstract eliminadas(): Promise<EliminadaGuardada[]>;
}

/**
 * Habla con puente.py a traves del proxy de ng serve. El token de Notion se
 * queda en el puente: aqui solo viajan los cambios.
 */
@Injectable()
export class EditorLocal implements EditorDeCandidaturas {
  async opciones(): Promise<OpcionesDeEdicion | null> {
    try {
      const respuesta = await fetch('/api/opciones');
      return respuesta.ok ? ((await respuesta.json()) as OpcionesDeEdicion) : null;
    } catch {
      // Sin puente arrancado el panel sigue funcionando, solo que sin editar.
      return null;
    }
  }

  async guardar(id: string, cambios: CambiosDeCandidatura): Promise<void> {
    const respuesta = await fetch(`/api/candidaturas/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cambios),
    });
    if (!respuesta.ok) {
      const cuerpo = (await respuesta.json().catch(() => null)) as { error?: string } | null;
      throw new Error(cuerpo?.error ?? $localize`:Error del servicio intermedio con su codigo HTTP@@editor.puente.respuesta:El puente respondió ${respuesta.status}:estado:`);
    }
  }

  /** El puente no guarda historial: deshacer es mandar el estado anterior. */
  async deshacerEstado(id: string, anterior: EstadoDeCandidatura): Promise<EstadoDeCandidatura> {
    await this.guardar(id, { estado: anterior });
    return anterior;
  }

  eliminar(ids: string[]): Promise<string[]> {
    return this.papelera('eliminar', ids);
  }

  restaurar(ids: string[]): Promise<string[]> {
    return this.papelera('restaurar', ids);
  }

  async eliminadas(): Promise<EliminadaGuardada[]> {
    try {
      const respuesta = await fetch('/api/eliminadas');
      return respuesta.ok ? ((await respuesta.json()) as EliminadaGuardada[]) : [];
    } catch {
      return [];
    }
  }

  /** Si unas salen y otras no (207), devuelve solo las que salieron: no se finge el resto. */
  private async papelera(accion: 'eliminar' | 'restaurar', ids: string[]): Promise<string[]> {
    const respuesta = await fetch(`/api/candidaturas/${accion}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    const cuerpo = (await respuesta.json().catch(() => null)) as { hechas?: string[]; error?: string } | null;
    if (!respuesta.ok) {
      throw new Error(cuerpo?.error ?? $localize`:Error del servicio intermedio con su codigo HTTP@@editor.puente.respuesta:El puente respondió ${respuesta.status}:estado:`);
    }
    return cuerpo?.hechas ?? [];
  }
}

const DEMO_NO_ELIMINA = $localize`:Error al eliminar en la demo@@editor.demo.noElimina:La demo no elimina nada`;

/** La demo publica enseña datos de ejemplo: no hay nada que guardar. */
@Injectable()
export class EditorDemo implements EditorDeCandidaturas {
  async opciones(): Promise<OpcionesDeEdicion | null> {
    return null;
  }

  async guardar(): Promise<void> {
    throw new Error($localize`:Error al guardar en la demo@@editor.demo.noGuarda:La demo no guarda cambios`);
  }

  async deshacerEstado(): Promise<EstadoDeCandidatura> {
    throw new Error($localize`:Error al guardar en la demo@@editor.demo.noGuarda:La demo no guarda cambios`);
  }

  async eliminar(): Promise<string[]> {
    throw new Error(DEMO_NO_ELIMINA);
  }

  async restaurar(): Promise<string[]> {
    throw new Error(DEMO_NO_ELIMINA);
  }

  async eliminadas(): Promise<EliminadaGuardada[]> {
    return [];
  }
}

/** La misma regla que elegirRepositorio: cada quien edita lo que lee. */
export function elegirEditor(esDesarrollo: boolean, conSesion: boolean): Type<EditorDeCandidaturas> {
  if (esDesarrollo) return EditorLocal;
  return conSesion ? EditorApi : EditorDemo;
}
