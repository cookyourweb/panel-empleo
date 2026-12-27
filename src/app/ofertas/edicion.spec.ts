import { Candidatura } from './dominio';
import { aplicarCambios, CAMPOS_EDITABLES, cambiosEntre, errorDeBorrador, valoresEditables } from './edicion';

const UNA: Candidatura = {
  id: 'n1',
  estado: 'En proceso',
  fase: 'CV enviado',
  notas: 'Llamar',
  oferta: { id: 'o1', empresa: 'Acme', puesto: 'Frontend', idioma: 'en', salario: '60k', verificada: true },
};

describe('valoresEditables', () => {
  it('da un valor por cada campo editable, tambien los vacios, para poder rellenarlos', () => {
    const valores = valoresEditables(UNA);

    expect(valores['empresa']).toBe('Acme');
    expect(valores['salario']).toBe('60k');
    expect(valores['fase']).toBe('CV enviado');
    expect(valores['verificada']).toBe(true);
    expect(valores['ubicacion']).toBe('');
    expect(valores['avisoAutonoma']).toBe(false);
  });

  it('estan todos los campos que admite el servidor, ni uno menos', () => {
    const DEL_SERVIDOR = [
      'puesto', 'ubicacion', 'salario', 'tipoContrato', 'descripcion', 'nombreContacto', 'telefonoContacto', 'notas',
      'fase', 'formatoTecnico', 'palabrasClave', 'viaEnvio', 'modoContratacion', 'cvUsado', 'carta', 'fuente',
      'empresa', 'emailEmpresa', 'emailEnviado', 'enlace', 'cv', 'prep', 'modalidad', 'idioma', 'fechaEnvio',
      'fechaEntrevista', 'seguimiento', 'fechaPublicacion', 'encaje', 'avisos', 'verificada', 'avisoAutonoma', 'estado',
    ];

    expect(CAMPOS_EDITABLES.map((c) => c.clave).sort()).toEqual(DEL_SERVIDOR.sort());
  });

  it('una puntuacion de 0 es un valor, no un hueco', () => {
    expect(valoresEditables({ ...UNA, encaje: 0 })['encaje']).toBe('0');
    expect(valoresEditables(UNA)['encaje']).toBe('');
  });

  it('un idioma que nadie ha dicho sale vacio, para poder elegirlo', () => {
    const sinDato = { ...UNA, oferta: { ...UNA.oferta, idiomaSinDato: true as const } };

    expect(valoresEditables(sinDato)['idioma']).toBe('');
    expect(valoresEditables(UNA)['idioma']).toBe('en');
  });
});

describe('cambiosEntre', () => {
  it('solo devuelve lo que cambio', () => {
    const antes = valoresEditables(UNA);

    expect(cambiosEntre(antes, { ...antes, notas: 'Llamar el lunes', verificada: false })).toEqual({
      notas: 'Llamar el lunes',
      verificada: false,
    });
  });

  it('espacios de mas al principio o al final no cuentan como cambio', () => {
    const antes = valoresEditables(UNA);

    expect(cambiosEntre(antes, { ...antes, notas: '  Llamar ' })).toEqual({});
  });
});

describe('aplicarCambios', () => {
  it('pone cada cambio en la oferta o en la candidatura, segun de quien sea', () => {
    const despues = aplicarCambios(UNA, { salario: '70k', fase: 'Entrevista técnica' });

    expect(despues.oferta.salario).toBe('70k');
    expect(despues.fase).toBe('Entrevista técnica');
    expect(UNA.oferta.salario).toBe('60k');
  });

  it('vaciar un campo lo quita, igual que llega de Notion', () => {
    const despues = aplicarCambios(UNA, { notas: '', verificada: false });

    expect(despues).not.toHaveProperty('notas');
    expect(despues.oferta).not.toHaveProperty('verificada');
  });

  it('una modalidad que el dominio no conoce no se guarda', () => {
    expect(aplicarCambios(UNA, { modalidad: 'Marte' }).oferta).not.toHaveProperty('modalidad');
    expect(aplicarCambios(UNA, { modalidad: 'Remoto' }).oferta.modalidad).toBe('Remoto');
  });
});

describe('cambiosEntre · como viaja cada campo nuevo', () => {
  const antes = valoresEditables({ ...UNA, encaje: 12, avisos: ['salario_bajo'], fechaEnvio: '2026-09-01' });

  it('sin tocar nada no se manda nada, ni la fecha de envio que se ve', () => {
    expect(cambiosEntre(antes, { ...antes, avisos: ['salario_bajo'] })).toEqual({});
  });

  it('el encaje va como numero entero, tambien el 0 y los negativos', () => {
    expect(cambiosEntre(antes, { ...antes, encaje: '0' })).toEqual({ encaje: 0 });
    expect(cambiosEntre(antes, { ...antes, encaje: '-40' })).toEqual({ encaje: -40 });
  });

  it('vaciar el encaje manda null, no 0 ni texto vacio', () => {
    expect(cambiosEntre(antes, { ...antes, encaje: '' })).toEqual({ encaje: null });
  });

  it('los avisos van como la lista entera que queda, y vacia si no queda ninguno', () => {
    expect(cambiosEntre(antes, { ...antes, avisos: ['salario_bajo', 'llamar'] })).toEqual({ avisos: ['salario_bajo', 'llamar'] });
    expect(cambiosEntre(antes, { ...antes, avisos: [] })).toEqual({ avisos: [] });
  });

  it('la fecha va como AAAA-MM-DD, y vaciarla manda texto vacio', () => {
    expect(cambiosEntre(antes, { ...antes, fechaEnvio: '2026-09-02' })).toEqual({ fechaEnvio: '2026-09-02' });
    expect(cambiosEntre(antes, { ...antes, fechaEnvio: '' })).toEqual({ fechaEnvio: '' });
  });

  it('un texto se vacia con texto vacio, nunca con null', () => {
    const conFuente = { ...antes, fuente: 'LinkedIn' };

    expect(cambiosEntre(conFuente, { ...conFuente, fuente: '  ' })).toEqual({ fuente: '' });
  });
});

describe('errorDeBorrador', () => {
  it.each(['3.5', '2001', '-2001', '1e3'])('un encaje de %s no se manda: se avisa', (encaje) => {
    expect(errorDeBorrador({ encaje })).toContain('-2000');
  });

  it.each(['', '0', '2000', '-2000', ' 7 '])('un encaje de "%s" vale', (encaje) => {
    expect(errorDeBorrador({ encaje })).toBeNull();
  });
});

describe('aplicarCambios · campos nuevos', () => {
  it('deja el 0, los avisos, la fuente, el estado y el idioma donde se leen', () => {
    const despues = aplicarCambios(UNA, { encaje: 0, avisos: ['a'], fuente: 'LinkedIn', estado: 'Enviado', idioma: 'es' });

    expect(despues.encaje).toBe(0);
    expect(despues.avisos).toEqual(['a']);
    expect(despues.oferta.fuente).toBe('LinkedIn');
    expect(despues.estado).toBe('Enviado');
    expect(despues.oferta.idioma).toBe('es');
  });

  it('vaciarlos los quita, y el idioma vuelve a quedar sin dato', () => {
    const llena = { ...UNA, encaje: 5, avisos: ['a'] };

    const despues = aplicarCambios(llena, { encaje: null, avisos: [], idioma: '' });

    expect(despues).not.toHaveProperty('encaje');
    expect(despues).not.toHaveProperty('avisos');
    expect(valoresEditables(despues)['idioma']).toBe('');
  });
});
