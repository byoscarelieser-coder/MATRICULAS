// ============================================================================
// MATRÍCULAS CLM 2027 — MÓDULO CURSOS Y OFERTA (CRUD + IMPORTADOR EXCEL NATIVO)
// Soporta .xlsx (OOXML ZIP nativo), .xls (HTML/XML), .csv, .tsv y pegado Excel.
// Conectado en tiempo real a Matrículas, Reportes, Panel y Alertas de Metas.
// ============================================================================
(function () {
  if (window.__CLM_CURSOS_CORE_LOADED__) return;
  window.__CLM_CURSOS_CORE_LOADED__ = true;

  const LOCAL_ENROLLMENTS_KEY = 'clm2027_local_enrollments_v1';

  const SHIFT_PRESETS = {
    'TODOS LOS TURNOS': { dias: 'TODOS LOS DÍAS (LUNES A VIERNES, SÁBADO Y DOMINGO)', fecha: 'SEGÚN TURNO', horario: 'SEGÚN TURNO (MATUTINO, VESPERTINO Y FIN DE SEMANA)' },
    MATUTINO: { dias: 'LUNES A VIERNES', fecha: '2027-01-25', horario: '8:00 am - 12:00 pm' },
    VESPERTINO: { dias: 'LUNES A VIERNES', fecha: '2027-01-25', horario: '1:00 pm - 5:00 pm' },
    'SABADO (MATUTINO)': { dias: 'SÁBADO', fecha: '2027-01-30', horario: '8:00 am - 12:00 pm' },
    'SABADO (VESPERTINO)': { dias: 'SÁBADO', fecha: '2027-01-30', horario: '1:00 pm - 5:00 pm' },
    'SABADO (8:00 AM - 4:00 PM)': { dias: 'SÁBADO', fecha: '2027-01-30', horario: '8:00 am - 4:00 pm' },
    'SABADO (TODO EL DIA)': { dias: 'SÁBADO', fecha: '2027-01-30', horario: '8:00 am - 5:00 pm' },
    'DOMINGO (MATUTINO)': { dias: 'DOMINGO', fecha: '2027-01-31', horario: '8:00 am - 12:00 pm' },
    'DOMINGO (VESPERTINO)': { dias: 'DOMINGO', fecha: '2027-01-31', horario: '1:00 pm - 5:00 pm' },
    'DOMINGO (8:00 AM - 4:00 PM)': { dias: 'DOMINGO', fecha: '2027-01-31', horario: '8:00 am - 4:00 pm' },
    'DOMINGO (TODO EL DIA)': { dias: 'DOMINGO', fecha: '2027-01-31', horario: '8:00 am - 5:00 pm' },
  };

  function normHeader(h) {
    return String(h || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .toUpperCase();
  }

  function escapeHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateEs(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, d] = str.split('-');
      return `${d}/${m}/${y}`;
    }
    return str;
  }

  function normalizeDateToIso(val) {
    if (val === null || val === undefined || val === '') return '';
    const str = String(val).trim();
    if (!str) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    // dd/mm/yyyy
    const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
      return `${yyyy}-${mm}-${dd}`;
    }
    // Número serial de fecha de Excel (ej. 46412 -> 2027-01-25)
    if (/^\d{5}(\.\d+)?$/.test(str)) {
      const serial = Math.floor(Number(str));
      const utcMs = Date.UTC(1899, 11, 30) + serial * 86400000;
      const dt = new Date(utcMs);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toISOString().slice(0, 10);
      }
    }
    return str;
  }

  // ==========================================================================
  // PARSER NATIVO MULTI-FORMATO: .XLSX (OOXML ZIP), .XLS (HTML/XML), .CSV, .TSV
  // ==========================================================================
  function parseDelimitedText(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = clean.split(/\r?\n/).find(l => l.trim().length > 0) || '';
    let delim = '\t';
    if (!firstLine.includes('\t')) {
      const semis = (firstLine.match(/;/g) || []).length;
      const commas = (firstLine.match(/,/g) || []).length;
      delim = semis > commas ? ';' : ',';
    }

    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r') {
        // skip
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    row.push(field.trim());
    if (row.some(c => c !== '')) rows.push(row);
    return rows;
  }

  function parseHtmlTableOrSpreadsheetXml(text) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/html');
    const trs = [...doc.querySelectorAll('tr')];
    if (trs.length) {
      return trs
        .map(tr => [...tr.querySelectorAll('th, td')].map(cell => (cell.textContent || '').trim()))
        .filter(r => r.some(c => c !== ''));
    }

    // SpreadsheetML XML (<Row><Cell><Data>)
    const xmlDoc = parser.parseFromString(text, 'application/xml');
    const xmlRows = [...xmlDoc.getElementsByTagName('Row')];
    if (xmlRows.length) {
      return xmlRows
        .map(r => [...r.getElementsByTagName('Cell')].map(c => (c.textContent || '').trim()))
        .filter(r => r.some(c => c !== ''));
    }
    return [];
  }

  function colLettersToIndex(ref) {
    const letters = String(ref || '').replace(/[^A-Z]/gi, '').toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  async function inflateRawBytes(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Su navegador no soporta descompresión nativa de .xlsx. Guarde el archivo como .csv o pegue las filas desde Excel.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }

  async function extractZipEntries(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    // Buscar End of Central Directory (0x06054b50)
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error('El archivo .xlsx no tiene una estructura ZIP válida.');

    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const entries = new Map();
    const decoder = new TextDecoder('utf-8');

    let ptr = cdOffset;
    const end = cdOffset + cdSize;
    while (ptr < end) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOffset = view.getUint32(ptr + 42, true);
      const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

      if (fileName === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/i.test(fileName)) {
        const plain = method === 0 ? rawSlice : await inflateRawBytes(rawSlice);
        entries.set(fileName, decoder.decode(plain));
      }
      ptr += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  async function parseXlsxArrayBuffer(arrayBuffer) {
    const entries = await extractZipEntries(arrayBuffer);
    const parser = new DOMParser();

    const sharedStrings = [];
    if (entries.has('xl/sharedStrings.xml')) {
      const ssDoc = parser.parseFromString(entries.get('xl/sharedStrings.xml'), 'application/xml');
      const siNodes = [...ssDoc.getElementsByTagName('si')];
      for (const si of siNodes) {
        const tNodes = [...si.getElementsByTagName('t')];
        sharedStrings.push(tNodes.map(t => t.textContent || '').join(''));
      }
    }

    const sheetKey = entries.has('xl/worksheets/sheet1.xml')
      ? 'xl/worksheets/sheet1.xml'
      : [...entries.keys()].find(k => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));

    if (!sheetKey) throw new Error('No se encontró ninguna hoja de cálculo dentro del archivo .xlsx.');

    const sheetDoc = parser.parseFromString(entries.get(sheetKey), 'application/xml');
    const rowNodes = [...sheetDoc.getElementsByTagName('row')];
    const rows = [];

    for (const rNode of rowNodes) {
      const arr = [];
      const cells = [...rNode.getElementsByTagName('c')];
      for (const c of cells) {
        const ref = c.getAttribute('r');
        const colIdx = ref ? colLettersToIndex(ref) : arr.length;
        const type = c.getAttribute('t');
        let val = '';
        if (type === 's') {
          const vNode = c.getElementsByTagName('v')[0];
          val = sharedStrings[Number(vNode?.textContent || 0)] ?? '';
        } else if (type === 'inlineStr') {
          const isNode = c.getElementsByTagName('is')[0];
          val = isNode ? isNode.textContent || '' : '';
        } else {
          const vNode = c.getElementsByTagName('v')[0];
          val = vNode ? (vNode.textContent || '') : '';
        }
        arr[colIdx] = String(val).trim();
      }
      const normalized = Array.from(arr, v => v ?? '');
      if (normalized.some(v => v !== '')) rows.push(normalized);
    }
    return rows;
  }

  function validateAndMapImportedRows(matrix) {
    if (!Array.isArray(matrix) || matrix.length < 2) {
      return { ok: false, error: 'El archivo o texto pegado no contiene filas de datos debajo del encabezado.' };
    }

    // Buscar la fila de encabezados dentro de las primeras 6 filas (permite títulos arriba)
    let headerIdx = -1;
    let colMap = null;

    for (let i = 0; i < Math.min(matrix.length, 6); i++) {
      const headers = matrix[i].map(normHeader);
      const findCol = aliases => headers.findIndex(h => aliases.includes(h));

      const idxIndicador = findCol(['INDICADOR', 'AREA', 'CATEGORIA']);
      const idxSector = findCol(['SECTOR', 'SECTOR_ECONOMICO']);
      const idxCurso = findCol(['CURSO', 'ESPECIALIDAD', 'CURSO_OFERTA', 'ESPECIALIDAD_CURSO', 'NOMBRE_CURSO']);

      if (idxCurso >= 0 && (idxIndicador >= 0 || idxSector >= 0)) {
        headerIdx = i;
        colMap = {
          indicador: idxIndicador,
          sector: idxSector,
          curso: idxCurso,
          meta_matutino: findCol(['MATUTINO', 'META_MATUTINO']),
          meta_vespertino: findCol(['VESPERTINO', 'META_VESPERTINO']),
          meta_sab_matutino: findCol(['SABADO_MATUTINO', 'SAB_MATUTINO', 'SAB_MAT', 'META_SAB_MATUTINO']),
          meta_sab_vespertino: findCol(['SABADO_VESPERTINO', 'SAB_VESPERTINO', 'SAB_VESP', 'META_SAB_VESPERTINO']),
          meta_sab_todo: findCol(['SABADO_TODO_EL_DIA', 'SAB_TODO_EL_DIA', 'SAB_TODO', 'SABATINO', 'SABADO', 'META_SAB_TODO', 'META_SABATINO']),
          meta_dom_matutino: findCol(['DOMINGO_MATUTINO', 'DOM_MATUTINO', 'DOM_MAT', 'META_DOM_MATUTINO']),
          meta_dom_vespertino: findCol(['DOMINGO_VESPERTINO', 'DOM_VESPERTINO', 'DOM_VESP', 'META_DOM_VESPERTINO']),
          meta_dom_todo: findCol(['DOMINGO_TODO_EL_DIA', 'DOM_TODO_EL_DIA', 'DOM_TODO', 'DOMINICAL', 'DOMINGO', 'META_DOM_TODO', 'META_DOMINICAL']),
          meta_sab_dom: findCol(['SABADO_Y_DOMINGO', 'META_SAB_DOM', 'META_SABADO_Y_DOMINGO']),
          becas: findCol(['BECAS', 'TOTAL_BECAS', 'META', 'META_BASE', 'CUPOS', 'CAPACIDAD']),
          turno: findCol(['TURNO']),
          dias: findCol(['DIAS', 'DIAS_CLASES', 'DIAS_DE_CLASES']),
          fecha_inicio: findCol(['FECHA_DE_INICIO', 'FECHA_INICIO', 'INICIO']),
          horario: findCol(['HORARIO', 'HORA']),
          ubicacion: findCol(['UBICACION', 'UBICACION_DE_AULA', 'AULA', 'LABORATORIO', 'TALLER']),
        };
        break;
      }
    }

    if (headerIdx < 0 || !colMap) {
      return {
        ok: false,
        error: 'Estructura no válida. El Excel debe incluir los encabezados oficiales: INDICADOR, SECTOR, CURSO, BECAS, TURNO, DÍAS, FECHA DE INICIO, HORARIO.',
      };
    }

    const parsed = [];
    for (let r = headerIdx + 1; r < matrix.length; r++) {
      const line = matrix[r];
      const curso = String(line[colMap.curso] || '').trim();
      if (!curso) continue;

      const rawIndicador = colMap.indicador >= 0 ? line[colMap.indicador] : '';
      const rawSector = colMap.sector >= 0 ? line[colMap.sector] : '';
      const rawBecas = colMap.becas >= 0 ? line[colMap.becas] : '';
      const rawTurno = colMap.turno >= 0 ? line[colMap.turno] : '';
      const rawDias = colMap.dias >= 0 ? line[colMap.dias] : '';
      const rawFecha = colMap.fecha_inicio >= 0 ? line[colMap.fecha_inicio] : '';
      const rawHorario = colMap.horario >= 0 ? line[colMap.horario] : '';
      const rawUbicacion = colMap.ubicacion >= 0 ? line[colMap.ubicacion] : '';

      const hasShiftCols =
        colMap.meta_matutino >= 0 ||
        colMap.meta_vespertino >= 0 ||
        colMap.meta_sab_matutino >= 0 ||
        colMap.meta_sab_vespertino >= 0 ||
        colMap.meta_sab_todo >= 0 ||
        colMap.meta_dom_matutino >= 0 ||
        colMap.meta_dom_vespertino >= 0 ||
        colMap.meta_dom_todo >= 0 ||
        colMap.meta_sab_dom >= 0;

      const rawObj = {
        indicador: rawIndicador,
        sector: rawSector,
        curso,
        becas: rawBecas === '' ? window.CLMCatalog.DEFAULT_BECAS : Number(String(rawBecas).replace(/[^0-9.]/g, '')),
        turno: rawTurno,
        dias: rawDias,
        fecha_inicio: normalizeDateToIso(rawFecha),
        horario: rawHorario,
        ubicacion: rawUbicacion,
      };

      if (hasShiftCols) {
        rawObj.meta_matutino = colMap.meta_matutino >= 0 ? line[colMap.meta_matutino] : 0;
        rawObj.meta_vespertino = colMap.meta_vespertino >= 0 ? line[colMap.meta_vespertino] : 0;
        rawObj.meta_sab_matutino = colMap.meta_sab_matutino >= 0 ? line[colMap.meta_sab_matutino] : 0;
        rawObj.meta_sab_vespertino = colMap.meta_sab_vespertino >= 0 ? line[colMap.meta_sab_vespertino] : 0;
        rawObj.meta_sab_todo = colMap.meta_sab_todo >= 0 ? line[colMap.meta_sab_todo] : 0;
        rawObj.meta_dom_matutino = colMap.meta_dom_matutino >= 0 ? line[colMap.meta_dom_matutino] : 0;
        rawObj.meta_dom_vespertino = colMap.meta_dom_vespertino >= 0 ? line[colMap.meta_dom_vespertino] : 0;
        rawObj.meta_dom_todo = colMap.meta_dom_todo >= 0 ? line[colMap.meta_dom_todo] : 0;
        rawObj.meta_sab_dom = colMap.meta_sab_dom >= 0 ? line[colMap.meta_sab_dom] : 0;
      }

      const item = window.CLMCatalog.sanitizeItem(rawObj, r);

      parsed.push(item);
    }

    if (!parsed.length) {
      return { ok: false, error: 'Se encontró el encabezado, pero no hay filas con nombre de CURSO válido.' };
    }

    return { ok: true, items: parsed };
  }

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  function initCursosPage() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);
    if (!byId('cursosTableBody')) return;

    const statusBadge = byId('cursosConnectionStatus');
    const avatarEl = byId('cursosUserAvatar');
    const nameEl = byId('cursosUserName');
    const roleEl = byId('cursosUserRole');

    const searchInput = byId('cursosSearch');
    const indicadorFilter = byId('cursosIndicadorFilter');
    const sectorFilter = byId('cursosSectorFilter');
    const turnoFilter = byId('cursosTurnoFilter');
    const estadoFilter = byId('cursosEstadoFilter');
    const tbody = byId('cursosTableBody');
    const countPill = byId('cursosCountPill');
    const summaryInline = byId('cursosSummaryInline');
    const auditFooter = byId('cursosAuditFooter');

    // Modales
    const editorModal = byId('courseEditorModal');
    const editorForm = byId('courseEditorForm');
    const editorFeedback = byId('courseEditorFeedback');

    const importModal = byId('importExcelModal');
    const importFileInput = byId('importFileInput');
    const importPasteArea = byId('importPasteArea');
    const importPreviewBox = byId('importPreviewBox');
    const confirmImportBtn = byId('confirmImportExcel');
    const extraQuotaModal = byId('extraQuotaModal');

    // Poblar catálogo oficial de ubicaciones por edificio y planta
    const locationListEl = byId('classroomLocationList');
    if (locationListEl && window.CLMCatalog?.CLASSROOM_LOCATIONS) {
      locationListEl.replaceChildren();
      for (const loc of window.CLMCatalog.CLASSROOM_LOCATIONS) {
        const opt = document.createElement('option');
        opt.value = loc;
        locationListEl.append(opt);
      }
    }

    const state = {
      mode: 'local',
      supabase: null,
      profile: null,
      perms: null,
      catalog: [],
      enrollments: [],
      computedRows: [],
      pendingImportItems: [],
    };

    function readLocalEnrollments() {
      try {
        const parsed = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    function renderEnrollmentDashboard() {
      const sectors = {
        arte: 'ARTE Y CULTURA',
        industria: 'INDUSTRIA Y CONSTRUCCIÓN',
        comercio: 'COMERCIO Y SERVICIO',
      };
      const active = state.enrollments.filter(row => (row.status || 'ACTIVA') === 'ACTIVA');
      const isMale = value => ['MASCULINO', 'VARON', 'HOMBRE', 'M'].includes(window.CLMCatalog.normalizeText(value));
      const isFemale = value => ['FEMENINO', 'MUJER', 'F'].includes(window.CLMCatalog.normalizeText(value));
      const put = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = String(value); };
      put('enrollTotal', active.length);
      put('enrollMenTotal', `${active.filter(row => isMale(row.sex)).length.toLocaleString('es-NI')} varones`);
      put('enrollWomenTotal', `${active.filter(row => isFemale(row.sex)).length.toLocaleString('es-NI')} mujeres`);

      for (const [key, officialSector] of Object.entries(sectors)) {
        const rows = active.filter(row => window.CLMCatalog.resolveOfficialSector(row.indicador, row.sector_name) === officialSector);
        put(`enroll${key[0].toUpperCase()}${key.slice(1)}`, rows.length);
        put(`enrollMen${key[0].toUpperCase()}${key.slice(1)}`, `${rows.filter(row => isMale(row.sex)).length.toLocaleString('es-NI')} varones`);
        put(`enrollWomen${key[0].toUpperCase()}${key.slice(1)}`, `${rows.filter(row => isFemale(row.sex)).length.toLocaleString('es-NI')} mujeres`);
        const extraAvailable = state.catalog
          .filter(item => item.active !== false && window.CLMCatalog.resolveOfficialSector(item.indicador, item.sector) === officialSector)
          .reduce((sum, item) => sum + window.CLMCatalog.computeOfferingStats(item, state.enrollments).extra_available, 0);
        put(`extraAvail${key[0].toUpperCase()}${key.slice(1)}`, extraAvailable);
        const turnos = [
          ['MATUTINO', 'Matutino'], ['VESPERTINO', 'Vespertino'],
          ['SABADO (MATUTINO)', 'Sáb. mat.'], ['SABADO (VESPERTINO)', 'Sáb. vesp.'], ['SABADO (TODO EL DIA)', 'Sáb. todo'],
          ['DOMINGO (MATUTINO)', 'Dom. mat.'], ['DOMINGO (VESPERTINO)', 'Dom. vesp.'], ['DOMINGO (TODO EL DIA)', 'Dom. todo'],
        ];
        const card = document.querySelector(`[data-sector-card="${officialSector}"] .sector-shift-counts`);
        if (card) card.replaceChildren();
        for (const [bucket, label] of turnos) {
          const count = rows.filter(row => window.CLMCatalog.resolveShiftBucket(row.shift_name) === bucket).length;
          if (card) {
            const item = document.createElement('span');
            const title = document.createElement('span'); title.textContent = label;
            const value = document.createElement('b'); value.textContent = String(count);
            item.append(title, value); card.append(item);
          }
        }
      }
    }

    const MODAL_SHIFT_IDS = [
      ['fMetaMatutino', 'meta_matutino'],
      ['fMetaVespertino', 'meta_vespertino'],
      ['fMetaSabMatutino', 'meta_sab_matutino'],
      ['fMetaSabVespertino', 'meta_sab_vespertino'],
      ['fMetaSabTodo', 'meta_sab_todo'],
      ['fMetaDomMatutino', 'meta_dom_matutino'],
      ['fMetaDomVespertino', 'meta_dom_vespertino'],
      ['fMetaDomTodo', 'meta_dom_todo'],
    ];

    function recalcModalTotalBecas() {
      const total = MODAL_SHIFT_IDS.reduce(
        (sum, [id]) => sum + Math.max(0, Math.round(Number(byId(id)?.value) || 0)),
        0
      );
      byId('fBecas').value = String(total);
    }

    MODAL_SHIFT_IDS.forEach(([id]) => {
      byId(id)?.addEventListener('input', recalcModalTotalBecas);
    });

    function openEditorModal(item = null) {
      editorFeedback.hidden = true;
      editorForm.reset();
      if (item) {
        byId('courseEditorTitle').textContent = 'Modificar curso / oferta';
        byId('editCourseId').value = item.id;
        byId('fIndicador').value = item.indicador;
        byId('fSector').value = item.sector;
        byId('fCurso').value = item.curso;
        for (const [id, key] of MODAL_SHIFT_IDS) {
          byId(id).value = String(item[key] ?? 0);
        }
        recalcModalTotalBecas();
        byId('fTurno').value = item.turno || '';
        byId('fDias').value = item.dias || '';
        byId('fFechaInicio').value = normalizeDateToIso(item.fecha_inicio);
        byId('fHorario').value = item.horario || '';
        if (byId('fUbicacion')) byId('fUbicacion').value = item.ubicacion || '';
      } else {
        byId('courseEditorTitle').textContent = 'Agregar curso / oferta manual';
        byId('editCourseId').value = '';
        byId('fIndicador').value = 'CLM';
        byId('fSector').value = 'COMERCIO Y SERVICIO';
        for (const [id, key] of MODAL_SHIFT_IDS) {
          byId(id).value = (key === 'meta_matutino' || key === 'meta_vespertino') ? '20' : '0';
        }
        recalcModalTotalBecas();
        if (byId('fUbicacion')) byId('fUbicacion').value = '';
      }
      editorModal.hidden = false;
      editorModal.setAttribute('aria-hidden', 'false');
      byId('fCurso').focus();
    }

    function closeEditorModal() {
      editorModal.hidden = true;
      editorModal.setAttribute('aria-hidden', 'true');
    }

    // Auto-sugerir SECTOR al cambiar INDICADOR
    byId('fIndicador')?.addEventListener('change', () => {
      const ind = byId('fIndicador').value;
      if (ind === 'AYC') byId('fSector').value = 'ARTE Y CULTURA';
      else if (['TIC', 'CLM', 'EC', 'ING'].includes(ind) && byId('fSector').value === 'ARTE Y CULTURA') {
        byId('fSector').value = 'COMERCIO Y SERVICIO';
      }
    });

    // Auto-rellenar DÍAS, FECHA DE INICIO y HORARIO al seleccionar TURNO
    byId('fTurno')?.addEventListener('change', () => {
      const preset = SHIFT_PRESETS[byId('fTurno').value];
      if (!preset) return;
      byId('fDias').value = preset.dias;
      byId('fFechaInicio').value = preset.fecha;
      byId('fHorario').value = preset.horario;
    });

    function openImportModal() {
      state.pendingImportItems = [];
      importFileInput.value = '';
      importPasteArea.value = '';
      importPreviewBox.hidden = true;
      confirmImportBtn.disabled = true;
      importModal.hidden = false;
      importModal.setAttribute('aria-hidden', 'false');
    }

    function closeImportModal() {
      importModal.hidden = true;
      importModal.setAttribute('aria-hidden', 'true');
    }

    function showImportPreview(result) {
      importPreviewBox.hidden = false;
      if (!result.ok) {
        state.pendingImportItems = [];
        confirmImportBtn.disabled = true;
        importPreviewBox.className = 'perms-feedback is-err';
        importPreviewBox.textContent = `❌ ${result.error}`;
        return;
      }
      state.pendingImportItems = result.items;
      confirmImportBtn.disabled = false;
      const art = result.items.filter(i => window.CLMCatalog.resolveOfficialSector(i.indicador, i.sector) === 'ARTE Y CULTURA').length;
      const com = result.items.filter(i => window.CLMCatalog.resolveOfficialSector(i.indicador, i.sector) === 'COMERCIO Y SERVICIO').length;
      const ind = result.items.filter(i => window.CLMCatalog.resolveOfficialSector(i.indicador, i.sector) === 'INDUSTRIA Y CONSTRUCCIÓN').length;
      importPreviewBox.className = 'perms-feedback is-ok';
      importPreviewBox.textContent =
        `✅ Estructura válida: ${result.items.length} curso(s) detectados ` +
        `(Arte y Cultura: ${art} · Comercio: ${com} · Industria: ${ind}). Listo para importar.`;
    }

    importFileInput?.addEventListener('change', async () => {
      const file = importFileInput.files?.[0];
      if (!file) return;
      try {
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        let matrix = [];
        if (ext === 'xlsx') {
          const ab = await file.arrayBuffer();
          matrix = await parseXlsxArrayBuffer(ab);
        } else {
          const txt = await file.text();
          if (txt.includes('<table') || txt.includes('<Table') || txt.includes('<Row')) {
            matrix = parseHtmlTableOrSpreadsheetXml(txt);
          } else {
            matrix = parseDelimitedText(txt);
          }
        }
        showImportPreview(validateAndMapImportedRows(matrix));
      } catch (err) {
        showImportPreview({
          ok: false,
          error: err?.message || 'No se pudo leer el archivo. Guárdelo como .xlsx o .csv, o copie y pegue las filas abajo.',
        });
      }
    });

    importPasteArea?.addEventListener('input', () => {
      const raw = importPasteArea.value.trim();
      if (!raw) {
        importPreviewBox.hidden = true;
        confirmImportBtn.disabled = true;
        state.pendingImportItems = [];
        return;
      }
      const matrix = parseDelimitedText(raw);
      showImportPreview(validateAndMapImportedRows(matrix));
    });

    async function syncCatalogToSupabase(list) {
      if (state.mode !== 'supabase' || !state.supabase) return { ok: true };
      try {
        const payload = list.map(item => ({
          external_id: item.id,
          indicador: item.indicador,
          sector: item.sector,
          curso: item.curso,
          meta_matutino: item.meta_matutino ?? 0,
          meta_vespertino: item.meta_vespertino ?? 0,
          meta_sabatino: item.meta_sabatino ?? 0,
          meta_dominical: item.meta_dominical ?? 0,
          meta_sab_matutino: item.meta_sab_matutino ?? 0, meta_sab_vespertino: item.meta_sab_vespertino ?? 0, meta_sab_todo: item.meta_sab_todo ?? item.meta_sabatino ?? 0,
          meta_dom_matutino: item.meta_dom_matutino ?? 0, meta_dom_vespertino: item.meta_dom_vespertino ?? 0, meta_dom_todo: item.meta_dom_todo ?? item.meta_dominical ?? 0,
          extra_quota_limit: item.extra_quota_limit ?? null,
          becas: item.becas,
          turno: item.turno || '',
          dias: item.dias || '',
          fecha_inicio: item.fecha_inicio || '',
          horario: item.horario || '',
          active: item.active !== false,
          updated_by: state.profile?.id || null,
          updated_at: new Date().toISOString(),
        }));
        if (payload.length) {
          const { error } = await state.supabase
            .from('clm_catalog_offerings')
            .upsert(payload.map((p, idx) => ({ ...p, ubicacion: list[idx]?.ubicacion || '' })), { onConflict: 'external_id' });
          if (error) {
            const { error: retryError } = await state.supabase
              .from('clm_catalog_offerings')
              .upsert(payload, { onConflict: 'external_id' });
            if (retryError) return { ok: false, error: retryError };
          }
        }
        return { ok: true };
      } catch {
        return { ok: false, error: new Error('No se pudo sincronizar la oferta con Supabase.') };
        // Si la migración aún no se aplica, se mantiene sincronizado en almacenamiento local
      }
    }

    confirmImportBtn?.addEventListener('click', async () => {
      if (!state.pendingImportItems.length) return;
      const mode = document.querySelector('input[name="importMode"]:checked')?.value || 'merge';
      let nextList = [];

      if (mode === 'replace') {
        nextList = state.pendingImportItems.map((it, idx) => ({
          ...it,
          id: `cat-${Date.now()}-${idx + 1}`,
          updated_at: new Date().toISOString(),
        }));
      } else {
        const current = [...state.catalog];
        const keyOf = it => `${window.CLMCatalog.normalizeText(it.curso)}||${window.CLMCatalog.normalizeText(it.turno)}`;
        const indexMap = new Map(current.map((it, idx) => [keyOf(it), idx]));

        for (const incoming of state.pendingImportItems) {
          const k = keyOf(incoming);
          if (indexMap.has(k)) {
            const idx = indexMap.get(k);
            current[idx] = {
              ...current[idx],
              ...incoming,
              id: current[idx].id,
              updated_at: new Date().toISOString(),
            };
          } else {
            current.push({
              ...incoming,
              id: `cat-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              updated_at: new Date().toISOString(),
            });
            indexMap.set(k, current.length - 1);
          }
        }
        nextList = current;
      }

      const syncResult = await syncCatalogToSupabase(nextList);
      if (!syncResult.ok) {
        const detail = syncResult.error?.message || syncResult.error?.details || '';
        importPreviewBox.className = 'perms-feedback is-err';
        importPreviewBox.textContent = `No se importaron los cambios. Supabase rechazó la sincronización${detail ? `: ${detail}` : '; revise su permiso y la conexión.'}`;
        importPreviewBox.hidden = false;
        return;
      }
      state.catalog = window.CLMCatalog.writeCatalog(nextList);

      window.CLMAuth?.logAuditEvent({
        actor: state.profile,
        action: 'IMPORTAR EXCEL OFERTAS',
        detail: `Importó ${state.pendingImportItems.length} curso(s) en modo ${mode === 'replace' ? 'REEMPLAZAR' : 'COMBINAR'}`,
      });

      closeImportModal();
      renderTable();
    });

    editorForm?.addEventListener('submit', async e => {
      e.preventDefault();
      const editId = byId('editCourseId').value.trim();
      const itemData = window.CLMCatalog.sanitizeItem({
        id: editId || `cat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        indicador: byId('fIndicador').value,
        sector: byId('fSector').value,
        curso: byId('fCurso').value,
        meta_matutino: byId('fMetaMatutino').value,
        meta_vespertino: byId('fMetaVespertino').value,
        meta_sab_matutino: byId('fMetaSabMatutino').value,
        meta_sab_vespertino: byId('fMetaSabVespertino').value,
        meta_sab_todo: byId('fMetaSabTodo').value,
        meta_dom_matutino: byId('fMetaDomMatutino').value,
        meta_dom_vespertino: byId('fMetaDomVespertino').value,
        meta_dom_todo: byId('fMetaDomTodo').value,
        turno: byId('fTurno').value,
        dias: byId('fDias').value,
        fecha_inicio: byId('fFechaInicio').value,
        horario: byId('fHorario').value,
        ubicacion: byId('fUbicacion')?.value || '',
        active: true,
        updated_at: new Date().toISOString(),
      });

      if (!itemData.curso) {
        editorFeedback.className = 'perms-feedback is-err';
        editorFeedback.textContent = 'Ingrese el nombre oficial del curso.';
        editorFeedback.hidden = false;
        return;
      }

      const list = [...state.catalog];
      if (editId) {
        const idx = list.findIndex(x => x.id === editId);
        if (idx >= 0) list[idx] = itemData;
        else list.unshift(itemData);
      } else {
        list.unshift(itemData);
      }

      const syncResult = await syncCatalogToSupabase([itemData]);
      if (!syncResult.ok) {
        const detail = syncResult.error?.message || syncResult.error?.details || '';
        editorFeedback.className = 'perms-feedback is-err';
        editorFeedback.textContent = `No se guardó el curso. Supabase rechazó el cambio${detail ? `: ${detail}` : '; revise la conexión y sus permisos.'}`;
        editorFeedback.hidden = false;
        return;
      }
      state.catalog = window.CLMCatalog.writeCatalog(list);

      window.CLMAuth?.logAuditEvent({
        actor: state.profile,
        action: editId ? 'EDITAR CURSO / OFERTA' : 'AGREGAR CURSO / OFERTA',
        detail: `${itemData.curso} · ${itemData.indicador} · Becas: ${itemData.becas}${itemData.turno ? ` · Turno: ${itemData.turno}` : ''}`,
      });

      closeEditorModal();
      renderTable();
    });

    async function deleteCourseItem(item) {
      if (!state.perms?.deleteData) {
        window.alert('Solo el Superadministrador puede eliminar registros permanentemente. Puede editar o ajustar las becas a 0.');
        return;
      }
      const ok = window.confirm(
        `¿Confirma ELIMINAR "${item.curso}"${item.turno ? ` (${item.turno})` : ''} del catálogo de ofertas?`
      );
      if (!ok) return;

      if (state.mode === 'supabase' && state.supabase) {
        const { data, error } = await state.supabase.from('clm_catalog_offerings')
          .delete().eq('external_id', item.id).select('external_id');
        if (error || !data?.length) {
          window.alert('No se eliminó el curso. Supabase rechazó la operación o el registro ya no existe.');
          return;
        }
      }

      const remaining = state.catalog.filter(x => x.id !== item.id);
      state.catalog = window.CLMCatalog.writeCatalog(remaining);

      window.CLMAuth?.logAuditEvent({
        actor: state.profile,
        action: 'ELIMINAR CURSO / OFERTA',
        detail: `${item.curso} (${item.indicador}${item.turno ? ` · ${item.turno}` : ''})`,
      });
      renderTable();
    }

    function syncFilterOptions(select, values) {
      const selected = select.value;
      const existing = new Set([...select.options].map(option => window.CLMCatalog.normalizeText(option.value)));
      for (const value of [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))].sort()) {
        const key = window.CLMCatalog.normalizeText(value);
        if (!key || existing.has(key)) continue;
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.append(option);
        existing.add(key);
      }
      if ([...select.options].some(option => window.CLMCatalog.normalizeText(option.value) === window.CLMCatalog.normalizeText(selected))) {
        select.value = selected;
      }
    }

    function renderTable() {
      renderEnrollmentDashboard();
      const term = (searchInput.value || '').trim().toLowerCase();
      const selectedShiftFilter = turnoFilter.value || '';
      const allStats = state.catalog
        .filter(item => item.active !== false)
        .map(item => {
          const row = window.CLMCatalog.computeOfferingStats(item, state.enrollments, selectedShiftFilter);
          const meta = Number(row.effective_becas ?? row.becas) || 0;
          const enrolled = Number(row.matriculas) || 0;
          return {
            ...row,
            avance_pct: meta > 0 ? Math.min(100, (enrolled / meta) * 100) : 0,
            estado_cupo: meta > 0 && enrolled >= meta
              ? 'META CUMPLIDA'
              : enrolled > 0 ? 'EN PROCESO' : 'SIN AVANCE',
          };
        });

      syncFilterOptions(indicadorFilter, allStats.map(row => row.indicador));
      syncFilterOptions(sectorFilter, allStats.map(row => row.sector));
      syncFilterOptions(turnoFilter, allStats.map(row => row.turno));
      syncFilterOptions(estadoFilter, allStats.map(row => row.estado_cupo));
      const indVal = window.CLMCatalog.normalizeText(indicadorFilter.value);
      const secVal = window.CLMCatalog.normalizeText(sectorFilter.value);
      const turVal = window.CLMCatalog.normalizeText(turnoFilter.value);
      const estVal = window.CLMCatalog.normalizeText(estadoFilter.value);

      const filtered = allStats.filter(r => {
        if (indVal && window.CLMCatalog.normalizeText(r.indicador) !== indVal) return false;
        if (secVal && window.CLMCatalog.normalizeText(r.sector) !== secVal && window.CLMCatalog.normalizeText(r.official_sector) !== secVal) return false;
        if (turVal) {
          const shiftMeta = window.CLMCatalog.getShiftMetaForItem(r, turVal);
          const sameTurno = window.CLMCatalog.normalizeText(r.turno) === turVal;
          if (!sameTurno && shiftMeta <= 0) return false;
        }
        if (estVal && !window.CLMCatalog.normalizeText(r.estado_cupo).includes(estVal)) return false;
        if (term) {
          const hay = `${r.indicador} ${r.sector} ${r.curso} ${r.turno} ${r.dias} ${r.horario} ${r.estado_cupo}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      });

      state.computedRows = filtered;

      const sumMatutino = filtered.reduce((s, r) => s + (Number(r.meta_matutino) || 0), 0);
      const sumVespertino = filtered.reduce((s, r) => s + (Number(r.meta_vespertino) || 0), 0);
      const sumSab = filtered.reduce((s, r) => s + (Number(r.meta_sabatino) || 0), 0);
      const sumDom = filtered.reduce((s, r) => s + (Number(r.meta_dominical) || 0), 0);
      const sumBecas = filtered.reduce((s, r) => s + (Number(r.effective_becas ?? r.becas) || 0), 0);
      const sumMat = filtered.reduce((s, r) => s + (Number(r.matriculas) || 0), 0);
      const sumExtra = filtered.reduce((s, r) => s + (Number(r.extra_enrolled) || 0), 0);
      const sumExtraAvailable = filtered.reduce((s, r) => s + (Number(r.extra_available) || 0), 0);
      const sumDisp = filtered.reduce((s, r) => s + (Number(r.disponibles) || 0), 0);

      countPill.textContent = `${filtered.length} de ${allStats.length} cursos / ofertas`;
      summaryInline.textContent =
        `Mat: ${sumMatutino.toLocaleString('es-ES')} + Vesp: ${sumVespertino.toLocaleString('es-ES')} + Sáb: ${sumSab.toLocaleString('es-ES')} + Dom: ${sumDom.toLocaleString('es-ES')} = Total Becas: ${sumBecas.toLocaleString('es-ES')} · Matrículas: ${sumMat.toLocaleString('es-ES')} · Disponibles: ${sumDisp.toLocaleString('es-ES')} · Cupos adicionales: ${sumExtra.toLocaleString('es-ES')} registrados · ${sumExtraAvailable.toLocaleString('es-ES')} disponibles`;

      tbody.replaceChildren();
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="24" class="empty-cell">No hay cursos u ofertas que coincidan con el filtro seleccionado.</td></tr>';
        return;
      }

      const canManage = Boolean(state.perms?.manageCatalog);
      const canDelete = Boolean(state.perms?.deleteData);

      for (const row of filtered) {
        const tr = document.createElement('tr');
        if (row.estado_cupo === 'META CUMPLIDA') tr.className = 'row-meta-full';

        // Acciones
        const tdAct = document.createElement('td');
        tdAct.className = 'no-print';
        const actWrap = document.createElement('div');
        actWrap.className = 'db-row-actions';

        if (canManage) {
          const btnEdit = document.createElement('button');
          btnEdit.type = 'button';
          btnEdit.className = 'db-mini-btn db-mini-view';
          btnEdit.textContent = 'Editar';
          btnEdit.title = 'Modificar curso, becas, turno, días u horario';
          btnEdit.addEventListener('click', () => openEditorModal(row));
          actWrap.append(btnEdit);
        }

        if (canDelete) {
          const btnDel = document.createElement('button');
          btnDel.type = 'button';
          btnDel.className = 'db-mini-btn db-mini-del';
          btnDel.textContent = 'Eliminar';
          btnDel.title = 'Eliminar del catálogo (Superadministrador)';
          btnDel.addEventListener('click', () => deleteCourseItem(row));
          actWrap.append(btnDel);
        }

        if (!actWrap.children.length) tdAct.textContent = '—';
        else tdAct.append(actWrap);
        tr.append(tdAct);

        // 11 columnas oficiales exactas
        const addTd = (text, cls = '') => {
          const td = document.createElement('td');
          if (cls) td.className = cls;
          td.textContent = text;
          tr.append(td);
          return td;
        };

        addTd(row.indicador, 'audit-nowrap-cell');
        addTd(row.sector, 'audit-nowrap-cell');
        addTd(row.curso, 'cursos-name-cell');

        // 8 columnas editables en línea de Metas por Turno (L-V Mat/Vesp + Sáb Mat/Vesp/Todo + Dom Mat/Vesp/Todo)
        const shiftFields = window.CLMCatalog.SHIFT_META_DEFS;
        for (const def of shiftFields) {
          const tdShift = document.createElement('td');
          tdShift.className = 'num-col shift-meta-cell';
          const currentVal = Number(row[def.key]) || 0;
          if (canManage) {
            const inp = document.createElement('input');
            inp.type = 'number';
            inp.inputMode = 'numeric';
            inp.min = '0';
            inp.max = '9999';
            inp.className = 'shift-meta-inline';
            inp.value = String(currentVal);
            inp.title = `Meta ${def.label} para ${row.curso} (clic para borrar o escribir cantidad manual; Enter guarda)`;
            inp.setAttribute('aria-label', `Meta ${def.label} de ${row.curso}`);
            inp.addEventListener('focus', () => inp.select());
            inp.addEventListener('keydown', e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                inp.blur();
              }
            });
            inp.addEventListener('change', async () => {
              const raw = String(inp.value ?? '').trim();
              const nextNum = raw === '' ? 0 : Math.max(0, Math.min(9999, Math.round(Number(raw) || 0)));
              inp.value = String(nextNum);
              if (nextNum === currentVal) return;
              const updatedList = state.catalog.map(it => {
                if (it.id !== row.id) return it;
                return window.CLMCatalog.sanitizeItem({
                  ...it,
                  [def.key]: nextNum,
                  updated_at: new Date().toISOString(),
                });
              });
              const changed = updatedList.find(it => it.id === row.id);
              const syncResult = changed ? await syncCatalogToSupabase([changed]) : { ok: false };
              if (!syncResult.ok) {
                window.alert('No se guardó la meta porque Supabase rechazó el cambio.');
                inp.value = String(currentVal);
                return;
              }
              state.catalog = window.CLMCatalog.writeCatalog(updatedList);
              renderTable();
            });
            tdShift.append(inp);
          } else {
            tdShift.textContent = String(currentVal);
          }
          tr.append(tdShift);
        }

        // TOTAL BECAS (suma automática de los 4 turnos)
        addTd(String(row.becas), 'num-col total-becas-cell');

        addTd(row.turno || 'TODOS LOS TURNOS', 'audit-nowrap-cell');
        addTd(row.dias || '—', 'audit-nowrap-cell');
        addTd(formatDateEs(row.fecha_inicio) || '—', 'audit-nowrap-cell');
        addTd(row.horario || '—', 'audit-nowrap-cell');

        // UBICACIÓN DE AULA (editable en línea con sugerencias de edificios/plantas y escritura libre)
        const tdLoc = document.createElement('td');
        tdLoc.className = 'audit-nowrap-cell';
        if (canManage) {
          const locInput = document.createElement('input');
          locInput.type = 'text';
          locInput.setAttribute('list', 'classroomLocationList');
          locInput.className = 'shift-meta-inline';
          locInput.style.width = '220px';
          locInput.style.textAlign = 'left';
          locInput.placeholder = 'Seleccionar o escribir aula…';
          locInput.value = row.ubicacion || '';
          locInput.title = 'Seleccione un edificio/aula o escriba manualmente la ubicación (Enter guarda)';
          locInput.setAttribute('aria-label', `Ubicación de aula para ${row.curso}`);
          locInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); locInput.blur(); }
          });
          locInput.addEventListener('change', async () => {
            const nextLoc = String(locInput.value || '').trim().toUpperCase();
            locInput.value = nextLoc;
            if (nextLoc === (row.ubicacion || '')) return;
            const updatedList = state.catalog.map(it => it.id === row.id
              ? window.CLMCatalog.sanitizeItem({ ...it, ubicacion: nextLoc, updated_at: new Date().toISOString() })
              : it);
            const changed = updatedList.find(it => it.id === row.id);
            const syncResult = changed ? await syncCatalogToSupabase([changed]) : { ok: false };
            if (!syncResult.ok) {
              const detail = syncResult.error?.message || syncResult.error?.details || '';
              window.alert(`No se guardó la ubicación en Supabase${detail ? `: ${detail}` : '.'}`);
              locInput.value = row.ubicacion || '';
              return;
            }
            state.catalog = window.CLMCatalog.writeCatalog(updatedList);
            renderTable();
          });
          tdLoc.append(locInput);
        } else {
          tdLoc.textContent = row.ubicacion || '—';
        }
        tr.append(tdLoc);

        addTd(String(row.matriculas), 'num-col');
        const extraCell = addTd('', 'num-col extra-quota-cell');
        const extraCount = document.createElement('strong');
        extraCount.className = 'extra-quota-count';
        extraCount.textContent = `${row.extra_enrolled || 0} / ${row.extra_limit}`;
        extraCell.append(extraCount);
        if (canManage) {
          const limitInput = document.createElement('input');
          limitInput.type = 'number'; limitInput.inputMode = 'numeric'; limitInput.min = '0'; limitInput.max = '9999';
          limitInput.className = 'extra-quota-limit-input'; limitInput.value = String(row.extra_limit);
          limitInput.title = `Límite adicional para ${row.curso} (clic para borrar o escribir manual). Inicial: ${row.official_sector === 'ARTE Y CULTURA' ? 3 : 5}`;
          limitInput.setAttribute('aria-label', `Ajustar límite de cupos adicionales para ${row.curso}`);
          limitInput.addEventListener('focus', () => limitInput.select());
          limitInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); limitInput.blur(); }
          });
          limitInput.addEventListener('change', async () => {
            const nextLimit = Math.max(0, Math.min(9999, Math.round(Number(limitInput.value) || 0)));
            const updatedList = state.catalog.map(item => item.id === row.id
              ? window.CLMCatalog.sanitizeItem({ ...item, extra_quota_limit: nextLimit, updated_at: new Date().toISOString() })
              : item);
            const changed = updatedList.find(item => item.id === row.id);
            const syncResult = changed ? await syncCatalogToSupabase([changed]) : { ok: false };
            if (!syncResult.ok) {
              window.alert('No se guardó el límite adicional. Verifique que la migración de cupos adicionales esté aplicada en Supabase.');
              limitInput.value = String(row.extra_limit);
              return;
            }
            state.catalog = window.CLMCatalog.writeCatalog(updatedList);
            renderTable();
          });
          extraCell.append(limitInput);
        }
        if (Number(row.extra_enrolled) > 0) {
          const detailBtn = document.createElement('button');
          detailBtn.type = 'button'; detailBtn.className = 'extra-quota-view no-print'; detailBtn.textContent = 'Ver';
          detailBtn.title = 'Ver matrículas registradas como cupo adicional';
          detailBtn.addEventListener('click', () => openExtraQuotaRecords(row));
          extraCell.append(detailBtn);
        }
        addTd(String(row.extra_available), 'num-col extra-available-cell');
        addTd(String(row.disponibles), 'num-col');
        const tdProgress = addTd('', 'num-col');
        const progress = document.createElement('span');
        const isComplete = row.estado_cupo === 'META CUMPLIDA';
        const hasProgress = Number(row.matriculas) > 0;
        progress.className = `cursos-progress-pill ${isComplete ? 'is-complete' : hasProgress ? 'is-progress' : 'is-empty'}`;
        progress.textContent = `${row.avance_pct.toFixed(1).replace('.', ',')}%`;
        tdProgress.append(progress);

        const tdEst = document.createElement('td');
        tdEst.className = 'audit-nowrap-cell';
        const pill = document.createElement('span');
        const cls = isComplete ? 'is-complete' : hasProgress ? 'is-progress' : 'is-empty';
        pill.className = `cupo-pill ${cls}`;
        pill.textContent = row.estado_cupo;
        tdEst.append(pill);
        tr.append(tdEst);

        tbody.append(tr);
      }

      window.CLMAuth?.renderGlobalQuotaAlert({ enrollments: state.enrollments });
      auditFooter.textContent = `Mostrando ${filtered.length} ofertas · Mat: ${sumMatutino} · Vesp: ${sumVespertino} · Sáb (total): ${sumSab} · Dom (total): ${sumDom} · Total Becas: ${sumBecas} · Matrículas reales: ${sumMat} · Disponibles: ${sumDisp}`;
    }

    function openExtraQuotaRecords(course) {
      const rows = state.enrollments.filter(item =>
        (item.status || 'ACTIVA') === 'ACTIVA' && item.is_extra_quota &&
        window.CLMCatalog.normalizeText(item.specialty_course) === window.CLMCatalog.normalizeText(course.curso)
      );
      const body = byId('extraQuotaTableBody'); body.replaceChildren();
      byId('extraQuotaTitle').textContent = `Cupos adicionales · ${course.curso} (${rows.length})`;
      if (!rows.length) {
        body.innerHTML = '<tr><td colspan="5" class="empty-cell">No hay matrículas adicionales activas para este curso.</td></tr>';
      } else {
        for (const item of rows) {
          const tr = document.createElement('tr');
          const name = [item.first_name, item.second_name, item.last_name, item.second_last_name].filter(Boolean).join(' ') || '—';
          const values = [item.enrollment_number ?? item.enrollment_id ?? '—', name, item.shift_name || '—', formatDateEs(item.enrollment_date || item.registered_at), item.attending_staff_name || item.registered_by_email || '—'];
          for (const value of values) { const td = document.createElement('td'); td.textContent = String(value || '—'); tr.append(td); }
          body.append(tr);
        }
      }
      extraQuotaModal.hidden = false; extraQuotaModal.setAttribute('aria-hidden', 'false');
    }

    function closeExtraQuotaModal() { extraQuotaModal.hidden = true; extraQuotaModal.setAttribute('aria-hidden', 'true'); }
    byId('closeExtraQuotaModal')?.addEventListener('click', closeExtraQuotaModal);
    extraQuotaModal?.addEventListener('click', event => { if (event.target === extraQuotaModal) closeExtraQuotaModal(); });

    function exportExcel(rowsToExport, filenamePrefix) {
      const headers = [
        'INDICADOR', 'SECTOR', 'CURSO',
        'MATUTINO (L-V)', 'VESPERTINO (L-V)', 'SÁBADO MATUTINO', 'SÁBADO VESPERTINO', 'SÁBADO TODO EL DÍA', 'DOMINGO MATUTINO', 'DOMINGO VESPERTINO', 'DOMINGO TODO EL DÍA',
        'BECAS', 'TURNO', 'DÍAS', 'FECHA DE INICIO', 'HORARIO', 'UBICACIÓN DE AULA',
        'MATRÍCULAS', 'CUPOS ADICIONALES', 'ADICIONALES DISPONIBLES', 'DISPONIBLES', '% AVANCE', 'ESTADO_CUPO',
      ];
      const thHtml = headers.map(
        h => `<th style="background:#36537c;color:#ffffff;font-weight:bold;border:1px solid #2b466b;padding:6px 8px;white-space:nowrap;">${escapeHtml(h)}</th>`
      ).join('');

      const trHtml = rowsToExport.map(r => {
        const vals = [
          r.indicador,
          r.sector,
          r.curso,
          r.meta_matutino ?? 0,
          r.meta_vespertino ?? 0,
          r.meta_sab_matutino ?? 0, r.meta_sab_vespertino ?? 0, r.meta_sab_todo ?? 0,
          r.meta_dom_matutino ?? 0, r.meta_dom_vespertino ?? 0, r.meta_dom_todo ?? 0,
          r.becas ?? 0,
          r.turno || 'TODOS LOS TURNOS',
          r.dias || '',
          formatDateEs(r.fecha_inicio) || '',
          r.horario || '',
          r.ubicacion || '',
          r.matriculas ?? 0,
          r.extra_enrolled ?? 0,
          r.extra_available ?? 0,
          r.disponibles ?? (r.becas ?? 0),
          `${Number(r.avance_pct || 0).toFixed(1).replace('.', ',')}%`,
          r.estado_cupo || 'DISPONIBLE',
        ];
        return `<tr>${vals.map(v => `<td style="border:1px solid #c5d0df;padding:5px 7px;text-align:center;">${escapeHtml(v)}</td>`).join('')}</tr>`;
      }).join('');

      const html = `
        <html xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="UTF-8"><style>th,td{text-align:center;vertical-align:middle;}</style></head>
        <body style="font-family:Arial,sans-serif;font-size:11px;text-align:center;">
          <table>
            <tr>${thHtml}</tr>
            ${trHtml}
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.xls`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function loadData() {
      state.catalog = window.CLMCatalog.readCatalog();

      if (state.mode !== 'supabase' || !state.supabase) {
        state.enrollments = readLocalEnrollments();
        statusBadge.textContent = 'En tiempo real (Local)';
        renderTable();
        return;
      }

      if (!statusBadge.textContent.includes('En tiempo real')) statusBadge.textContent = 'Sincronizando oferta…';
      const buildEnrQuery = () =>
        state.supabase
          .from('enrollment_sheets_view')
          .select('enrollment_id,specialty_course,shift_name,sector_name,status,sex,is_extra_quota')
          .order('enrollment_id', { ascending: true });
      const [enrRes, catRes] = await Promise.all([
        window.CLMAuth?.fetchAllRows ? window.CLMAuth.fetchAllRows(buildEnrQuery) : buildEnrQuery(),
        state.supabase.from('clm_catalog_offerings').select('*').order('indicador').order('curso'),
      ]);

      if (enrRes.error || catRes.error) {
        state.catalog = [];
        state.enrollments = [];
        statusBadge.textContent = 'Error al cargar datos';
        renderTable();
        return;
      }
      state.enrollments = enrRes.data || [];
      if (Array.isArray(catRes.data)) {
        const mapped = catRes.data.map(r => window.CLMCatalog.sanitizeItem({
          id: r.external_id || r.id,
          indicador: r.indicador,
          sector: r.sector,
          curso: r.curso,
          meta_matutino: r.meta_matutino,
          meta_vespertino: r.meta_vespertino,
          meta_sabatino: r.meta_sabatino,
          meta_dominical: r.meta_dominical,
          meta_sab_matutino: r.meta_sab_matutino, meta_sab_vespertino: r.meta_sab_vespertino, meta_sab_todo: r.meta_sab_todo,
          meta_dom_matutino: r.meta_dom_matutino, meta_dom_vespertino: r.meta_dom_vespertino, meta_dom_todo: r.meta_dom_todo,
          extra_quota_limit: r.extra_quota_limit,
          becas: r.becas,
          turno: r.turno,
          dias: r.dias,
          fecha_inicio: r.fecha_inicio,
          horario: r.horario,
          ubicacion: r.ubicacion,
          active: r.active,
          updated_at: r.updated_at,
        }));
        state.catalog = window.CLMCatalog.writeCatalog(mapped, false);
      }
      const refreshedCatalogByCourse = new Map(state.catalog.map(item => [window.CLMCatalog.normalizeText(item.curso), item]));
      state.enrollments = state.enrollments.map(row => {
        const catalogItem = refreshedCatalogByCourse.get(window.CLMCatalog.normalizeText(row.specialty_course));
        return { ...row, indicador: catalogItem?.indicador || row.indicador || '', sector_name: row.sector_name || catalogItem?.sector || '' };
      });

      // Aplicación única automática en Supabase (solo actualiza cursos existentes, no crea duplicados)
      const SYNC_KEY = 'clm2027_ayc_extra_applied_v1';
      if (state.perms?.manageCatalog && state.catalog.length && !localStorage.getItem(SYNC_KEY)) {
        const aycMap = window.CLMCatalog.AYC_SHIFT_METAS || {};
        const nowIso = new Date().toISOString();
        const changedItems = [];
        const updatedCatalog = state.catalog.map(it => {
          const normName = window.CLMCatalog.normalizeText(it.curso);
          const ayc = aycMap[normName];
          const officialSector = window.CLMCatalog.resolveOfficialSector(it.indicador, it.sector);
          const targetExtra = officialSector === 'ARTE Y CULTURA' ? 3 : 5;
          const nextRaw = {
            ...it,
            extra_quota_limit: targetExtra,
            updated_at: nowIso,
          };
          if (ayc) {
            nextRaw.meta_matutino = ayc.mat;
            nextRaw.meta_vespertino = ayc.vesp;
            nextRaw.meta_sab_matutino = ayc.sab_mat;
            nextRaw.meta_sab_vespertino = ayc.sab_vesp;
            nextRaw.meta_sab_todo = ayc.sab_todo;
            nextRaw.meta_dom_matutino = ayc.dom_mat;
            nextRaw.meta_dom_vespertino = ayc.dom_vesp;
            nextRaw.meta_dom_todo = ayc.dom_todo;
          }
          const sanitized = window.CLMCatalog.sanitizeItem(nextRaw);
          changedItems.push(sanitized);
          return sanitized;
        });

        const syncRes = await syncCatalogToSupabase(changedItems);
        if (syncRes.ok) {
          state.catalog = window.CLMCatalog.writeCatalog(updatedCatalog, false);
          try { localStorage.setItem(SYNC_KEY, '1'); } catch {}
        }
      }

      statusBadge.textContent = 'En tiempo real';
      renderTable();
    }

    // Eventos UI
    searchInput.addEventListener('input', renderTable);
    indicadorFilter.addEventListener('change', renderTable);
    sectorFilter.addEventListener('change', renderTable);
    turnoFilter.addEventListener('change', renderTable);
    estadoFilter.addEventListener('change', renderTable);

    byId('btnAddCourse')?.addEventListener('click', () => openEditorModal(null));
    byId('closeCourseEditorModal')?.addEventListener('click', closeEditorModal);
    byId('cancelCourseEditor')?.addEventListener('click', closeEditorModal);
    editorModal?.addEventListener('click', e => { if (e.target === editorModal) closeEditorModal(); });

    byId('btnOpenImportExcel')?.addEventListener('click', openImportModal);
    byId('closeImportExcelModal')?.addEventListener('click', closeImportModal);
    byId('cancelImportExcel')?.addEventListener('click', closeImportModal);
    importModal?.addEventListener('click', e => { if (e.target === importModal) closeImportModal(); });

    byId('btnDownloadTemplate')?.addEventListener('click', () => exportExcel(state.computedRows, `PLANTILLA_OFERTA_CURSOS_CLM_${window.CLMYear?.academicYear() || 2027}`));
    byId('btnTemplateInModal')?.addEventListener('click', () => exportExcel(state.computedRows, `PLANTILLA_OFERTA_CURSOS_CLM_${window.CLMYear?.academicYear() || 2027}`));
    byId('btnExportCursosExcel')?.addEventListener('click', () => exportExcel(state.computedRows, `OFERTA_CURSOS_CLM_${window.CLMYear?.academicYear() || 2027}`));
    byId('btnPrintCursos')?.addEventListener('click', () => window.print());

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!editorModal.hidden) closeEditorModal();
        if (!importModal.hidden) closeImportModal();
        if (extraQuotaModal && !extraQuotaModal.hidden) closeExtraQuotaModal();
      }
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('clm2027_live_sync');
      ch.addEventListener('message', () => { loadData(); });
    }
    window.addEventListener('storage', () => { if (state.mode === 'local') loadData(); });
    window.addEventListener('focus', () => { loadData(); });

    byId('logoutButton')?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('index.html');
    });

    function applyProfile(profile) {
      state.profile = profile;
      const perms = window.CLMAuth.getPermissionsForUser(profile);
      state.perms = perms;

      nameEl.textContent = profile.full_name;
      roleEl.textContent = profile.role;
      avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });

      const canManage = Boolean(perms.manageCatalog);
      byId('btnAddCourse').hidden = !canManage;
      byId('btnOpenImportExcel').hidden = !canManage;
      if (byId('btnZeroMetas')) byId('btnZeroMetas').hidden = !canManage;
    }

    byId('btnZeroMetas')?.addEventListener('click', async () => {
      if (!state.perms?.manageCatalog) return;
      const visibleIds = new Set((state.lastRows || []).map(r => r.id));
      const targets = visibleIds.size ? state.catalog.filter(it => visibleIds.has(it.id)) : state.catalog;
      if (!targets.length) return;
      const scopeText = visibleIds.size < state.catalog.length
        ? `los ${targets.length} cursos visibles con los filtros actuales`
        : `TODOS los ${targets.length} cursos del catálogo`;
      const ok = window.confirm(
        `¿Deseas poner en 0 las becas de TODOS los turnos y cupos adicionales para ${scopeText}?\n\n` +
        `Después podrás ingresar manualmente la cantidad exacta de becas en cada turno.`
      );
      if (!ok) return;

      const btn = byId('btnZeroMetas');
      btn.disabled = true;
      btn.textContent = 'Reiniciando…';
      try {
        const nowIso = new Date().toISOString();
        const targetSet = new Set(targets.map(t => t.id));
        const changedItems = [];
        const updatedList = state.catalog.map(it => {
          if (!targetSet.has(it.id)) return it;
          const zeroed = window.CLMCatalog.sanitizeItem({
            ...it,
            meta_matutino: 0,
            meta_vespertino: 0,
            meta_sabatino: 0,
            meta_dominical: 0,
            meta_sab_matutino: 0,
            meta_sab_vespertino: 0,
            meta_sab_todo: 0,
            meta_dom_matutino: 0,
            meta_dom_vespertino: 0,
            meta_dom_todo: 0,
            extra_quota_limit: 0,
            becas: 0,
            updated_at: nowIso,
          });
          changedItems.push(zeroed);
          return zeroed;
        });

        const syncRes = await syncCatalogToSupabase(changedItems);
        if (!syncRes.ok) {
          window.alert('No se pudieron guardar las metas en 0 en Supabase. Verifique su conexión y permisos.');
          return;
        }
        state.catalog = window.CLMCatalog.writeCatalog(updatedList);
        renderTable();
      } finally {
        btn.disabled = false;
        btn.textContent = '🧹 Metas en 0';
      }
    });

    bootFn = async function bootCursos() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;

      if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (bootedMode === 'supabase') return;
        bootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;

        const session = await bridge.requireSession();
        if (!session) return;

        const { data: profile, error } = await state.supabase
          .from('profiles')
          .select('id,email,full_name,role,active')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profile?.active) {
          await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, profile);
        }
        const perms = window.CLMAuth?.getPermissionsForUser(profile);
        if (error || !profile?.active || !(perms?.manageCatalog || perms?.generateReports)) {
          window.location.replace('panel.html');
          return;
        }

        applyProfile(profile);
        let cursosRtTimer = null;
        const scheduleCursosReload = () => {
          clearTimeout(cursosRtTimer);
          cursosRtTimer = setTimeout(() => { loadData(); }, 200);
        };
        try {
          state.supabase
            .channel('clm2027-cursos-live')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, scheduleCursosReload)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'clm_catalog_offerings' }, scheduleCursosReload)
            .subscribe();
        } catch {}
        await loadData();
        return;
      }

      if (bootedMode === 'local') return;
      bootedMode = 'local';
      state.mode = 'local';

      const activeLocal = window.CLMAuth?.readLocalSession();
      if (!activeLocal) {
        window.location.replace('login.html');
        return;
      }

      const perms = window.CLMAuth.getPermissionsForUser(activeLocal);
      if (!(perms.manageCatalog || perms.generateReports)) {
        window.location.replace('panel.html');
        return;
      }

      applyProfile(activeLocal);
      await loadData();
    };

    bootFn();
  }

  window.__CLM_BOOT_CURSOS__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initCursosPage, { once: true });
    } else {
      initCursosPage();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitCursos = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initCursosPage();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitCursos), { once: true });
  } else {
    queueMicrotask(fallbackInitCursos);
  }
})();

