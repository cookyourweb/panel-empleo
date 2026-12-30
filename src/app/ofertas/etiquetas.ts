/**
 * Los nombres de los campos de una candidatura, en un solo sitio.
 *
 * La tabla, la ficha y el formulario de edicion nombran los mismos campos: si
 * cada una tuviera su copia, habria que traducir lo mismo tres veces y acabarian
 * diciendo cosas distintas. Las que difieren solo en el texto en español
 * (Tipo contrato, Tipo de contrato) tienen cada una su clave, porque una
 * traduccion sale de cada texto original.
 */
export const ETIQUETAS = {
  empresa: $localize`:Nombre de campo@@campo.empresa:Empresa`,
  puesto: $localize`:Nombre de campo@@campo.puesto:Puesto`,
  estado: $localize`:Nombre de campo@@campo.estado:Estado`,
  fase: $localize`:Nombre de campo@@campo.fase:Fase`,
  modalidad: $localize`:Nombre de campo@@campo.modalidad:Modalidad`,
  ubicacion: $localize`:Nombre de campo@@campo.ubicacion:Ubicación`,
  salario: $localize`:Nombre de campo@@campo.salario:Salario`,
  viaEnvio: $localize`:Nombre de campo@@campo.viaEnvio:Vía envío`,
  fechaEnvio: $localize`:Nombre de campo@@campo.fechaEnvio:Fecha envío`,
  fechaPublicacion: $localize`:Nombre de campo@@campo.fechaPublicacion:Publicada`,
  enlaceDeOferta: $localize`:Columna con el enlace a la oferta@@campo.enlaceDeOferta:Oferta`,
  linkOferta: $localize`:Campo del formulario con la direccion de la oferta@@campo.linkOferta:Link oferta`,
  seguimiento: $localize`:Nombre de campo@@campo.seguimiento:Seguimiento`,
  descripcion: $localize`:Nombre de campo@@campo.descripcion:Descripción`,
  tipoContratoCorto: $localize`:Nombre de campo, version corta de la tabla@@campo.tipoContratoCorto:Tipo contrato`,
  tipoContrato: $localize`:Nombre de campo@@campo.tipoContrato:Tipo de contrato`,
  modoContratacionCorto: $localize`:Nombre de campo, version corta de la tabla@@campo.modoContratacionCorto:Modo contratación`,
  modoContratacion: $localize`:Nombre de campo@@campo.modoContratacion:Modo de contratación`,
  idioma: $localize`:Nombre de campo@@campo.idioma:Idioma`,
  palabrasClave: $localize`:Nombre de campo@@campo.palabrasClave:Palabras clave`,
  verificada: $localize`:Nombre de campo@@campo.verificada:Verificada`,
  tags: $localize`:Nombre de campo@@campo.tags:Tags`,
  fechaEntrevista: $localize`:Nombre de campo@@campo.fechaEntrevista:Fecha entrevista`,
  formatoTecnico: $localize`:Nombre de campo@@campo.formatoTecnico:Formato técnico`,
  nombreContacto: $localize`:Nombre de campo@@campo.nombreContacto:Nombre contacto`,
  telefonoContacto: $localize`:Nombre de campo@@campo.telefonoContacto:Teléfono contacto`,
  emailEmpresa: $localize`:Nombre de campo@@campo.emailEmpresa:Email empresa`,
  emailEnviado: $localize`:Nombre de campo@@campo.emailEnviado:Email enviado`,
  notas: $localize`:Nombre de campo@@campo.notas:Notas`,
  cvUsado: $localize`:Nombre de campo@@campo.cvUsado:CV usado`,
  cv: $localize`:Columna del CV enviado@@campo.cv:CV`,
  cvGenerado: $localize`:Nombre de campo@@campo.cvGenerado:CV generado`,
  cvGeneradoEnlace: $localize`:Campo del formulario@@campo.cvGeneradoEnlace:CV generado (enlace)`,
  carta: $localize`:Columna de la carta@@campo.carta:Carta`,
  cartaDePresentacion: $localize`:Nombre de campo@@campo.cartaDePresentacion:Carta de presentación`,
  prep: $localize`:Columna de la preparacion de la entrevista@@campo.prep:Prep`,
  preparacion: $localize`:Nombre de campo@@campo.preparacion:Preparación`,
  preparacionEnlace: $localize`:Campo del formulario@@campo.preparacionEnlace:Preparación (enlace)`,
  avisoAutonoma: $localize`:Columna@@campo.avisoAutonoma:Aviso autónoma`,
  avisoAutonomaEnCarta: $localize`:Nombre de campo@@campo.avisoAutonomaEnCarta:Aviso autónoma en carta`,
  fuente: $localize`:Nombre de campo@@campo.fuente:Fuente`,
  encaje: $localize`:Nombre de campo@@campo.encaje:Puntuación de encaje`,
  avisos: $localize`:Nombre de campo@@campo.avisos:Avisos`,
} as const;

/** Lo que se lee en una celda de enlace, en vez de la direccion. */
export const TEXTOS_DE_ENLACE = {
  abrir: $localize`:Texto de un enlace de la tabla@@enlace.abrir:Abrir`,
  ver: $localize`:Texto de un enlace de la tabla@@enlace.ver:Ver`,
  abrirCv: $localize`:Texto de un enlace de la ficha@@enlace.abrirCv:Abrir CV`,
  abrirCvBase: $localize`:Texto de un enlace de la ficha@@enlace.abrirCvBase:Abrir CV base`,
  abrirPrep: $localize`:Texto de un enlace de la ficha@@enlace.abrirPrep:Abrir prep`,
} as const;

/** El idioma en que esta escrita la oferta, dicho en el idioma de la pantalla. */
export const IDIOMAS_DE_OFERTA = {
  es: $localize`:Idioma de una oferta@@idiomaDeOferta.es:Español`,
  en: $localize`:Idioma de una oferta@@idiomaDeOferta.en:Inglés`,
} as const;

/** Los avisos que pone el sistema llegan como codigo; los escritos a mano, tal cual. */
const AVISOS_DEL_SISTEMA: Record<string, string> = {
  salario_bajo: $localize`:Aviso de una oferta@@aviso.salarioBajo:Salario bajo`,
  ubicacion: $localize`:Aviso de una oferta@@aviso.ubicacion:Ubicación lejana`,
  posible_duplicada: $localize`:Aviso de una oferta@@aviso.duplicada:Posible duplicada`,
};

export const nombreDeAviso = (aviso: string): string => AVISOS_DEL_SISTEMA[aviso] ?? aviso;

/** Lo que el sistema rellena solo: que se sepa que se puede corregir. */
export const AYUDAS = {
  oferta: $localize`:Ayuda del grupo de datos de la oferta@@ayuda.oferta:Los datos de la oferta se rellenan solos al captarla; puedes corregirlos y el cambio solo lo ves tú.`,
  estado: $localize`:Ayuda de un campo@@ayuda.estado:Cambia solo cuando el sistema genera el CV o envía la candidatura; puedes cambiarlo a mano.`,
  fechaEnvio: $localize`:Ayuda de un campo@@ayuda.fechaEnvio:Se rellena sola al marcar Enviado; puedes cambiarla. Si la borras, vuelve la fecha automática.`,
  fechaEntrevista: $localize`:Ayuda de un campo@@ayuda.fechaEntrevista:Se rellena sola al marcar Entrevista si está vacía; puedes cambiarla.`,
  encaje: $localize`:Ayuda de un campo@@ayuda.encaje:La calcula el sistema; puedes cambiarla. Si la borras en una Pendiente, se vuelve a calcular.`,
  avisos: $localize`:Ayuda de un campo@@ayuda.avisos:Los añade el sistema al revisar la oferta; puedes quitarlos o escribir los tuyos.`,
  idioma: $localize`:Ayuda de un campo@@ayuda.idioma:Se detecta al captar la oferta y decide el idioma del CV; puedes corregirlo.`,
  fuente: $localize`:Ayuda de un campo@@ayuda.fuente:Se anota sola al captar la oferta; puedes corregirla.`,
  emailEnviado: $localize`:Ayuda de un campo@@ayuda.emailEnviado:Puede anotarlo el sistema al enviar; puedes corregirlo.`,
  cv: $localize`:Ayuda de un campo@@ayuda.cv:Se rellena solo al generar el CV; puedes cambiar el enlace.`,
  carta: $localize`:Ayuda de un campo@@ayuda.carta:Se escribe sola al generar el CV; puedes editarla.`,
  cvUsado: $localize`:Ayuda de un campo@@ayuda.cvUsado:Se anota solo al generar el CV; puedes cambiarlo.`,
  avisoAutonoma: $localize`:Ayuda de un campo@@ayuda.avisoAutonoma:Puede marcarlo el sistema al escribir la carta; puedes cambiarlo.`,
} as const;

/** Una casilla marcada, tal como se lee en la tabla y en la ficha. */
export const SI = $localize`:Casilla marcada@@casilla.si:Sí`;

/** Los grupos en que se reparten columnas y campos. Las claves son las del catalogo. */
export const TITULOS_DE_GRUPO = {
  Oferta: $localize`:Grupo de campos@@grupo.oferta:Oferta`,
  Candidatura: $localize`:Grupo de campos@@grupo.candidatura:Candidatura`,
  Documentos: $localize`:Grupo de campos@@grupo.documentos:Documentos`,
  Cabecera: $localize`:Grupo del formulario de edicion@@grupo.cabecera:Oferta: lo principal`,
} as const;
