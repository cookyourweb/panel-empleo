import { AltaPage } from './alta/alta.page';
import { conPerfil, sinPerfil } from './alta/con-perfil';
import { ExtractorDeCv } from './compartido/extractor-de-cv';
import { ExtractorDeCvHttp } from './compartido/extractor-de-cv-http';
import { RepositorioDePerfil } from './alta/repositorio-de-perfil';
import { crearRutas } from './app.routes';
import { BienvenidaPage } from './bienvenida/bienvenida.page';
import { CuentaPage } from './cuenta/cuenta.page';
import { RepositorioDeCuenta } from './cuenta/repositorio-de-cuenta';
import { PerfilPage } from './perfil/perfil.page';
import { RepositorioDeMiPerfil } from './perfil/repositorio-de-mi-perfil';
import { FuenteDeCuota } from './cuota/fuente-de-cuota';
import { FuenteDeCuotaDemo } from './cuota/fuente-de-cuota-demo';
import { FuenteDeCuotaHttp } from './cuota/fuente-de-cuota-http';
import { EntradaPage } from './entrada/entrada.page';
import { soloConSesion } from './sesion/solo-con-sesion';

describe('routes con el backend de alta apagado', () => {
  const rutas = crearRutas({ alta: false, encaje: false });
  const panel = rutas.find((ruta) => ruta.path === 'panel');

  it('no registra /alta ni /cuenta', () => {
    expect(rutas.map((ruta) => ruta.path)).not.toContain('alta');
    expect(rutas.map((ruta) => ruta.path)).not.toContain('cuenta');
  });

  it('el panel solo exige sesion, sin la comprobacion de perfil', () => {
    expect(panel?.canActivate).toEqual([soloConSesion]);
  });

  it('las rutas desconocidas, /alta incluida, caen en el comodin', () => {
    expect(rutas.at(-1)).toMatchObject({ path: '**', redirectTo: '' });
  });
});

describe('routes', () => {
  const routes = crearRutas({ alta: true, encaje: true });
  const entrar = routes.find((ruta) => ruta.path === 'entrar');
  const bienvenida = routes.find((ruta) => ruta.path === '');
  const panel = routes.find((ruta) => ruta.path === 'panel');
  const alta = routes.find((ruta) => ruta.path === 'alta');
  const cuenta = routes.find((ruta) => ruta.path === 'cuenta');
  const comodin = routes.find((ruta) => ruta.path === '**');

  it('tiene la ruta entrar con titulo', () => {
    expect(entrar?.title).toBe('Entrar');
  });

  it('carga EntradaPage de forma diferida', async () => {
    expect(entrar?.component).toBeUndefined();
    expect(await (entrar?.loadComponent as () => Promise<unknown>)()).toBe(EntradaPage);
  });

  it('la raiz es la bienvenida publica, cargada de forma diferida', async () => {
    expect(bienvenida?.title).toBe('Empleo | CookYourWebAI');
    expect(bienvenida?.pathMatch).toBe('full');
    expect(bienvenida?.canActivate).toBeUndefined();
    expect(await (bienvenida?.loadComponent as () => Promise<unknown>)()).toBe(BienvenidaPage);
  });

  it('el panel cuelga de /panel con la lista y la ficha', () => {
    expect(panel?.children?.map((hija) => hija.path)).toEqual(['', 'candidatura/:id']);
  });

  it('el panel conecta la cuota con el mismo flag que el alta', () => {
    const proveedor = (rutas: ReturnType<typeof crearRutas>) =>
      (rutas.find((r) => r.path === 'panel')?.providers as { provide: unknown; useClass: unknown }[]).find(
        (p) => p.provide === FuenteDeCuota,
      )?.useClass;

    expect(proveedor(crearRutas({ alta: true, encaje: false }))).toBe(FuenteDeCuotaHttp);
    expect(proveedor(crearRutas({ alta: false, encaje: false }))).toBe(FuenteDeCuotaDemo);
  });

  it('el panel exige sesion en cualquier entorno', () => {
    expect(panel?.canActivate?.[0]).toBe(soloConSesion);
  });

  it('S5.1: el panel sin perfil lleva al alta, tras comprobar la sesion', () => {
    expect(panel?.canActivate).toEqual([soloConSesion, conPerfil]);
  });

  it('S5.2: el alta exige sesion y no se repite con perfil', () => {
    expect(alta?.canActivate).toEqual([soloConSesion, sinPerfil]);
  });

  it('el alta carga AltaPage de forma diferida con sus puertos', async () => {
    expect(alta?.component).toBeUndefined();
    expect(await (alta?.loadComponent as () => Promise<unknown>)()).toBe(AltaPage);
    const tokens = (alta?.providers as { provide: unknown }[]).map((p) => p.provide);
    expect(tokens).toEqual(expect.arrayContaining([RepositorioDePerfil, ExtractorDeCv]));
  });

  it('mi perfil exige sesion, carga PerfilPage con su puerto y no existe sin el backend', async () => {
    const perfil = routes.find((ruta) => ruta.path === 'cuenta/perfil');
    expect(perfil?.canActivate).toEqual([soloConSesion]);
    expect(await (perfil?.loadComponent as () => Promise<unknown>)()).toBe(PerfilPage);
    expect((perfil?.providers as { provide: unknown }[]).map((p) => p.provide)).toContain(RepositorioDeMiPerfil);
    // Siempre el extractor real: la pantalla lee el perfil de verdad, nunca el de la demo.
    expect(perfil?.providers).toContainEqual({ provide: ExtractorDeCv, useClass: ExtractorDeCvHttp });
    expect(crearRutas({ alta: false, encaje: false }).map((r) => r.path)).not.toContain('cuenta/perfil');
  });

  it('la cuenta exige sesion y carga CuentaPage de forma diferida con su puerto', async () => {
    expect(cuenta?.canActivate).toEqual([soloConSesion]);
    expect(cuenta?.component).toBeUndefined();
    expect(await (cuenta?.loadComponent as () => Promise<unknown>)()).toBe(CuentaPage);
    const tokens = (cuenta?.providers as { provide: unknown }[]).map((p) => p.provide);
    expect(tokens).toEqual([RepositorioDeCuenta]);
  });

  it('solo entrar y la bienvenida son publicas', () => {
    const publicas = routes.filter((ruta) => !ruta.canActivate?.length).map((ruta) => ruta.path);

    expect(publicas.sort()).toEqual(['', '**', 'entrar']);
  });

  it('una ruta desconocida lleva a la bienvenida, no al panel', () => {
    expect(comodin?.redirectTo).toBe('');
  });
});
