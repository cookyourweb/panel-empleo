import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export const TIPOS_DE_CONSENTIMIENTO = {
  almacenarCv: 'almacenar_cv',
  enviarCvAIa: 'enviar_cv_a_ia',
} as const;

export type TipoDeConsentimiento = (typeof TIPOS_DE_CONSENTIMIENTO)[keyof typeof TIPOS_DE_CONSENTIMIENTO];

/**
 * Version del texto de consentimiento. Si el texto cambia de verdad (otro
 * proveedor, otro uso) se sube la version: el servidor no da por bueno un
 * consentimiento anterior (REQ-2.2). Debe coincidir con la del servidor.
 *
 * v2: el texto cubre tambien la generacion de CV y cartas, el envio a EE. UU.,
 * como borrar el CV y retirar el consentimiento, y la mayoria de edad. Los
 * consentimientos v1 ya no cuentan: hay que aceptar de nuevo.
 *
 * v3: el CV se envia cada vez que ella pide leerlo (no una sola vez) y, con su
 * propia clave guardada, se procesa en su cuenta del proveedor. Los
 * consentimientos v2 ya no cuentan.
 */
export const VERSION_DE_CONSENTIMIENTO = 'v3';

/** POST /consentimientos. El token lo pone el interceptor conToken. */
export async function enviarConsentimiento(
  http: HttpClient,
  urlApi: string,
  tipo: TipoDeConsentimiento,
  version: string,
): Promise<void> {
  await firstValueFrom(http.post(`${urlApi}/consentimientos`, { tipo, version }));
}

/** Lo que acepta la casilla de <app-consentimiento>: guardar el CV y enviarlo a la IA. */
export async function registrarConsentimientosDelCv(
  consentir: (tipo: TipoDeConsentimiento, version: string) => Promise<void>,
): Promise<void> {
  await consentir(TIPOS_DE_CONSENTIMIENTO.almacenarCv, VERSION_DE_CONSENTIMIENTO);
  await consentir(TIPOS_DE_CONSENTIMIENTO.enviarCvAIa, VERSION_DE_CONSENTIMIENTO);
}
