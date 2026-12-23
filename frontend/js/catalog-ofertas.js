// ============================================================================
// MATRÍCULAS CLM 2027 — CATÁLOGO OFICIAL DE CURSOS Y OFERTA (106 CURSOS)
// Fuente compartida en tiempo real para Cursos y Oferta, Matrículas, Reportes,
// Panel Principal y Alerta Global de Metas por Curso y Turno.
// ============================================================================
(function () {
  if (window.CLMCatalog) return;

  const STORAGE_KEY = 'clm2027_offerings_catalog_v1';
  const LOCATIONS_KEY = 'clm2027_course_locations_v1';
  const DEFAULT_BECAS = 40;

  const CLASSROOM_LOCATIONS = [
    // EDIFICIO A
    'EDIFICIO A: LAB #1',
    'EDIFICIO A: LAB #2',
    'EDIFICIO A: TALLER DIBUJO ARQUITECTÓNICO',
    // EDIFICIO B PLANTA ALTA
    'EDIFICIO B PLANTA ALTA: LAB #3',
    'EDIFICIO B PLANTA ALTA: LAB #4',
    'EDIFICIO B PLANTA ALTA: LAB #5',
    'EDIFICIO B PLANTA ALTA: AULA TEÓRICA #1',
    'EDIFICIO B PLANTA ALTA: AULA TEÓRICA #2',
    'EDIFICIO B PLANTA ALTA: AULA TEÓRICA #3',
    'EDIFICIO B PLANTA ALTA: AULA TEÓRICA #4',
    // EDIFICIO C PLANTA ALTA
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #5',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #6',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #7',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #8',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #9',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #10',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #11',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #12',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #13',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #14',
    'EDIFICIO C PLANTA ALTA: AULA TEÓRICA #15',
    // EDIFICIO C PLANTA BAJA (ARTE Y CULTURA - EDITABLES)
    'EDIFICIO C PLANTA BAJA: AULA LITERARIA',
    'EDIFICIO C PLANTA BAJA: AULA PATRIMONIO',
    'EDIFICIO C PLANTA BAJA: AULA DE CANTO',
    'EDIFICIO C PLANTA BAJA: AULA DE TÍTERES',
    'EDIFICIO C PLANTA BAJA: AULA DE FOTOGRAFÍA',
    'EDIFICIO C PLANTA BAJA: TABLONCILLO',
    'EDIFICIO C PLANTA BAJA: AULA DE PRODUCCIÓN',
    'EDIFICIO C PLANTA BAJA: AULA DE MURALISMO',
    'EDIFICIO C PLANTA BAJA: AULA DE MÚSICA',
    'EDIFICIO C PLANTA BAJA: AULA DE TEATRO',
    'EDIFICIO C PLANTA BAJA: AULA ARTÍSTICA',
    'EDIFICIO C PLANTA BAJA: AULA DE BARRO',
    // EDIFICIO D PLANTA ALTA
    'EDIFICIO D PLANTA ALTA: LAB #6',
    'EDIFICIO D PLANTA ALTA: LAB #7',
    'EDIFICIO D PLANTA ALTA: AULA TEÓRICA #16',
    'EDIFICIO D PLANTA ALTA: AULA TEÓRICA #17',
    'EDIFICIO D PLANTA ALTA: AULA TEÓRICA #18',
    'EDIFICIO D PLANTA ALTA: AULA TEÓRICA #19',
    'EDIFICIO D PLANTA ALTA: AULA TEÓRICA #20',
    // EDIFICIO D PLANTA BAJA
    'EDIFICIO D PLANTA BAJA: TALLER DE MOTO',
    'EDIFICIO D PLANTA BAJA: TALLER DE ELECTRICIDAD',
    'EDIFICIO D PLANTA BAJA: TALLER DE CONSTRUCCIÓN',
    // EDIFICIO E PLANTA ALTA
    'EDIFICIO E PLANTA ALTA: TALLER TEXTIL',
    // EDIFICIO E PLANTA BAJA
    'EDIFICIO E PLANTA BAJA: TALLER SOLDADURA',
    'EDIFICIO E PLANTA BAJA: TALLER GENERAL',
  ];

  function readLocationsMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCATIONS_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeLocationsMap(map) {
    try {
      localStorage.setItem(LOCATIONS_KEY, JSON.stringify(map || {}));
    } catch {}
  }

  // 106 cursos oficiales proporcionados por el Centro Cultural y Politécnico JCU
  // [INDICADOR, SECTOR_OFICIAL_HOJA, CURSO]
  const SEED_ROWS = [
    // ARTE Y CULTURA (27 cursos)
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'COMPOSICION MUSICAL'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'TECNICA BASICA DE CANTO'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'COMPOSICION COREOGRAFICA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'APRECIACION DE LA MUSICA NICARAGUENSE'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'CREACION DE PODCAST'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'PRODUCCION DE EVENTOS CULTURALES'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'ESCENOGRAFIA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'MAQUILLAJE ARTISTICO'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'MAQUILLAJE TEATRAL'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'TECNICA DE FOTOGRAFIA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'DIBUJO Y PINTURA ARTISTICAS'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'PRODUCCION DE AUDIO Y SONIDO'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'DIRECCION DE COROS ARTISTICOS'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'TECNICAS DE NARRACION ORAL ESCENICA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'ELABORACION DE TITERES'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'RITMO POPULARES'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'TECNICAS DE MANIPULACION DE TITERES'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'DANZA FOLCLORICA SONES Y MARIMBA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'DANZA CONTEMPORANEA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'TECNICAS DE TEATRO'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'TECNICAS DE MURALISMO'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'ELABORACION DE BARRO'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'PINTURA PRIMITIVISMA'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'Guía del Patrimonio Históricas y Cultural'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'Elaboración de Máscaras Expresivas'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'Técnicas para la Creación Poética y Narrativa'],
    ['ARTE Y CULTURA', 'COMERCIO Y SERVICIO', 'Narración de Cuentos'],

    // COMERCIO (62 cursos)
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'SISTEMAS OPERATIVOS Y OFIMATICA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'EXCEL BÁSICO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'EXCEL AVANZADO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'REPARACIÓN DE EQUIPO DE COMPUTO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'OFFICE INTEGRADO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'USO Y MANEJO DE LA WEB'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'HERRAMIENTAS DE DISEÑO GRAFICO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CREACION DE PAGINA WEB'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ESTRUCTURA DE RED DE AREA LOCAL'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'PROGRAMACION DE APLICACIONES WEB'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'PROGRAMACION DE APLICACIONES MOVILES ANDROID'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'DISEÑO DE PRESENTACIONES'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'TABLAS DINAMICAS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'DESARROLLO WEB CON HTML Y JAVASCRIPT'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'PROGRAMACION WEB CON PHP Y MYSQL'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'INTRODUCCION AL DISEÑO GRAFICO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CABLEADO ESTRUCTURADO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'DISEÑO DE ILUSTRACIOES'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'DISEÑO DE BASE DE DATOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ANALISIS Y DISEÑO DE SISTEMAS INFORMATICOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'DESARROLLO DE SISTEMAS INFORMATICOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION DE RECURSOS HUMANOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'MARKETING DE EMRPENDIMIENTO Y NEGOCIOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ELABORACION DE PLANILLAS DE PAGO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ENGLISH A1 BREAKTHROUGH'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ENGLISH A2 WAYSTAGE'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CONTABILIDAD DE COSTO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CONTABILIDAD Y PLANIFICACION TRIBUTARIA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CONTABILIDAD DE GESTION EN LA PYME'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION DE TALENTO HUMANO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'EDUCACIN FINANCIERA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ANALISIS FINANCIERO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'TECNICA DE FACTURACION Y CAJA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'TECNICAS DE COBRANZA Y RECUPERACION DE CARTERA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ATENCION AL CLIENTE'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTIÓN DE CALIDAD'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GERENCIAS DE EMPRESA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'REGISTRO CONTABLE DE LAS OPERACIONES DE COSTO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION DE CARTERA Y COBRO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'EVALUACION DEL DESEMPEÑO DE PERSONAL'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ANALISIS FINANCIERO DE OPERACIONES BANCARIAS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'OPERACIONES DE CAJA BANCARIA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'REGISTRO CONTABLES'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'FUNDAMENTO DE CONTABILIDAD'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ELABORACION DE ESTADOS FINANCIEROS COSTO DE PRODUCCION E IMPUESTOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CONTROL DE REGISTRO DE OPERACIONES DE CAJA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'OPERACIONES DE CAJA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'MARKETING DIGITAL'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ESTRATEGIAS DE MARKETING Y PUBLICIDAD'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ANALISIS DE MERCADO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION DE MARCA E IDENTIDAD CORPORATIVA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'PROMOCION Y PUBLICIDAD'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'SERVICIO DE ATENCION AL CLIENTE'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'RECLUTAMIENTO,SELECCIÓN Y CONTRATACION DE PERSONAL'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION ADUANERAS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'OPERACIONES DE CAJA BANCO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ANALISIS FINANCIERO BANCARIOS'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'CONTABILIDAD BANCARIA'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'OPERACIONES DEL PROCESO ADMINISTRATIVO'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION DE OPERACIONES CONTABLES'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'GESTION AUTOMATIZADA DE INFORMACION CONTABLE'],
    ['COMERCIO', 'COMERCIO Y SERVICIO', 'ANALISIS DE INFORMACION FINANCIERA'],

    // INDUSTRIA (17 cursos)
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'INSTALACIONES ELECTRICA RESIDECIAL Y COMERCIAL'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'SOLDADURA DE ESTRUCTURAS LIVIANAS'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'SISTEMA ELECTRICO DE MOTOCICLETA'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'REPARACION Y MANTENIMIENTO DE MOTOCICLETA'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'COSTURA CREATIVA'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'DISEÑO Y MODELADO DE VIVIENDA 3D'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'HIGIENE Y SEGURIDAD DEL TRABAJO'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'GESTION DE LA PREVENCION DE RIESGOS LABORALES'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'LEVANTAMIENTOS CATASTRALES'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'INSTALACIONES DE REDES Y APARATOS HIDROSANITARIOS'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'INSTALACION DE CIELO Y PARTICIONES'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'INSTALACIONES DE CERAMICAS'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'ACABADO DE SUPERFICIE'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'TRAZOS DE PATRONES'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'CONFECCION DE VESTIMENTAS PARA DAMAS'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'CONFECCION DE VESTIMENTAS PARA DAMA Y CABALLERO'],
    ['INDUSTRIA', 'INDUSTRIA Y CONSTRUCCIÓN', 'CONFECCION DE VESTIMENTA INFANTIL'],
  ];

  function normalizeText(v) {
    return String(v || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .toUpperCase();
  }

  // Mapeo oficial a los 3 sectores de la Hoja de Matrícula y Reportes:
  // ARTE Y CULTURA | COMERCIO Y SERVICIO | INDUSTRIA Y CONSTRUCCIÓN
  function resolveOfficialSector(indicador, sector) {
    const indNorm = normalizeText(indicador);
    if (indNorm === 'AYC' || indNorm.includes('ARTE') || indNorm.includes('CULTUR')) return 'ARTE Y CULTURA';
    if (indNorm.includes('INDUSTRIA') || indNorm.includes('CONSTRUCC')) return 'INDUSTRIA Y CONSTRUCCIÓN';
    if (indNorm.includes('COMERCIO') || indNorm.includes('SERVICIO')) return 'COMERCIO Y SERVICIO';

    const secNorm = normalizeText(sector);
    if (secNorm.includes('ARTE') || secNorm.includes('CULTUR')) return 'ARTE Y CULTURA';
    if (secNorm.includes('INDUSTRIA') || secNorm.includes('CONSTRUCC')) return 'INDUSTRIA Y CONSTRUCCIÓN';
    if (secNorm.includes('COMERCIO') || secNorm.includes('SERVICIO')) return 'COMERCIO Y SERVICIO';
    return 'COMERCIO Y SERVICIO';
  }

  function normalizeIndicator(indicador, sector) {
    const norm = normalizeText(indicador);
    if (['TIC', 'CLM', 'EC', 'ING', 'AYC'].includes(norm)) return norm;
    if (norm.includes('ARTE') || norm.includes('CULTUR')) return 'AYC';
    if (norm.includes('INGLES') || norm.includes('ENGLISH')) return 'ING';
    if (norm.includes('TIC') || norm.includes('COMPUT') || norm.includes('OFIMAT') || norm.includes('WEB') || norm.includes('PROGRAM')) return 'TIC';
    if (norm.includes('COMERCIO') || norm.includes('INDUSTRIA')) return 'CLM';
    const secNorm = normalizeText(sector);
    if (secNorm.includes('ARTE') || secNorm.includes('CULTUR')) return 'AYC';
    return 'CLM';
  }

  const SHIFT_META_DEFS = [
    { key: 'meta_matutino', bucket: 'MATUTINO', short: 'MATUTINO', label: 'Matutino (L-V)' },
    { key: 'meta_vespertino', bucket: 'VESPERTINO', short: 'VESPERTINO', label: 'Vespertino (L-V)' },
    { key: 'meta_sab_matutino', bucket: 'SABADO (MATUTINO)', short: 'SÁBADO MAT.', label: 'Sábado (Matutino)' },
    { key: 'meta_sab_vespertino', bucket: 'SABADO (VESPERTINO)', short: 'SÁBADO VESP.', label: 'Sábado (Vespertino)' },
    { key: 'meta_sab_todo', bucket: 'SABADO (TODO EL DIA)', short: 'SÁBADO TODO', label: 'Sábado (Todo el día)' },
    { key: 'meta_dom_matutino', bucket: 'DOMINGO (MATUTINO)', short: 'DOMINGO MAT.', label: 'Domingo (Matutino)' },
    { key: 'meta_dom_vespertino', bucket: 'DOMINGO (VESPERTINO)', short: 'DOMINGO VESP.', label: 'Domingo (Vespertino)' },
    { key: 'meta_dom_todo', bucket: 'DOMINGO (TODO EL DIA)', short: 'DOMINGO TODO', label: 'Domingo (Todo el día)' },
  ];

  // Agrupa Sábado (Matutino, Vespertino, Todo el día) en SABATINO
  // y Domingo (Matutino, Vespertino, Todo el día) en DOMINICAL.
  function resolveShiftBucket(rawShift) {
    const norm = normalizeText(rawShift);
    if (!norm) return '';
    if (norm.includes('TODOS LOS TURNOS')) return '';
    if (norm === 'SABATINO' || norm === 'DOMINICAL') return norm;
    if (norm.includes('SABADO') && norm.includes('DOMINGO')) return 'SABADO (TODO EL DIA)';
    if (norm.includes('SABAD')) return norm.includes('TODO') || norm.includes('DIA') ? 'SABADO (TODO EL DIA)' : norm.includes('VESPERTIN') ? 'SABADO (VESPERTINO)' : 'SABADO (MATUTINO)';
    if (norm.includes('DOMING')) return norm.includes('TODO') || norm.includes('DIA') ? 'DOMINGO (TODO EL DIA)' : norm.includes('VESPERTIN') ? 'DOMINGO (VESPERTINO)' : 'DOMINGO (MATUTINO)';
    if (norm.includes('VESPERTIN')) return 'VESPERTINO';
    if (norm.includes('MATUTIN') || norm.includes('DIURN')) return 'MATUTINO';
    return 'MATUTINO';
  }

  // Metas consolidadas de Arte y Cultura (hoja AYC 2027): suma de becas por turno
  const AYC_SHIFT_METAS = {
    'COMPOSICION MUSICAL': { mat: 20, vesp: 20, sab_mat: 0, sab_vesp: 10, sab_todo: 0, dom_mat: 0, dom_vesp: 10, dom_todo: 0 },
    'TECNICA BASICA DE CANTO': { mat: 20, vesp: 20, sab_mat: 20, sab_vesp: 20, sab_todo: 0, dom_mat: 20, dom_vesp: 20, dom_todo: 0 },
    'COMPOSICION COREOGRAFICA': { mat: 0, vesp: 0, sab_mat: 10, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'APRECIACION DE LA MUSICA NICARAGUENSE': { mat: 10, vesp: 10, sab_mat: 10, sab_vesp: 0, sab_todo: 0, dom_mat: 10, dom_vesp: 0, dom_todo: 0 },
    'CREACION DE PODCAST': { mat: 10, vesp: 10, sab_mat: 0, sab_vesp: 10, sab_todo: 0, dom_mat: 10, dom_vesp: 0, dom_todo: 0 },
    'PRODUCCION DE EVENTOS CULTURALES': { mat: 10, vesp: 0, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'ESCENOGRAFIA': { mat: 0, vesp: 10, sab_mat: 0, sab_vesp: 10, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'MAQUILLAJE ARTISTICO': { mat: 30, vesp: 20, sab_mat: 0, sab_vesp: 0, sab_todo: 10, dom_mat: 0, dom_vesp: 0, dom_todo: 10 },
    'MAQUILLAJE TEATRAL': { mat: 20, vesp: 20, sab_mat: 0, sab_vesp: 0, sab_todo: 10, dom_mat: 0, dom_vesp: 0, dom_todo: 10 },
    'TECNICA DE FOTOGRAFIA': { mat: 20, vesp: 20, sab_mat: 0, sab_vesp: 0, sab_todo: 20, dom_mat: 0, dom_vesp: 0, dom_todo: 10 },
    'DIBUJO Y PINTURA ARTISTICAS': { mat: 50, vesp: 50, sab_mat: 0, sab_vesp: 0, sab_todo: 20, dom_mat: 0, dom_vesp: 0, dom_todo: 30 },
    'PRODUCCION DE AUDIO Y SONIDO': { mat: 10, vesp: 10, sab_mat: 10, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 10, dom_todo: 0 },
    'DIRECCION DE COROS ARTISTICOS': { mat: 0, vesp: 10, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'TECNICAS DE NARRACION ORAL ESCENICA': { mat: 10, vesp: 10, sab_mat: 0, sab_vesp: 10, sab_todo: 0, dom_mat: 0, dom_vesp: 10, dom_todo: 0 },
    'ELABORACION DE TITERES': { mat: 0, vesp: 10, sab_mat: 10, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 10, dom_todo: 0 },
    'RITMO POPULARES': { mat: 10, vesp: 0, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'TECNICAS DE MANIPULACION DE TITERES': { mat: 10, vesp: 0, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 10, dom_vesp: 0, dom_todo: 0 },
    'DANZA FOLCLORICA SONES Y MARIMBA': { mat: 10, vesp: 10, sab_mat: 0, sab_vesp: 10, sab_todo: 0, dom_mat: 10, dom_vesp: 0, dom_todo: 0 },
    'DANZA CONTEMPORANEA': { mat: 0, vesp: 10, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 10, dom_todo: 0 },
    'TECNICAS DE TEATRO': { mat: 10, vesp: 10, sab_mat: 10, sab_vesp: 0, sab_todo: 0, dom_mat: 10, dom_vesp: 0, dom_todo: 0 },
    'ELABORACION DE BARRO': { mat: 20, vesp: 20, sab_mat: 10, sab_vesp: 10, sab_todo: 0, dom_mat: 10, dom_vesp: 10, dom_todo: 0 },
    'PINTURA PRIMITIVISMA': { mat: 10, vesp: 10, sab_mat: 0, sab_vesp: 0, sab_todo: 10, dom_mat: 0, dom_vesp: 0, dom_todo: 10 },
    'GUIA DEL PATRIMONIO HISTORICAS Y CULTURAL': { mat: 10, vesp: 0, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'ELABORACION DE MASCARAS EXPRESIVAS': { mat: 10, vesp: 10, sab_mat: 0, sab_vesp: 10, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'TECNICAS PARA LA CREACION POETICA Y NARRATIVA': { mat: 0, vesp: 10, sab_mat: 10, sab_vesp: 0, sab_todo: 0, dom_mat: 0, dom_vesp: 0, dom_todo: 0 },
    'NARRACION DE CUENTOS': { mat: 0, vesp: 0, sab_mat: 0, sab_vesp: 0, sab_todo: 0, dom_mat: 10, dom_vesp: 0, dom_todo: 0 },
  };

  function buildSeedCatalog() {
    const now = new Date().toISOString();
    return SEED_ROWS.map(([indicador, sector, curso], idx) => {
      const officialSector = resolveOfficialSector(indicador, sector);
      const extraQuotaLimit = officialSector === 'ARTE Y CULTURA' ? 3 : 5;
      const ayc = AYC_SHIFT_METAS[normalizeText(curso)];
      if (ayc) {
        const meta_sabatino = ayc.sab_mat + ayc.sab_vesp + ayc.sab_todo;
        const meta_dominical = ayc.dom_mat + ayc.dom_vesp + ayc.dom_todo;
        return {
          id: `cat-${String(idx + 1).padStart(3, '0')}`,
          indicador,
          sector,
          curso,
          meta_matutino: ayc.mat,
          meta_vespertino: ayc.vesp,
          meta_sab_matutino: ayc.sab_mat,
          meta_sab_vespertino: ayc.sab_vesp,
          meta_sab_todo: ayc.sab_todo,
          meta_sabatino,
          meta_dom_matutino: ayc.dom_mat,
          meta_dom_vespertino: ayc.dom_vesp,
          meta_dom_todo: ayc.dom_todo,
          meta_dominical,
          becas: ayc.mat + ayc.vesp + meta_sabatino + meta_dominical,
          extra_quota_limit: extraQuotaLimit,
          turno: '',
          dias: '',
          fecha_inicio: '',
          horario: '',
          active: true,
          updated_at: now,
        };
      }
      return {
        id: `cat-${String(idx + 1).padStart(3, '0')}`,
        indicador,
        sector,
        curso,
        meta_matutino: 20,
        meta_vespertino: 20,
        meta_sabatino: 0,
        meta_dominical: 0,
        becas: DEFAULT_BECAS,
        extra_quota_limit: extraQuotaLimit,
        turno: '',
        dias: '',
        fecha_inicio: '',
        horario: '',
        active: true,
        updated_at: now,
      };
    });
  }

  function parseNonNegInt(val, fallback = 0) {
    if (val === '' || val === null || val === undefined) return fallback;
    const n = Number(String(val).replace(/[^0-9.\-]/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
  }

  function sanitizeItem(raw, fallbackIdx = 0) {
    const indicador = normalizeIndicator(raw.indicador, raw.sector);
    const sector = String(raw.sector || '').trim().toUpperCase() ||
      (indicador === 'INDUSTRIA' ? 'INDUSTRIA Y CONSTRUCCIÓN' : 'COMERCIO Y SERVICIO');
    const curso = String(raw.curso || raw.course_name || '').trim().replace(/\s+/g, ' ');
    const turnoRaw = String(raw.turno || raw.shift_name || '').trim();
    const turnoNorm = normalizeText(turnoRaw);
    const turno = turnoNorm.includes('TODOS LOS TURNOS')
      ? 'TODOS LOS TURNOS'
      : turnoNorm.includes('SABADO') && turnoNorm.includes('DOMINGO') ? '' : turnoRaw.toUpperCase();

    const hasSubWeekend =
      raw.meta_sab_matutino !== undefined ||
      raw.meta_sab_vespertino !== undefined ||
      raw.meta_sab_todo !== undefined ||
      raw.meta_dom_matutino !== undefined ||
      raw.meta_dom_vespertino !== undefined ||
      raw.meta_dom_todo !== undefined;

    const hasShiftMetas =
      raw.meta_matutino !== undefined ||
      raw.meta_vespertino !== undefined ||
      raw.meta_sabatino !== undefined ||
      raw.meta_dominical !== undefined ||
      hasSubWeekend;

    let meta_matutino = 0;
    let meta_vespertino = 0;
    let meta_sab_matutino = 0, meta_sab_vespertino = 0, meta_sab_todo = 0;
    let meta_dom_matutino = 0, meta_dom_vespertino = 0, meta_dom_todo = 0;

    if (hasShiftMetas) {
      meta_matutino = parseNonNegInt(raw.meta_matutino, 0);
      meta_vespertino = parseNonNegInt(raw.meta_vespertino, 0);
      meta_sab_matutino = parseNonNegInt(raw.meta_sab_matutino, 0);
      meta_sab_vespertino = parseNonNegInt(raw.meta_sab_vespertino, 0);
      meta_sab_todo = parseNonNegInt(raw.meta_sab_todo, parseNonNegInt(raw.meta_sabatino, 0));
      meta_dom_matutino = parseNonNegInt(raw.meta_dom_matutino, 0);
      meta_dom_vespertino = parseNonNegInt(raw.meta_dom_vespertino, 0);
      meta_dom_todo = parseNonNegInt(raw.meta_dom_todo, parseNonNegInt(raw.meta_dominical, 0));
    } else {
      const legacyBecas = raw.becas === '' || raw.becas === null || raw.becas === undefined
        ? DEFAULT_BECAS
        : parseNonNegInt(raw.becas, DEFAULT_BECAS);
      const bucket = resolveShiftBucket(turno);
      if (bucket === 'MATUTINO') meta_matutino = legacyBecas;
      else if (bucket === 'VESPERTINO') meta_vespertino = legacyBecas;
      else if (bucket.startsWith('SABADO')) meta_sab_todo = legacyBecas;
      else if (bucket.startsWith('DOMINGO')) meta_dom_todo = legacyBecas;
      else {
        meta_matutino = Math.ceil(legacyBecas / 2);
        meta_vespertino = Math.floor(legacyBecas / 2);
      }
    }

    const meta_sabatino = meta_sab_matutino + meta_sab_vespertino + meta_sab_todo;
    const meta_dominical = meta_dom_matutino + meta_dom_vespertino + meta_dom_todo;
    const totalBecas = meta_matutino + meta_vespertino + meta_sabatino + meta_dominical;
    const extraQuotaLimit = raw.extra_quota_limit === null || raw.extra_quota_limit === undefined || raw.extra_quota_limit === ''
      ? null : parseNonNegInt(raw.extra_quota_limit, null);

    const rawId = raw.id || `cat-${Date.now()}-${fallbackIdx}`;
    const locMap = readLocationsMap();
    const mappedLoc = locMap[rawId] || locMap[normalizeText(curso)] || '';
    const ubicacion = String(raw.ubicacion || raw.classroom_location || mappedLoc || '').trim().toUpperCase();

    return {
      id: rawId,
      indicador,
      sector,
      curso,
      meta_matutino,
      meta_vespertino,
      meta_sabatino,
      meta_dominical,
      meta_sab_matutino, meta_sab_vespertino, meta_sab_todo,
      meta_dom_matutino, meta_dom_vespertino, meta_dom_todo,
      becas: totalBecas,
      extra_quota_limit: extraQuotaLimit,
      turno,
      dias: String(raw.dias || raw.class_days || '').trim().toUpperCase(),
      fecha_inicio: String(raw.fecha_inicio || raw.start_date || '').trim(),
      horario: String(raw.horario || raw.schedule_time || '').trim(),
      ubicacion,
      active: raw.active !== false,
      updated_at: raw.updated_at || new Date().toISOString(),
    };
  }

  function getShiftMetaForItem(item, rawShift) {
    const normalized = normalizeText(rawShift);
    if (normalized === 'SABATINO' || normalized === 'SABADO') return Number(item.meta_sab_matutino || 0) + Number(item.meta_sab_vespertino || 0) + Number(item.meta_sab_todo || item.meta_sabatino || 0);
    if (normalized === 'DOMINICAL' || normalized === 'DOMINGO') return Number(item.meta_dom_matutino || 0) + Number(item.meta_dom_vespertino || 0) + Number(item.meta_dom_todo || item.meta_dominical || 0);
    const bucket = resolveShiftBucket(rawShift);
    const def = SHIFT_META_DEFS.find(d => d.bucket === bucket);
    if (def) return Number(item[def.key]) || 0;
    return Number(item.becas) || 0;
  }

  function readCatalog() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map((item, i) => sanitizeItem(item, i)).filter(item => item.curso);
      }
    } catch {
      // fallback to seed
    }
    const seed = buildSeedCatalog();
    writeCatalog(seed, false);
    return seed;
  }

  function writeCatalog(list, broadcast = true) {
    const clean = (Array.isArray(list) ? list : [])
      .map((item, i) => sanitizeItem(item, i))
      .filter(item => item.curso);
    const locMap = readLocationsMap();
    for (const item of clean) {
      if (item.ubicacion) {
        locMap[item.id] = item.ubicacion;
        locMap[normalizeText(item.curso)] = item.ubicacion;
      }
    }
    writeLocationsMap(locMap);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {}
    if (broadcast) notifyCatalogChange();
    return clean;
  }

  function notifyCatalogChange() {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('clm2027_live_sync');
        ch.postMessage({ type: 'CATALOG_UPDATED', at: Date.now() });
        ch.close();
      }
    } catch {}
    try {
      window.CLMAuth?.renderGlobalQuotaAlert();
    } catch {}
  }

  function findCourseMatch(courseName, shiftName = '') {
    const cNorm = normalizeText(courseName);
    const shNorm = normalizeText(shiftName);
    if (!cNorm) return null;
    const list = readCatalog().filter(i => i.active);
    if (shNorm) {
      const exact = list.find(i => normalizeText(i.curso) === cNorm && normalizeText(i.turno) === shNorm);
      if (exact) return exact;
    }
    return list.find(i => normalizeText(i.curso) === cNorm) || null;
  }

  function getExtraQuotaLimitForItem(item) {
    if (item?.extra_quota_limit !== null && item?.extra_quota_limit !== undefined && item?.extra_quota_limit !== '') {
      const configured = Number(item.extra_quota_limit);
      if (Number.isFinite(configured) && configured >= 0) return Math.round(configured);
    }
    const official = resolveOfficialSector(item.indicador, item.sector);
    return official === 'ARTE Y CULTURA' ? 3 : 5;
  }

  function computeOfferingStats(item, activeEnrollments, filterShift = '') {
    const cNorm = normalizeText(item.curso);
    const activeShiftBucket = resolveShiftBucket(filterShift || item.turno);
    const extraLimit = getExtraQuotaLimitForItem(item);

    const courseEnr = activeEnrollments.filter(e =>
      (e.status || 'ACTIVA') === 'ACTIVA' && normalizeText(e.specialty_course) === cNorm
    );

    const regularByBucket = {};
    const extraByBucket = {};
    for (const d of SHIFT_META_DEFS) {
      regularByBucket[d.bucket] = 0;
      extraByBucket[d.bucket] = 0;
    }

    for (const e of courseEnr) {
      const b = resolveShiftBucket(e.shift_name) || 'MATUTINO';
      if (e.is_extra_quota) extraByBucket[b] = (extraByBucket[b] || 0) + 1;
      else regularByBucket[b] = (regularByBucket[b] || 0) + 1;
    }

    const totalBecas = Number(item.meta_matutino || 0) + Number(item.meta_vespertino || 0) + Number(item.meta_sabatino || 0) + Number(item.meta_dominical || 0);

    // IMPORTANTE: Las matrículas adicionales (fuera de sistema) NO se suman a las metas reales
    const isWeekendGroup = activeShiftBucket === 'SABATINO' || activeShiftBucket === 'DOMINICAL';
    const groupKeys = activeShiftBucket === 'SABATINO'
      ? ['SABADO (MATUTINO)', 'SABADO (VESPERTINO)', 'SABADO (TODO EL DIA)']
      : activeShiftBucket === 'DOMINICAL'
        ? ['DOMINGO (MATUTINO)', 'DOMINGO (VESPERTINO)', 'DOMINGO (TODO EL DIA)'] : [];
    const regularEnrolled = isWeekendGroup
      ? groupKeys.reduce((sum, key) => sum + (regularByBucket[key] || 0), 0)
      : activeShiftBucket ? (regularByBucket[activeShiftBucket] || 0)
      : Object.values(regularByBucket).reduce((a, b) => a + b, 0);

    const extraEnrolled = isWeekendGroup
      ? groupKeys.reduce((sum, key) => sum + (extraByBucket[key] || 0), 0)
      : activeShiftBucket
      ? (extraByBucket[activeShiftBucket] || 0)
      : Object.values(extraByBucket).reduce((a, b) => a + b, 0);

    const becas = activeShiftBucket ? getShiftMetaForItem(item, activeShiftBucket) : totalBecas;
    const disponibles = Math.max(0, becas - regularEnrolled);

    // Revisar estado por cada uno de los 8 turnos habilitados
    const extraOpenShifts = [];
    const exhaustedShifts = [];
    for (const d of SHIFT_META_DEFS) {
      const shMeta = Number(item[d.key]) || 0;
      if (shMeta > 0 && (regularByBucket[d.bucket] || 0) >= shMeta) {
        const remExtra = Math.max(0, extraLimit - (extraByBucket[d.bucket] || 0));
        if (remExtra > 0) extraOpenShifts.push(`${d.short} (+${remExtra} adic.)`);
        else exhaustedShifts.push(d.short);
      }
    }

    let estado = 'DISPONIBLE';
    if (becas <= 0) {
      estado = 'SIN META';
    } else if (regularEnrolled >= becas) {
      if (activeShiftBucket) {
        const remExtra = Math.max(0, extraLimit - extraEnrolled);
        estado = remExtra > 0
          ? `ADICIONALES (${remExtra}/${extraLimit})`
          : 'CUPO AGOTADO';
      } else if (extraOpenShifts.length > 0) {
        estado = `ADICIONALES: ${extraOpenShifts.join(', ')}`;
      } else {
        estado = 'CUPO AGOTADO';
      }
    } else if ((!activeShiftBucket || isWeekendGroup) && exhaustedShifts.length > 0) {
      estado = `AGOTADO: ${exhaustedShifts.join(', ')}`;
    } else if ((!activeShiftBucket || isWeekendGroup) && extraOpenShifts.length > 0) {
      estado = `ADICIONALES: ${extraOpenShifts.join(', ')}`;
    } else if (disponibles <= Math.max(3, Math.ceil(becas * 0.15))) {
      estado = 'ÚLTIMOS CUPOS';
    }

    return {
      ...item,
      becas: totalBecas,
      effective_becas: becas,
      official_sector: resolveOfficialSector(item.indicador, item.sector),
      extra_limit: extraLimit,
      extra_enrolled: extraEnrolled,
      extra_available: Math.max(0, extraLimit - extraEnrolled),
      matriculas: regularEnrolled,
      disponibles,
      estado_cupo: estado,
    };
  }

  window.CLMCatalog = {
    STORAGE_KEY,
    LOCATIONS_KEY,
    CLASSROOM_LOCATIONS,
    DEFAULT_BECAS,
    SEED_ROWS,
    SHIFT_META_DEFS,
    AYC_SHIFT_METAS,
    normalizeText,
    normalizeIndicator,
    resolveOfficialSector,
    resolveShiftBucket,
    getShiftMetaForItem,
    buildSeedCatalog,
    sanitizeItem,
    readCatalog,
    writeCatalog,
    notifyCatalogChange,
    findCourseMatch,
    computeOfferingStats,
  };
})();
