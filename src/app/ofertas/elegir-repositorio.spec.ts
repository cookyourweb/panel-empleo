import { elegirRepositorio } from './elegir-repositorio';
import { RepositorioApi } from './repositorio-api';
import { RepositorioDemo } from './repositorio-demo';
import { RepositorioLocal } from './repositorio-local';

describe('elegirRepositorio', () => {
  it.each([true, false])('en desarrollo lee los datos locales (sesion: %s)', (conSesion) => {
    expect(elegirRepositorio(true, conSesion)).toBe(RepositorioLocal);
  });

  it('fuera de desarrollo y con sesion lee lo suyo de cv-server', () => {
    expect(elegirRepositorio(false, true)).toBe(RepositorioApi);
  });

  it('fuera de desarrollo y sin sesion solo hay datos de ejemplo', () => {
    expect(elegirRepositorio(false, false)).toBe(RepositorioDemo);
  });
});
