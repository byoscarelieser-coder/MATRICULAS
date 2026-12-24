// ============================================================================
// MATRÍCULAS CLM 2027 — NÚCLEO INTERACTIVO DE LA FICHA Y PANEL DE CONTROL
// Compatible sin bundler (file:// y Live Server) y con Vite + Supabase.
// ============================================================================
(function () {
  if (window.__CLM_CORE_LOADED__) return;
  window.__CLM_CORE_LOADED__ = true;

  const DEFAULT_CAMPUS = 'CENTRO CULTURAL Y POLITÉCNICO JOSÉ CORONEL URTECHO ¡NO VOLVERÁ EL PASADO!';

  const DOCUMENT_KEYS = [
    'cert_6to_grado',
    'cert_1er_anio',
    'cert_2do_anio',
    'cert_3er_anio',
    'cert_4to_anio',
    'cert_5to_anio',
    'diploma_primaria',
    'diploma_bachiller',
    'diploma_tecnico_profesional',
    'diploma_titulo_universitario',
    'fotocopia_cedula',
    'fotocopia_part_nac',
    'fotocopia_pasaporte',
    'fotocopia_fotografia_digital',
  ];

  // ==========================================================================
  // CATÁLOGO OFICIAL: 17 DEPARTAMENTOS Y 153 MUNICIPIOS DE NICARAGUA
  // ==========================================================================
  const NICARAGUA_DEPARTMENTS_MUNICIPALITIES = {
    BOACO: ['Boaco', 'Camoapa', 'San José de los Remates', 'San Lorenzo', 'Santa Lucía', 'Teustepe'],
    CARAZO: ['Diriamba', 'Dolores', 'El Rosario', 'Jinotepe', 'La Conquista', 'La Paz de Carazo', 'San Marcos', 'Santa Teresa'],
    CHINANDEGA: ['Chichigalpa', 'Chinandega', 'Cinco Pinos', 'Corinto', 'El Realejo', 'El Viejo', 'Posoltega', 'Puerto Morazán', 'San Francisco del Norte', 'San Pedro del Norte', 'Santo Tomás del Norte', 'Somotillo', 'Villanueva'],
    CHONTALES: ['Acoyapa', 'Comalapa', 'El Coral', 'Juigalpa', 'La Libertad', 'San Francisco de Cuapa', 'San Pedro de Lóvago', 'Santo Domingo', 'Santo Tomás', 'Villa Sandino'],
    ESTELÍ: ['Condega', 'Estelí', 'La Trinidad', 'Pueblo Nuevo', 'San Juan de Limay', 'San Nicolás'],
    GRANADA: ['Diriá', 'Diriomo', 'Granada', 'Nandaime'],
    JINOTEGA: ['El Cuá', 'Jinotega', 'La Concordia', 'San José de Bocay', 'San Rafael del Norte', 'San Sebastián de Yalí', 'Santa María de Pantasma', 'Wiwilí de Jinotega'],
    LEÓN: ['Achuapa', 'El Jicaral', 'El Sauce', 'La Paz Centro', 'Larreynaga / Malpaisillo', 'León', 'Nagarote', 'Quezalguaque', 'Santa Rosa del Peñón', 'Telica'],
    MADRIZ: ['Las Sabanas', 'Palacagüina', 'San José de Cusmapa', 'San Juan de Río Coco', 'San Lucas', 'Somoto', 'Telpaneca', 'Totogalpa', 'Yalagüina'],
    MANAGUA: ['Ciudad Sandino', 'El Crucero', 'Managua', 'Mateare', 'San Francisco Libre', 'San Rafael del Sur', 'Ticuantepe', 'Tipitapa', 'Villa El Carmen'],
    MASAYA: ['Catarina', 'La Concepción', 'Masatepe', 'Masaya', 'Nandasmo', 'Nindirí', 'Niquinohomo', 'San Juan de Oriente', 'Tisma'],
    MATAGALPA: ['Ciudad Darío', 'El Tuma - La Dalia', 'Esquipulas', 'Matagalpa', 'Matiguás', 'Muy Muy', 'Rancho Grande', 'Río Blanco', 'San Dionisio', 'San Isidro', 'San Ramón', 'Sébaco', 'Terrabona'],
    'NUEVA SEGOVIA': ['Ciudad Antigua', 'Dipilto', 'El Jícaro', 'Jalapa', 'Macuelizo', 'Mozonte', 'Murra', 'Ocotal', 'Quilalí', 'San Fernando', 'Santa María', 'Wiwilí de Nueva Segovia'],
    'RÍO SAN JUAN': ['El Almendro', 'El Castillo', 'Morrito', 'San Carlos', 'San Juan de Nicaragua', 'San Miguelito'],
    RIVAS: ['Altagracia', 'Belén', 'Buenos Aires', 'Cárdenas', 'Moyogalpa', 'Potosí', 'Rivas', 'San Jorge', 'San Juan del Sur', 'Tola'],
    RACCN: ['Bilwi / Puerto Cabezas', 'Bonanza', 'Mulukukú', 'Prinzapolka', 'Rosita', 'Siuna', 'Waslala', 'Waspam'],
    RACCS: ['Bluefields', 'Corn Island', 'Desembocadura de Río Grande', 'El Ayote', 'El Rama', 'El Tortuguero', 'Kukra Hill', 'La Cruz de Río Grande', 'Laguna de Perlas', 'Muelle de los Bueyes', 'Nueva Guinea', 'Paiwas'],
  };

  const NICARAGUA_DEPARTMENTS = Object.keys(NICARAGUA_DEPARTMENTS_MUNICIPALITIES);
  const ALL_NICARAGUA_MUNICIPALITIES = Object.values(NICARAGUA_DEPARTMENTS_MUNICIPALITIES)
    .flat()
    .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

  function normalizeText(text) {
    return String(text || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
  }

  const DEPT_BY_NORMALIZED = new Map(NICARAGUA_DEPARTMENTS.map(d => [normalizeText(d), d]));
  const DEPT_BY_MUNICIPALITY = new Map();
  for (const [dept, municipalities] of Object.entries(NICARAGUA_DEPARTMENTS_MUNICIPALITIES)) {
    for (const mun of municipalities) {
      const norm = normalizeText(mun);
      if (!DEPT_BY_MUNICIPALITY.has(norm)) DEPT_BY_MUNICIPALITY.set(norm, dept);
    }
  }

  function resolveDepartmentKey(rawDepartment) {
    const norm = normalizeText(rawDepartment);
    if (!norm) return null;
    if (DEPT_BY_NORMALIZED.has(norm)) return DEPT_BY_NORMALIZED.get(norm);
    if (norm.includes('CARIBE NORTE') || norm === 'RAAN') return 'RACCN';
    if (norm.includes('CARIBE SUR') || norm === 'RAAS') return 'RACCS';
    return null;
  }

  function getMunicipalitiesForDepartment(rawDepartment) {
    const key = resolveDepartmentKey(rawDepartment);
    if (!key) return ALL_NICARAGUA_MUNICIPALITIES;
    return NICARAGUA_DEPARTMENTS_MUNICIPALITIES[key] || ALL_NICARAGUA_MUNICIPALITIES;
  }

  function findDepartmentByMunicipality(rawMunicipality) {
    const norm = normalizeText(rawMunicipality);
    if (!norm) return null;
    return DEPT_BY_MUNICIPALITY.get(norm) || null;
  }

  // ==========================================================================
  // REGLAS AUTOMÁTICAS DE TURNO, HORARIOS, FECHAS DE INICIO Y DÍAS DE CLASES
  // ==========================================================================
  const SHIFT_PRESETS = {
    MATUTINO: {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-25',
      class_days: 'LUNES A VIERNES',
      allowArtDays: true,
    },
    VESPERTINO: {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-25',
      class_days: 'LUNES A VIERNES',
      allowArtDays: true,
    },
    'SABADO (MATUTINO)': {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO-MATUTINO': {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO MATUTINO': {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO (VESPERTINO)': {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO-VESPERTINO': {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO VESPERTINO': {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO (TODO EL DIA)': {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'SABADO Y DOMINGO': {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO Y DOMINGO',
    },
    SABATINO: {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    SABADO: {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-30',
      class_days: 'SÁBADO',
    },
    'DOMINGO (MATUTINO)': {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    'DOMINGO-MATUTINO': {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    'DOMINGO MATUTINO': {
      schedule_time: '8:00 am - 12:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    'DOMINGO (VESPERTINO)': {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    'DOMINGO-VESPERTINO': {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    'DOMINGO VESPERTINO': {
      schedule_time: '1:00 pm - 5:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    'DOMINGO (TODO EL DIA)': {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    DOMINICAL: {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
    DOMINGO: {
      schedule_time: '8:00 am - 5:00 pm',
      course_start_date: '2027-01-31',
      class_days: 'DOMINGO',
    },
  };

  const CLASS_DAYS_PRESETS = {
    'LUNES A VIERNES': { course_start_date: '2027-01-25' },
    'L-M-V': { course_start_date: '2027-01-25', suggested_sector: 'ARTE Y CULTURA' },
    'M-J': { course_start_date: '2027-01-26', suggested_sector: 'ARTE Y CULTURA' },
    SABADO: { course_start_date: '2027-01-30' },
    DOMINGO: { course_start_date: '2027-01-31' },
  };

  function isAffirmativeText(value) {
    const norm = normalizeText(value);
    return norm === 'SI' || norm === 'YES' || norm === 'TRUE' || norm === '1';
  }

  function normalizeOfficialSector(rawSector) {
    const norm = normalizeText(rawSector);
    if (!norm) return '';
    if (norm.includes('ARTE') || norm.includes('CULTUR')) return 'ARTE Y CULTURA';
    if (norm.includes('COMERCIO') || norm.includes('SERVICIO')) return 'COMERCIO Y SERVICIO';
    if (norm.includes('INDUSTRIA') || norm.includes('CONSTRUCCION')) return 'INDUSTRIA Y CONSTRUCCIÓN';
    return String(rawSector || '').trim();
  }

  function todayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDateEs(isoDate) {
    if (!isoDate) return '';
    const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(isoDate);
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function formatDateTimeEs(isoDateTime) {
    if (!isoDateTime) return '';
    const date = new Date(isoDateTime);
    if (Number.isNaN(date.getTime())) return formatDateEs(isoDateTime);
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    const hours24 = date.getHours();
    const period = hours24 >= 12 ? 'p. m.' : 'a. m.';
    const hours12 = String(hours24 % 12 || 12).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    const secs = String(date.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hours12}:${mins}:${secs} ${period}`;
  }

  function formatEnrollmentNumber(num) {
    if (num === null || num === undefined || num === '') return '';
    const str = String(num).trim();
    return /^\d+$/.test(str) ? str.padStart(2, '0') : str;
  }

  function makeSheetSessionCode(profile) {
    if (window.CLMAuth?.getUserSheetCode) {
      return window.CLMAuth.getUserSheetCode(profile);
    }
    const rawId = profile?.full_name || profile?.email || 'usuario';
    const cleanHandle = normalizeText(rawId)
      .replace(/[^A-Z0-9 ]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 18) || 'USUARIO';
    const seed = profile?.email
      ? `EMAIL:${String(profile.email).trim().toLowerCase()}`
      : (profile?.id ? `ID:${String(profile.id).trim().toLowerCase()}` : `NAME:${cleanHandle}`);
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
    return `CAPTURA - ${cleanHandle} - ${hex}`;
  }

  const LOCAL_ENROLLMENTS_KEY = 'clm2027_local_enrollments_v1';
  const LOCAL_SEQ_KEY = 'clm2027_local_seq_v1';

  function readLocalEnrollments() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeLocalEnrollments(list) {
    try {
      localStorage.setItem(LOCAL_ENROLLMENTS_KEY, JSON.stringify(list));
    } catch {
      // Sin almacenamiento disponible
    }
  }

  function nextLocalEnrollmentNumber() {
    const existing = readLocalEnrollments();
    const maxExisting = existing.reduce((max, item) => Math.max(max, Number(item.enrollment_number) || 0), 0);
    let storedSeq = 0;
    try {
      storedSeq = Number(localStorage.getItem(LOCAL_SEQ_KEY) || '0');
    } catch {
      storedSeq = 0;
    }
    const next = Math.max(maxExisting, storedSeq) + 1;
    try {
      localStorage.setItem(LOCAL_SEQ_KEY, String(next));
    } catch {
      // ignore
    }
    return next;
  }

  // ==========================================================================
  // ARRANQUE PRINCIPAL DE LA INTERFAZ
  // ==========================================================================
  let uiInitialized = false;
  let sessionBootedMode = null;
  let bootSessionFn = null;

  function initMatriculasApp() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);

    const form = byId('enrollmentForm');
    if (!form) return;

    const offeringSelect = byId('offeringSelect');
    const connPill = byId('connectionPill');

    // Panel derecho
    const panelUserName = byId('panelUserName');
    const panelUserEmail = byId('panelUserEmail');
    const panelUserEmailRow = byId('panelUserEmailRow');
    const panelSheetCode = byId('panelSheetCode');
    const panelModeLabel = byId('panelModeLabel');
    const panelEnrollmentBadge = byId('panelEnrollmentBadge');
    const panelLogBox = byId('panelLogBox');

    const btnNewSheet = byId('btnNewSheet');
    const btnSaveSheet = byId('btnSaveSheet');
    const recoverQuery = byId('recoverQuery');
    const btnRecoverSheet = byId('btnRecoverSheet');
    const btnCancelEnrollment = byId('btnCancelEnrollment');
    const btnOpenRegistry = byId('btnOpenRegistry');
    const btnPrintSheet = byId('btnPrintSheet');
    const btnEndSession = byId('btnEndSession');

    const state = {
      mode: 'local', // 'supabase' | 'local'
      supabase: null,
      connected: false,
      profile: null,
      canWrite: false,
      offerings: [],
      courseOptions: [],
      enrollments: [],
      currentEnrollment: null,
    };

    function getOfficialStaffFullName(rawName, fallbackEmail = '') {
      const directProfileName = (state.profile?.full_name || '').trim();
      const resolver = window.CLMAuth?.resolveFullNameByIdentity;
      const resolved = resolver
        ? resolver(rawName, fallbackEmail || state.profile?.email || '')
        : String(rawName || '').trim();

      if (resolved && !resolved.includes('@')) return resolved;
      if (directProfileName && !directProfileName.includes('@')) return directProfileName;
      return '';
    }

    function applyActiveUserUI(profile) {
      state.profile = profile || null;
      if (!profile) {
        panelUserName.textContent = 'Sin identificar';
        panelUserEmail.textContent = '—';
        panelUserEmailRow.hidden = true;
        panelSheetCode.textContent = '—';
        if (!state.currentEnrollment) {
          byId('attending_staff_name').value = '';
          byId('registered_by_email').value = '';
          syncSheetDecorations();
        }
        return;
      }

      // En la hoja de matrícula SIEMPRE va el Nombre completo (nunca usuario corto ni correo)
      const fullName = getOfficialStaffFullName(profile.full_name, profile.email);
      panelUserName.textContent = fullName || 'Responsable de matrícula';
      if (profile.email) {
        panelUserEmail.textContent = profile.email;
        panelUserEmailRow.hidden = false;
      } else {
        panelUserEmail.textContent = '—';
        panelUserEmailRow.hidden = true;
      }
      panelSheetCode.textContent = makeSheetSessionCode(profile);

      if (!state.currentEnrollment) {
        byId('attending_staff_name').value = fullName;
        byId('registered_by_email').value = profile.email || '';
      }
      syncSheetDecorations();
    }

    function setLog(message, kind = '') {
      panelLogBox.textContent = message;
      panelLogBox.className = kind ? `panel-log-box ${kind}` : 'panel-log-box';
    }

    function autoResizeTextarea(el, minHeight) {
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${Math.max(minHeight, el.scrollHeight + 2)}px`;
    }

    function autoResizeCampus() {
      autoResizeTextarea(byId('campus_classroom'), 46);
      autoResizeTextarea(byId('followup_contact_phone'), 30);
    }

    function buildFollowupContactSummary() {
      const cel = (byId('phone')?.value || '').trim();
      const dom = (byId('home_phone')?.value || '').trim();
      const emerg = (byId('emergency_contact_phone')?.value || '').trim();
      const parts = [];
      if (cel) parts.push(`Cel: ${cel}`);
      if (dom) parts.push(`Dom: ${dom}`);
      if (emerg) parts.push(`Emerg: ${emerg}`);
      return parts.join(' | ');
    }

    function syncFollowupContactField() {
      const followupEl = byId('followup_contact_phone');
      if (!followupEl) return;
      followupEl.value = buildFollowupContactSummary();
      autoResizeTextarea(followupEl, 30);
    }

    function syncSheetAuditFooter(forPrint = false) {
      const footer = byId('sheetAuditFooter');
      if (!footer) return;
      const cur = state.currentEnrollment;
      footer.replaceChildren();

      const addSpan = (label, value) => {
        const span = document.createElement('span');
        const strong = document.createElement('strong');
        strong.textContent = `${label}: `;
        span.append(strong, document.createTextNode(value));
        footer.append(span);
      };

      if (cur && cur.enrollment_number) {
        footer.classList.remove('is-pending');
        const savedBy = getOfficialStaffFullName(cur.attending_staff_name, cur.registered_by_email) || 'Responsable de matrícula';
        const savedAt = formatDateTimeEs(cur.registered_at || cur.enrollment_date);
        addSpan('Guardado por', savedBy);
        addSpan('Fecha y hora', savedAt || formatDateTimeEs(new Date().toISOString()));
        addSpan('Matrícula N.°', formatEnrollmentNumber(cur.enrollment_number));
        if (cur.status === 'ANULADA' && cur.cancelled_at) {
          addSpan('Anulada', formatDateTimeEs(cur.cancelled_at));
        } else if (cur.updated_at && cur.registered_at && cur.updated_at !== cur.registered_at) {
          addSpan('Actualizado', formatDateTimeEs(cur.updated_at));
        }
        return;
      }

      const activeName = getOfficialStaffFullName(state.profile?.full_name || byId('attending_staff_name')?.value, state.profile?.email);
      if (forPrint) {
        footer.classList.remove('is-pending');
        addSpan('Emitido por', activeName || 'Responsable de matrícula');
        addSpan('Fecha y hora', formatDateTimeEs(new Date().toISOString()));
        addSpan('Estado', 'Borrador sin guardar');
      } else {
        footer.classList.add('is-pending');
        footer.textContent = activeName
          ? `Responsable activo: ${activeName} · Al guardar se registrará automáticamente su nombre completo, fecha y hora oficial (visible también al imprimir).`
          : 'Al guardar se registrará automáticamente el nombre completo del responsable, la fecha y la hora oficial.';
      }
    }

    function syncSheetDecorations() {
      const course = (byId('specialty_course').value || '').trim();
      byId('sheetCourseBanner').textContent = course.toUpperCase();

      // Regla institucional: RESPONSABLE QUE ATIENDE y FIRMA siempre muestran el NOMBRE COMPLETO (nunca usuario corto ni correo)
      if (!state.currentEnrollment && state.profile) {
        byId('attending_staff_name').value = getOfficialStaffFullName(state.profile.full_name, state.profile.email);
        byId('registered_by_email').value = state.profile.email || '';
      } else if (byId('attending_staff_name').value) {
        const normalizedStaff = getOfficialStaffFullName(byId('attending_staff_name').value, byId('registered_by_email').value);
        if (normalizedStaff) byId('attending_staff_name').value = normalizedStaff;
      }

      const staff = (byId('attending_staff_name').value || '').trim();
      byId('attendingStaffSignature').textContent = staff || '\u00A0';

      syncFollowupContactField();

      const printDates = ['enrollment_date', 'birth_date', 'course_start_date'];
      for (const fieldId of printDates) {
        const span = document.querySelector(`[data-print="${fieldId}"]`);
        if (span) span.textContent = formatDateEs(byId(fieldId)?.value || '');
      }
      const enrollmentNumberPrint = document.querySelector('[data-print="enrollment_number_display"]');
      if (enrollmentNumberPrint) enrollmentNumberPrint.textContent = byId('enrollment_number_display')?.value || 'PENDIENTE AL GUARDAR';

      syncSheetAuditFooter(false);
      autoResizeCampus();
    }

    function updatePanelStatus() {
      const current = state.currentEnrollment;
      const readyToWrite = state.canWrite && Boolean(state.profile);

      if (!current) {
        panelModeLabel.textContent = state.profile && !state.canWrite ? 'SOLO LECTURA' : 'NUEVO';
        panelEnrollmentBadge.textContent = 'SE ASIGNA AL GUARDAR';
        panelEnrollmentBadge.className = 'panel-enrollment-badge';
        btnCancelEnrollment.disabled = true;
        btnSaveSheet.disabled = !readyToWrite;
        return;
      }

      const formattedNo = formatEnrollmentNumber(current.enrollment_number);
      if (current.status === 'ANULADA') {
        panelModeLabel.textContent = 'ANULADA';
        panelEnrollmentBadge.textContent = `ANULADA · N.° ${formattedNo}`;
        panelEnrollmentBadge.className = 'panel-enrollment-badge cancelled';
        btnCancelEnrollment.disabled = true;
        btnSaveSheet.disabled = true;
      } else {
        panelModeLabel.textContent = readyToWrite ? 'EDICIÓN' : 'SOLO LECTURA';
        panelEnrollmentBadge.textContent = `MATRÍCULA N.° ${formattedNo}`;
        panelEnrollmentBadge.className = 'panel-enrollment-badge assigned';
        btnCancelEnrollment.disabled = !readyToWrite;
        btnSaveSheet.disabled = !readyToWrite;
      }
    }

    function readDocumentsFromForm() {
      const docs = {};
      for (const key of DOCUMENT_KEYS) {
        const input = form.querySelector(`input[name="doc_${key}"]`);
        docs[key] = Boolean(input?.checked);
      }
      return docs;
    }

    function readFormModel() {
      const val = name => (form.elements[name]?.value ?? '').trim();
      return {
        enrollment_id: byId('enrollmentId').value || null,
        student_id: byId('studentId').value || null,
        offering_id: offeringSelect.value || null,
        enrollment_date: val('enrollment_date'),
        enrollment_number: val('enrollment_number_display'),

        // Sección I
        person_code: val('person_code'),
        first_name: val('first_name'),
        second_name: val('second_name'),
        last_name: val('last_name'),
        second_last_name: val('second_last_name'),
        identification_type: val('identification_type') || 'Cédula',
        identity_number: val('identity_number'),
        birth_date: val('birth_date'),
        birth_place: val('birth_place'),
        nationality: val('nationality'),
        sex: val('sex'),
        marital_status: val('marital_status'),
        ethnicity: val('ethnicity'),
        language: val('language') || 'Español',
        disability_condition: val('disability_condition') || 'Ninguna',
        home_department: val('home_department'),
        home_municipality: val('home_municipality'),
        district: val('district'),
        community_neighborhood: val('community_neighborhood'),
        residence_area: val('residence_area'),
        address: val('address'),
        home_phone: val('home_phone'),
        phone: val('phone'),
        email: val('email'),
        academic_level: val('academic_level'),
        profession_occupation: val('profession_occupation'),
        is_working: isAffirmativeText(val('is_working')),
        household_members_count: val('household_members_count') ? Number(val('household_members_count')) : null,

        // Sección II
        emergency_contact_name: val('emergency_contact_name'),
        emergency_contact_relationship: val('emergency_contact_relationship'),
        emergency_contact_phone: val('emergency_contact_phone'),
        emergency_contact_address: val('emergency_contact_address'),

        // Sección III
        training_type: val('training_type'),
        specialty_course: val('specialty_course'),
        modality: val('modality') || 'PRESENCIAL',
        shift_name: val('shift_name'),
        class_group: val('class_group'),
        course_start_date: val('course_start_date'),
        schedule_time: val('schedule_time'),
        campus_classroom: val('campus_classroom') || DEFAULT_CAMPUS,
        scholarship_type: val('scholarship_type') || 'BECA NACIONAL',
        classroom_location: val('classroom_location'),
        is_repeater: Boolean(byId('is_repeater')?.checked),
        sector_name: val('sector_name'),
        class_days: val('class_days'),

        // Carrera Técnica vinculada a Arte y Cultura obligatorio (sistemas.tecnacional.edu.ni)
        is_technical_career_student: byId('is_technical_career_student')?.value === 'SI',
        technical_career_name: byId('is_technical_career_student')?.value === 'SI' ? val('technical_career_name').toUpperCase() : '',
        technical_career_group_code: byId('is_technical_career_student')?.value === 'SI' ? val('technical_career_group_code').toUpperCase() : '',
        technical_career_shift: byId('is_technical_career_student')?.value === 'SI' ? val('technical_career_shift').toUpperCase() : '',

        // Sección IV
        documents_presented: readDocumentsFromForm(),

        // Sección V
        enrollment_channel: val('enrollment_channel') || 'PRESENCIAL',
        management_status: val('management_status') || 'MATRICULADO',
        attending_staff_name: val('attending_staff_name'),
        followup_contact_phone: val('followup_contact_phone'),
        registered_by_email: val('registered_by_email'),

        // Sección VI
        observations: val('observations'),
      };
    }

    function setSelectValue(id, value) {
      const field = byId(id);
      if (!field) return;
      const strVal = value ?? '';
      if (field.tagName === 'SELECT') {
        if (strVal && ![...field.options].some(opt => opt.value === strVal)) {
          const opt = document.createElement('option');
          opt.value = strVal;
          opt.textContent = strVal;
          field.append(opt);
        }
      }
      field.value = strVal;
    }

    // ========================================================================
    // COMBOBOX HÍBRIDO (SELECCIÓN DESPLEGABLE + ESCRITURA MANUAL LIBRE)
    // ========================================================================
    const COMBO_CATALOGS = {
      identification_type: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Cédula',
        'Partida de Nacimiento',
        'Pasaporte',
        'Cédula de Residencia',
        'Carnet Estudiantil',
      ],
      nationality: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Nicaragüense',
        'Extranjera',
      ],
      sex: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Femenino',
        'Masculino',
      ],
      marital_status: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Soltero/a',
        'Casado/a',
        'Unión de Hecho Estable',
        'Divorciado/a',
        'Viudo/a',
      ],
      ethnicity: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'NINGUNA',
        'Mestizo',
        'Miskito',
        'Mayangna / Sumo',
        'Creole',
        'Garífuna',
        'Rama',
        'Ulwa',
        'Chorotega',
        'Nahoa',
        'Sutiaba',
        'Matagalpa',
      ],
      language: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Español',
        'Inglés / Creole',
        'Miskito',
        'Mayangna',
        'Otro',
      ],
      disability_condition: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Ninguna',
        'Visual',
        'Auditiva',
        'Motora / Física',
        'Intelectual',
        'Psicosocial',
        'Múltiple / Otra',
      ],
      home_department: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        ...NICARAGUA_DEPARTMENTS,
      ],
      home_municipality: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        ...getMunicipalitiesForDepartment(byId('home_department')?.value || ''),
      ],
      district: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'DISTRITO I',
        'DISTRITO II',
        'DISTRITO III',
        'DISTRITO IV',
        'DISTRITO V',
        'DISTRITO VI',
        'DISTRITO VII',
        ...ALL_NICARAGUA_MUNICIPALITIES.map(m => m.toUpperCase()),
        'NO APLICA',
      ],
      residence_area: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Urbana',
        'Rural',
      ],
      academic_level: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Primaria Incompleta',
        'Primaria Completa',
        'Secundaria Incompleta',
        'Bachiller',
        'Técnico General',
        'Técnico Especialista',
        'Universitario Incompleto',
        'Universitario Graduado',
      ],
      classroom_location: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        ...(window.CLMCatalog?.CLASSROOM_LOCATIONS || []),
      ],
      is_working: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'NO',
        'SÍ',
      ],
      emergency_contact_relationship: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'Madre',
        'Padre',
        'Hermano/a',
        'Cónyuge',
        'Tío/a',
        'Abuelo/a',
        'Tutor/a',
      ],
      training_type: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'CAPACITACIÓN',
        'CURSO LIBRE',
        'TÉCNICO GENERAL',
        'TÉCNICO ESPECIALISTA',
        'ESTRATEGIA NACIONAL',
        'HABILITACIÓN',
      ],
      specialty_course: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        ...state.courseOptions,
      ],
      modality: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'PRESENCIAL',
        'VIRTUAL',
        'POR ENCUENTRO',
        'SEMIPRESENCIAL',
      ],
      shift_name: () => {
        const course = (byId('specialty_course')?.value || '').trim();
        const catalogItem = course ? window.CLMCatalog?.findCourseMatch?.(course) : null;
        const sector = catalogItem
          ? window.CLMCatalog.resolveOfficialSector(catalogItem.indicador, catalogItem.sector)
          : normalizeOfficialSector(byId('sector_name')?.value || '');

        const allShifts = [
          { value: 'MATUTINO', label: 'MATUTINO', meta: '8:00 am - 12:00 pm · 25/01/2027' },
          { value: 'VESPERTINO', label: 'VESPERTINO', meta: '1:00 pm - 5:00 pm · 25/01/2027' },
          { value: 'SÁBADO (MATUTINO)', label: 'SÁBADO (MATUTINO)', meta: '8:00 am - 12:00 pm · 30/01/2027' },
          { value: 'SÁBADO (VESPERTINO)', label: 'SÁBADO (VESPERTINO)', meta: '1:00 pm - 5:00 pm · 30/01/2027' },
          { value: 'SÁBADO (8:00 AM - 4:00 PM)', label: 'SÁBADO (8:00 AM - 4:00 PM)', meta: '8:00 am - 4:00 pm · 30/01/2027' },
          { value: 'SÁBADO (TODO EL DÍA)', label: 'SÁBADO (TODO EL DÍA)', meta: '8:00 am - 5:00 pm · 30/01/2027' },
          { value: 'DOMINGO (MATUTINO)', label: 'DOMINGO (MATUTINO)', meta: '8:00 am - 12:00 pm · 31/01/2027' },
          { value: 'DOMINGO (VESPERTINO)', label: 'DOMINGO (VESPERTINO)', meta: '1:00 pm - 5:00 pm · 31/01/2027' },
          { value: 'DOMINGO (8:00 AM - 4:00 PM)', label: 'DOMINGO (8:00 AM - 4:00 PM)', meta: '8:00 am - 4:00 pm · 31/01/2027' },
          { value: 'DOMINGO (TODO EL DÍA)', label: 'DOMINGO (TODO EL DÍA)', meta: '8:00 am - 5:00 pm · 31/01/2027' },
          ...(sector === 'ARTE Y CULTURA'
            ? [{ value: 'SÁBADO Y DOMINGO', label: 'SÁBADO Y DOMINGO', meta: 'Oferta de fin de semana · Arte y Cultura' }]
            : []),
        ];

        // Si el curso existe en el catálogo oficial, mostrar SOLO los turnos que tienen meta > 0
        if (catalogItem) {
          const allowed = allShifts.filter(opt => getShiftMetaForCatalogItem(catalogItem, opt.value) > 0);
          return [
            { value: '', label: allowed.length ? '— En blanco —' : '— Sin turnos con meta asignada —', isBlank: true },
            ...allowed,
          ];
        }

        return [
          { value: '', label: '— En blanco —', isBlank: true },
          ...allShifts,
        ];
      },
      schedule_time: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        '8:00 am - 12:00 pm',
        '1:00 pm - 5:00 pm',
        '8:00 am - 4:00 pm',
        '8:00 am - 5:00 pm',
      ],
      scholarship_type: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'BECA NACIONAL',
        'BECA INTERNA',
        'BECA EXTERNA',
        'SIN BECA',
      ],
      class_days: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        { value: 'LUNES A VIERNES', label: 'LUNES A VIERNES', meta: 'Inicio 25/01/2027' },
        { value: 'L-M-V', label: 'L-M-V', meta: 'Arte y Cultura · 25/01/2027' },
        { value: 'M-J', label: 'M-J', meta: 'Arte y Cultura · 26/01/2027' },
        { value: 'SÁBADO', label: 'SÁBADO', meta: 'Inicio 30/01/2027' },
        { value: 'DOMINGO', label: 'DOMINGO', meta: 'Inicio 31/01/2027' },
      ],
      enrollment_channel: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'PRESENCIAL',
        'EN LÍNEA',
        'TELÉFONO / WHATSAPP',
        'FERIA / COMUNIDAD',
      ],
      management_status: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'MATRICULADO',
        'PREMATRICULADO',
        'EN SEGUIMIENTO',
        'PENDIENTE DE DOCUMENTOS',
        'ANULADO',
      ],
    };

    const comboMenu = document.createElement('div');
    comboMenu.className = 'combo-menu no-print';
    comboMenu.setAttribute('role', 'listbox');
    comboMenu.hidden = true;
    document.body.append(comboMenu);

    let activeComboInput = null;
    let activeComboItems = [];
    let activeComboIndex = -1;
    let suppressNextFocus = null;

    function normalizeComboItem(raw) {
      if (typeof raw === 'string') {
        return { value: raw, label: raw, meta: '', isBlank: false };
      }
      return {
        value: raw.value ?? '',
        label: raw.label ?? raw.value ?? '',
        meta: raw.meta ?? '',
        isBlank: Boolean(raw.isBlank),
      };
    }

    function closeComboMenu() {
      comboMenu.hidden = true;
      activeComboInput = null;
      activeComboItems = [];
      activeComboIndex = -1;
    }

    function positionComboMenu(input) {
      const rect = input.closest('td')?.getBoundingClientRect() || input.getBoundingClientRect();
      const minWidth = Math.max(rect.width, 210);
      const spaceBelow = window.innerHeight - rect.bottom - 10;
      const spaceAbove = rect.top - 10;
      const menuHeight = Math.min(240, comboMenu.scrollHeight || 220);

      comboMenu.style.minWidth = `${minWidth}px`;
      comboMenu.style.maxWidth = `${Math.min(Math.max(minWidth + 80, 320), window.innerWidth - 16)}px`;

      let left = rect.left;
      const estimatedWidth = Math.max(minWidth, comboMenu.offsetWidth || minWidth);
      if (left + estimatedWidth > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - estimatedWidth - 8);
      }
      comboMenu.style.left = `${left}px`;

      if (spaceBelow < 140 && spaceAbove > spaceBelow) {
        comboMenu.style.top = `${Math.max(8, rect.top - Math.min(menuHeight, spaceAbove) - 2)}px`;
        comboMenu.style.maxHeight = `${Math.max(110, Math.min(240, spaceAbove - 6))}px`;
      } else {
        comboMenu.style.top = `${rect.bottom + 1}px`;
        comboMenu.style.maxHeight = `${Math.max(110, Math.min(240, spaceBelow))}px`;
      }
    }

    function selectComboOption(input, value) {
      input.value = value;
      closeComboMenu();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      suppressNextFocus = input;
      input.focus();
    }

    function renderComboOptions(input, filterText = '') {
      const key = input.dataset.combo;
      const provider = COMBO_CATALOGS[key];
      if (!provider) {
        closeComboMenu();
        return;
      }

      const rawList = provider().map(normalizeComboItem);
      const normFilter = normalizeText(filterText);

      const filtered = normFilter
        ? rawList.filter(item => !item.isBlank && normalizeText(`${item.label} ${item.value} ${item.meta}`).includes(normFilter))
        : rawList;

      activeComboItems = filtered;
      activeComboIndex = -1;
      comboMenu.replaceChildren();

      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'combo-empty';
        empty.textContent = 'Sin coincidencias en lista (se guardará el texto manual)';
        comboMenu.append(empty);
      } else {
        const currentNorm = normalizeText(input.value);
        filtered.forEach((item, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `combo-option${item.isBlank ? ' is-blank' : ''}`;
          btn.setAttribute('role', 'option');
          if (!item.isBlank && currentNorm && normalizeText(item.value) === currentNorm) {
            btn.classList.add('active');
            activeComboIndex = idx;
          }

          const labelSpan = document.createElement('span');
          labelSpan.textContent = item.label;
          btn.append(labelSpan);

          if (item.meta) {
            const metaSpan = document.createElement('span');
            metaSpan.className = 'combo-option-meta';
            metaSpan.textContent = item.meta;
            btn.append(metaSpan);
          }

          btn.addEventListener('mousedown', e => {
            e.preventDefault();
            e.stopPropagation();
            selectComboOption(input, item.value);
          });
          comboMenu.append(btn);
        });
      }

      comboMenu.hidden = false;
      activeComboInput = input;
      positionComboMenu(input);
    }

    function highlightComboIndex(nextIndex) {
      const buttons = [...comboMenu.querySelectorAll('.combo-option')];
      if (!buttons.length) return;
      activeComboIndex = (nextIndex + buttons.length) % buttons.length;
      buttons.forEach((btn, idx) => btn.classList.toggle('active', idx === activeComboIndex));
      buttons[activeComboIndex].scrollIntoView({ block: 'nearest' });
    }

    document.querySelectorAll('input[data-combo]').forEach(input => {
      const toggleBtn = input.parentElement?.querySelector('.combo-toggle');

      if (toggleBtn) {
        toggleBtn.addEventListener('mousedown', e => {
          e.preventDefault();
          e.stopPropagation();
          if (activeComboInput === input && !comboMenu.hidden) {
            closeComboMenu();
          } else {
            suppressNextFocus = input;
            input.focus();
            renderComboOptions(input, '');
          }
        });
      }

      input.addEventListener('focus', () => {
        if (suppressNextFocus === input) {
          suppressNextFocus = null;
          return;
        }
        renderComboOptions(input, '');
      });

      input.addEventListener('click', () => {
        if (activeComboInput !== input || comboMenu.hidden) {
          renderComboOptions(input, '');
        }
      });

      input.addEventListener('input', e => {
        if (!e.isTrusted) return;
        renderComboOptions(input, input.value);
      });

      input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (activeComboInput !== input || comboMenu.hidden) {
            renderComboOptions(input, '');
          } else {
            highlightComboIndex(activeComboIndex + 1);
          }
        } else if (e.key === 'ArrowUp' && activeComboInput === input && !comboMenu.hidden) {
          e.preventDefault();
          highlightComboIndex(activeComboIndex <= 0 ? activeComboItems.length - 1 : activeComboIndex - 1);
        } else if (e.key === 'Enter' && activeComboInput === input && !comboMenu.hidden && activeComboIndex >= 0) {
          e.preventDefault();
          const chosen = activeComboItems[activeComboIndex];
          if (chosen) selectComboOption(input, chosen.value);
        } else if (e.key === 'Escape' && activeComboInput === input && !comboMenu.hidden) {
          e.preventDefault();
          closeComboMenu();
        } else if (e.key === 'Tab' && activeComboInput === input && !comboMenu.hidden) {
          closeComboMenu();
        }
      });
    });

    document.addEventListener('mousedown', e => {
      if (comboMenu.hidden) return;
      if (comboMenu.contains(e.target)) return;
      if (activeComboInput && activeComboInput.parentElement?.contains(e.target)) return;
      closeComboMenu();
    });

    window.addEventListener('resize', () => {
      if (activeComboInput && !comboMenu.hidden) positionComboMenu(activeComboInput);
      autoResizeCampus();
    });

    document.querySelector('.sheet-viewport')?.addEventListener('scroll', () => {
      if (activeComboInput && !comboMenu.hidden) positionComboMenu(activeComboInput);
    });

    // ========================================================================
    // AUTO-COMPLETADO INTELIGENTE: TURNO, DÍAS DE CLASES Y GEO
    // ========================================================================
    function syncOfferingMatchFromCourseAndShift() {
      const courseNorm = normalizeText(byId('specialty_course')?.value);
      const shiftNorm = normalizeText(byId('shift_name')?.value);
      if (!state.offerings.length || (!courseNorm && !shiftNorm)) return null;

      const courseOffers = state.offerings.filter(off => normalizeText(off.course_name) === courseNorm);
      const match = shiftNorm
        ? courseOffers.find(off => normalizeText(off.shift_name) === shiftNorm)
        : (courseOffers.length === 1 ? courseOffers[0] : courseOffers.find(off => !String(off.shift_name || '').trim()));

      if (match) {
        if (match.sector_name) setSelectValue('sector_name', normalizeOfficialSector(match.sector_name));
        if (match.training_type && !byId('training_type').value.trim()) {
          byId('training_type').value = match.training_type;
        }
        const matchShiftNorm = normalizeText(match.shift_name);
        if (!shiftNorm && (!matchShiftNorm || matchShiftNorm === 'TODOS LOS TURNOS')) return match;
        if (match.start_date) byId('course_start_date').value = match.start_date;
        if (match.schedule_time) byId('schedule_time').value = match.schedule_time;
        if (match.class_days) byId('class_days').value = match.class_days;
        if (match.class_group && !byId('class_group').value.trim()) {
          byId('class_group').value = match.class_group;
        }
        return match;
      }

      if (window.CLMCatalog?.findCourseMatch && courseNorm) {
        const catItem = window.CLMCatalog.findCourseMatch(byId('specialty_course')?.value, byId('shift_name')?.value);
        if (catItem) {
          const officialSector = window.CLMCatalog.resolveOfficialSector(catItem.indicador, catItem.sector);
          setSelectValue('sector_name', officialSector);
          if (catItem.ubicacion && byId('classroom_location')) {
            byId('classroom_location').value = catItem.ubicacion;
          }
          if (normalizeText(catItem.turno).includes('TODOS LOS TURNOS')) return catItem;
          if (!shiftNorm) return catItem;
          if (catItem.dias) byId('class_days').value = catItem.dias;
          if (catItem.fecha_inicio) byId('course_start_date').value = catItem.fecha_inicio;
          if (catItem.horario) byId('schedule_time').value = catItem.horario;
          return catItem;
        }
      }
      return null;
    }

    function applyShiftAutofill() {
      const shiftRaw = byId('shift_name')?.value || '';
      const shiftNorm = normalizeText(shiftRaw);
      const preset = SHIFT_PRESETS[shiftNorm];

      if (preset) {
        byId('schedule_time').value = preset.schedule_time;

        const currentDaysNorm = normalizeText(byId('class_days').value);
        const keepArtDays = preset.allowArtDays && (currentDaysNorm === 'L-M-V' || currentDaysNorm === 'M-J');

        if (!keepArtDays) {
          byId('class_days').value = preset.class_days;
        }

        if (keepArtDays && currentDaysNorm === 'M-J') {
          byId('course_start_date').value = '2027-01-26';
        } else {
          byId('course_start_date').value = preset.course_start_date;
        }
      }

      syncOfferingMatchFromCourseAndShift();
      if (shiftNorm === 'SABADO Y DOMINGO') {
        byId('class_days').value = 'SÁBADO Y DOMINGO';
        byId('course_start_date').value = '2027-01-30';
        byId('schedule_time').value = '8:00 am - 5:00 pm';
      }
      syncSheetDecorations();
    }

    function applyClassDaysAutofill() {
      const daysNorm = normalizeText(byId('class_days')?.value || '');
      const preset = CLASS_DAYS_PRESETS[daysNorm];
      if (!preset) return;

      if (preset.course_start_date) {
        byId('course_start_date').value = preset.course_start_date;
      }
      if (preset.suggested_sector && !byId('sector_name').value.trim()) {
        setSelectValue('sector_name', preset.suggested_sector);
      }
      syncSheetDecorations();
    }

    // ========================================================================
    // VINCULACIÓN MANUAL CON CARRERAS TÉCNICAS (sistemas.tecnacional.edu.ni)
    // Solo se muestra en sector ARTE Y CULTURA (o al editar una ficha ya marcada)
    // ========================================================================
    const OFFICIAL_TECHNICAL_CAREERS = [
      {
        label: 'COMERCIO Y SERVICIO — TÉCNICO GENERAL',
        prefix: 'TG',
        items: [
          'TÉCNICO GENERAL EN COMPUTACIÓN',
          'TÉCNICO GENERAL EN ADMINISTRACIÓN',
          'TÉCNICO GENERAL EN CONTABILIDAD',
          'TÉCNICO GENERAL EN RECURSOS HUMANOS',
          'TÉCNICO GENERAL EN GESTIÓN ADUANERAS',
        ],
      },
      {
        label: 'COMERCIO Y SERVICIO — TÉCNICO ESPECIALISTA',
        prefix: 'TE',
        items: [
          'TÉCNICO ESPECIALISTA EN MARKETING Y PUBLICIDAD',
          'TÉCNICO ESPECIALISTA EN DISEÑO GRÁFICO',
          'TÉCNICO ESPECIALISTA EN PROGRAMACIÓN',
          'TÉCNICO ESPECIALISTA EN BANCA Y FINANZAS',
        ],
      },
      {
        label: 'INDUSTRIA Y CONSTRUCCIÓN — TÉCNICO GENERAL',
        prefix: 'TG',
        items: [
          'TÉCNICO GENERAL EN CORTE Y SOLDADURA',
          'TÉCNICO GENERAL EN ELECTRICIDAD INDUSTRIAL',
          'TÉCNICO GENERAL EN MOTOCICLETA',
          'TÉCNICO GENERAL EN MAESTRO DE OBRA VERTICALES',
          'TÉCNICO GENERAL EN TOPOGRAFÍA',
          'TÉCNICO GENERAL EN DISEÑO, CORTE Y CONFECCIÓN',
        ],
      },
      {
        label: 'INDUSTRIA Y CONSTRUCCIÓN — TÉCNICO ESPECIALISTA',
        prefix: 'TE',
        items: ['TÉCNICO ESPECIALISTA EN DIBUJO ARQUITECTÓNICO'],
      },
    ];
    const TECH_CAREER_OBS_PREFIX = 'CARRERA TÉCNICA (ARTE OBLIGATORIO):';
    const TECH_GROUP_CODE_REGEX = /^(TG|TE)-[A-Z0-9]{2,10}-\d{2}-\d{4}$/i;
    let lastTechConflictKey = '';

    function populateTechnicalCareerSelect() {
      const sel = byId('technical_career_name');
      if (!sel || sel.dataset.populated === '1') return;
      sel.dataset.populated = '1';
      for (const group of OFFICIAL_TECHNICAL_CAREERS) {
        const og = document.createElement('optgroup');
        og.label = group.label;
        for (const name of group.items) {
          const opt = document.createElement('option');
          opt.value = name;
          opt.textContent = name;
          opt.dataset.prefix = group.prefix;
          og.append(opt);
        }
        sel.append(og);
      }
    }
    populateTechnicalCareerSelect();

    function getShiftOverlapTokens(shiftStr) {
      const u = String(shiftStr || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();
      const tokens = [];
      if (u.includes('MATUTIN') || u.includes('DIURN')) tokens.push('MATUTINO');
      if (u.includes('VESPERTIN')) tokens.push('VESPERTINO');
      if (u.includes('SAB')) tokens.push('SABATINO');
      if (u.includes('DOM')) tokens.push('DOMINICAL');
      return tokens;
    }

    function syncTechnicalCareerObservation() {
      const obsEl = byId('observations');
      if (!obsEl) return;
      const isTech = byId('is_technical_career_student')?.value === 'SI';
      const career = (byId('technical_career_name')?.value || '').trim().toUpperCase();
      const groupCode = (byId('technical_career_group_code')?.value || '').trim().toUpperCase();
      const techShift = (byId('technical_career_shift')?.value || '').trim().toUpperCase();

      const lines = String(obsEl.value || '')
        .split(/\r?\n/)
        .filter(line => !line.trim().toUpperCase().startsWith(TECH_CAREER_OBS_PREFIX));

      if (isTech && (career || groupCode)) {
        const parts = [];
        if (career) parts.push(career);
        if (groupCode) parts.push(`GRUPO: ${groupCode}`);
        if (techShift) parts.push(`TURNO: ${techShift}`);
        lines.unshift(`${TECH_CAREER_OBS_PREFIX} ${parts.join(' | ')}`);
      }
      const nextVal = lines.join('\n').replace(/^\s+|\s+$/g, '');
      if (obsEl.value !== nextVal) obsEl.value = nextVal;
    }

    function updateTechGroupCodeHint() {
      const hintEl = byId('techGroupCodeHint');
      const codeEl = byId('technical_career_group_code');
      if (!hintEl || !codeEl) return;
      const code = codeEl.value.trim().toUpperCase();
      if (!code) {
        hintEl.className = 'tech-group-hint no-print';
        hintEl.innerHTML = 'Formato: <strong>TG-XXXXX-02-2027</strong> o <strong>TE-XXXXX-01-2027</strong>';
        return;
      }
      if (TECH_GROUP_CODE_REGEX.test(code)) {
        hintEl.className = 'tech-group-hint no-print is-valid';
        hintEl.textContent = `✅ Código válido: ${code}`;
      } else {
        hintEl.className = 'tech-group-hint no-print is-invalid';
        hintEl.textContent = '⚠️ Use el formato TG-XXXXX-02-2027 o TE-XXXXX-01-2027';
      }
    }

    function checkTechnicalShiftConflict() {
      const isTech = byId('is_technical_career_student')?.value === 'SI';
      const techShift = (byId('technical_career_shift')?.value || '').trim().toUpperCase();
      const artShift = (byId('shift_name')?.value || '').trim().toUpperCase();
      if (!isTech || !techShift || !artShift) {
        lastTechConflictKey = '';
        window.CLMNotif?.clearFormAlert?.('techShiftConflict');
        return;
      }
      const tTokens = getShiftOverlapTokens(techShift);
      const aTokens = getShiftOverlapTokens(artShift);
      const overlap = tTokens.filter(t => aTokens.includes(t));
      if (!overlap.length) {
        lastTechConflictKey = '';
        window.CLMNotif?.clearFormAlert?.('techShiftConflict');
        return;
      }
      const msg = `El turno del curso de Arte (${artShift}) coincide con el turno de la Carrera Técnica (${techShift}). Verifique que no haya choque de horario.`;
      window.CLMNotif?.setFormAlert?.('techShiftConflict', {
        id: 'FORM||TECH_SHIFT_CONFLICT',
        tag: '⚠️ POSIBLE CHOQUE DE HORARIO',
        title: 'Turno Arte vs. Carrera Técnica',
        message: msg,
        level: 'warning',
      });
      const key = `${techShift}||${artShift}`;
      if (key !== lastTechConflictKey) {
        lastTechConflictKey = key;
        window.CLMNotif?.push?.({
          id: 'FORM||TECH_SHIFT_CONFLICT',
          tag: '⚠️ POSIBLE CHOQUE DE HORARIO',
          title: 'Turno Arte vs. Carrera Técnica',
          message: msg,
          level: 'warning',
          icon: '⚠️',
          showToast: true,
        });
      }
    }

    function syncTechnicalCareerUI() {
      const box = byId('technicalCareerBox');
      const detailsRow = byId('technicalCareerDetailsRow');
      const flagSel = byId('is_technical_career_student');
      const shiftSel = byId('technical_career_shift');
      if (!box || !flagSel) return;

      const isArte = normalizeOfficialSector(byId('sector_name')?.value || '') === 'ARTE Y CULTURA';
      const isTech = flagSel.value === 'SI';
      const showBox = isArte || isTech;

      box.hidden = !showBox;
      if (detailsRow) detailsRow.hidden = !isTech;
      if (shiftSel) shiftSel.disabled = !isTech;
      updateTechGroupCodeHint();
      checkTechnicalShiftConflict();
    }

    byId('is_technical_career_student')?.addEventListener('change', () => {
      if (byId('is_technical_career_student').value !== 'SI') {
        if (byId('technical_career_name')) byId('technical_career_name').value = '';
        if (byId('technical_career_group_code')) byId('technical_career_group_code').value = '';
        if (byId('technical_career_shift')) byId('technical_career_shift').value = '';
      }
      syncTechnicalCareerUI();
      syncTechnicalCareerObservation();
    });

    byId('technical_career_name')?.addEventListener('change', () => {
      const sel = byId('technical_career_name');
      const codeEl = byId('technical_career_group_code');
      const chosen = sel?.value || '';
      const expectedPrefix = chosen.startsWith('TÉCNICO ESPECIALISTA') ? 'TE' : chosen.startsWith('TÉCNICO GENERAL') ? 'TG' : '';
      if (codeEl && expectedPrefix) {
        const cur = codeEl.value.trim().toUpperCase();
        if (!cur || cur === 'TG-' || cur === 'TE-') {
          codeEl.value = `${expectedPrefix}-`;
        } else if (/^(TG|TE)-/.test(cur)) {
          codeEl.value = cur.replace(/^(TG|TE)-/, `${expectedPrefix}-`);
        }
        codeEl.placeholder = expectedPrefix === 'TE' ? 'TE-XXXXX-01-2027' : 'TG-XXXXX-02-2027';
      }
      updateTechGroupCodeHint();
      syncTechnicalCareerObservation();
    });

    byId('technical_career_group_code')?.addEventListener('input', () => {
      const codeEl = byId('technical_career_group_code');
      if (codeEl) {
        const up = codeEl.value.toUpperCase();
        if (up !== codeEl.value) codeEl.value = up;
      }
      updateTechGroupCodeHint();
      syncTechnicalCareerObservation();
    });

    byId('technical_career_shift')?.addEventListener('change', () => {
      checkTechnicalShiftConflict();
      syncTechnicalCareerObservation();
    });

    byId('shift_name')?.addEventListener('change', () => {
      applyShiftAutofill();
      evaluateLiveQuotaUI();
      checkTechnicalShiftConflict();
    });
    byId('shift_name')?.addEventListener('input', () => {
      evaluateLiveQuotaUI();
      checkTechnicalShiftConflict();
    });
    byId('class_days')?.addEventListener('change', applyClassDaysAutofill);
    byId('specialty_course')?.addEventListener('change', () => {
      syncOfferingMatchFromCourseAndShift();
      syncSheetDecorations();
      evaluateLiveQuotaUI();
      syncTechnicalCareerUI();
    });
    byId('specialty_course')?.addEventListener('input', () => {
      evaluateLiveQuotaUI();
      syncTechnicalCareerUI();
    });
    byId('sector_name')?.addEventListener('change', () => {
      evaluateLiveQuotaUI();
      syncTechnicalCareerUI();
    });

    byId('home_municipality')?.addEventListener('change', () => {
      const deptInput = byId('home_department');
      if (deptInput && !deptInput.value.trim()) {
        const inferredDept = findDepartmentByMunicipality(byId('home_municipality').value);
        if (inferredDept) deptInput.value = inferredDept;
      }
    });

    // ========================================================================
    // POBLADO Y REINICIO DE LA FICHA
    // ========================================================================
    function populateStudentFields(student) {
      if (!student) return;
      byId('studentId').value = student.id || student.student_id || '';
      const assign = (id, val) => {
        const el = byId(id);
        if (el) el.value = val ?? '';
      };
      assign('person_code', student.person_code || '');
      assign('first_name', student.first_name || '');
      assign('second_name', student.second_name || '');
      assign('last_name', student.last_name || '');
      assign('second_last_name', student.second_last_name || '');
      setSelectValue('identification_type', student.identification_type || 'Cédula');
      assign('identity_number', student.identity_number || '');
      assign('birth_date', student.birth_date || '');
      assign('birth_place', student.birth_place || '');
      setSelectValue('nationality', student.nationality || 'Nicaragüense');
      setSelectValue('sex', student.sex || '');
      setSelectValue('marital_status', student.marital_status || '');
      assign('ethnicity', student.ethnicity || 'NINGUNA');
      setSelectValue('language', student.language || 'Español');
      setSelectValue('disability_condition', student.disability_condition || 'Ninguna');
      assign('home_department', student.home_department || '');
      assign('home_municipality', student.home_municipality || '');
      setSelectValue('district', student.district || '');
      assign('community_neighborhood', student.community_neighborhood || '');
      setSelectValue('residence_area', student.residence_area || '');
      assign('address', student.address || '');
      assign('home_phone', student.home_phone || '');
      assign('phone', student.phone || '');
      assign('email', student.email || '');
      setSelectValue('academic_level', student.academic_level || '');
      assign('profession_occupation', student.profession_occupation || 'ESTUDIANTE');
      setSelectValue('is_working', student.is_working ? 'SÍ' : 'NO');
      assign('household_members_count', student.household_members_count ?? '');
      assign('emergency_contact_name', student.emergency_contact_name || '');
      assign('emergency_contact_relationship', student.emergency_contact_relationship || '');
      assign('emergency_contact_phone', student.emergency_contact_phone || '');
      assign('emergency_contact_address', student.emergency_contact_address || '');
    }

    function populateFullEnrollment(row) {
      populateStudentFields(row);
      state.currentEnrollment = row;
      byId('enrollmentId').value = row.enrollment_id || '';
      byId('enrollment_date').value = row.enrollment_date || todayIso();
      byId('enrollment_number_display').value = formatEnrollmentNumber(row.enrollment_number);
      offeringSelect.value = row.offering_id || '';

      setSelectValue('training_type', row.training_type || '');
      byId('specialty_course').value = row.specialty_course || '';
      setSelectValue('modality', row.modality || 'PRESENCIAL');
      setSelectValue('shift_name', row.shift_name || '');
      byId('class_group').value = row.class_group || '';
      byId('course_start_date').value = row.course_start_date || '';
      byId('schedule_time').value = row.schedule_time || '';
      byId('campus_classroom').value = row.campus_classroom || DEFAULT_CAMPUS;
      setSelectValue('scholarship_type', row.scholarship_type || 'BECA NACIONAL');
      if (byId('classroom_location')) byId('classroom_location').value = row.classroom_location || '';
      if (byId('is_repeater')) byId('is_repeater').checked = Boolean(row.is_repeater);
      setSelectValue('sector_name', row.sector_name || '');
      byId('class_days').value = row.class_days || '';

      if (byId('is_technical_career_student')) {
        byId('is_technical_career_student').value = row.is_technical_career_student ? 'SI' : 'NO';
      }
      setSelectValue('technical_career_name', row.technical_career_name || '');
      if (byId('technical_career_group_code')) byId('technical_career_group_code').value = row.technical_career_group_code || '';
      setSelectValue('technical_career_shift', row.technical_career_shift || '');
      syncTechnicalCareerUI();

      const docs = row.documents_presented || {};
      for (const key of DOCUMENT_KEYS) {
        const input = form.querySelector(`input[name="doc_${key}"]`);
        if (input) input.checked = Boolean(docs[key]);
      }

      setSelectValue('enrollment_channel', row.enrollment_channel || 'PRESENCIAL');
      setSelectValue('management_status', row.management_status || 'MATRICULADO');
      byId('attending_staff_name').value = getOfficialStaffFullName(row.attending_staff_name, row.registered_by_email);
      byId('followup_contact_phone').value = row.followup_contact_phone || buildFollowupContactSummary();
      byId('registered_by_email').value = row.registered_by_email || state.profile?.email || '';
      byId('observations').value = row.observations || '';

      syncSheetDecorations();
      if (row.followup_contact_phone && !buildFollowupContactSummary()) {
        byId('followup_contact_phone').value = row.followup_contact_phone;
        autoResizeTextarea(byId('followup_contact_phone'), 30);
      }
      updatePanelStatus();
    }

    function resetToNewSheet(announce = false) {
      form.reset();
      state.currentEnrollment = null;
      byId('studentId').value = '';
      byId('enrollmentId').value = '';
      offeringSelect.value = '';
      byId('enrollment_date').value = todayIso();
      byId('enrollment_number_display').value = '';
      setSelectValue('identification_type', 'Cédula');
      setSelectValue('nationality', 'Nicaragüense');
      byId('ethnicity').value = 'NINGUNA';
      setSelectValue('language', 'Español');
      setSelectValue('disability_condition', 'Ninguna');
      byId('home_department').value = '';
      byId('home_municipality').value = '';
      byId('profession_occupation').value = 'ESTUDIANTE';
      setSelectValue('is_working', 'NO');
      setSelectValue('modality', 'PRESENCIAL');
      setSelectValue('shift_name', '');
      byId('class_days').value = '';
      if (byId('is_technical_career_student')) byId('is_technical_career_student').value = 'NO';
      if (byId('technical_career_name')) byId('technical_career_name').value = '';
      if (byId('technical_career_group_code')) byId('technical_career_group_code').value = '';
      if (byId('technical_career_shift')) byId('technical_career_shift').value = '';
      lastTechConflictKey = '';
      window.CLMNotif?.clearFormAlert?.('techShiftConflict');
      syncTechnicalCareerUI();
      byId('campus_classroom').value = DEFAULT_CAMPUS;
      setSelectValue('scholarship_type', 'BECA NACIONAL');
      setSelectValue('enrollment_channel', 'PRESENCIAL');
      setSelectValue('management_status', 'MATRICULADO');

      if (state.profile) {
        byId('attending_staff_name').value = state.profile.full_name || '';
        byId('registered_by_email').value = state.profile.email || '';
      }

      syncSheetDecorations();
      updatePanelStatus();
      evaluateLiveQuotaUI();
      if (announce) {
        setLog('Nueva ficha lista para captura.');
      }
    }

    form.addEventListener('input', syncSheetDecorations);
    form.addEventListener('change', syncSheetDecorations);

    // ========================================================================
    // AUTOCARGA DESDE OFERTA ACADÉMICA CLM 2027
    // ========================================================================
    offeringSelect.addEventListener('change', () => {
      const selected = state.offerings.find(o => o.id === offeringSelect.value);
      if (!selected) return;
      if (selected.training_type) setSelectValue('training_type', selected.training_type);
      if (selected.course_name) byId('specialty_course').value = selected.course_name;
      if (selected.modality) setSelectValue('modality', selected.modality);
      if (selected.shift_name) {
        setSelectValue('shift_name', selected.shift_name);
        applyShiftAutofill();
      }
      if (selected.class_group) byId('class_group').value = selected.class_group;
      if (selected.start_date) byId('course_start_date').value = selected.start_date;
      if (selected.schedule_time) byId('schedule_time').value = selected.schedule_time;
      if (selected.campus_classroom) byId('campus_classroom').value = selected.campus_classroom;
      if (selected.scholarship_type) setSelectValue('scholarship_type', selected.scholarship_type);
      if (selected.sector_name) setSelectValue('sector_name', normalizeOfficialSector(selected.sector_name));
      if (selected.class_days) byId('class_days').value = selected.class_days;
      syncSheetDecorations();
      setLog(`Oferta cargada: ${selected.course_name}${selected.shift_name ? ` (${selected.shift_name})` : ''}.`);
      evaluateLiveQuotaUI();
    });

    // ========================================================================
    // CONSULTAS (SUPABASE O ALMACENAMIENTO LOCAL)
    // ========================================================================
    function getTotalShiftMetaForCatalogItem(item) {
      if (!item) return 0;
      const sum =
        (Number(item.meta_matutino) || 0) +
        (Number(item.meta_vespertino) || 0) +
        (Number(item.meta_sabatino) || 0) +
        (Number(item.meta_dominical) || 0);
      return sum > 0 ? sum : 0;
    }

    function getShiftMetaForCatalogItem(item, shiftLabel) {
      if (!item || !shiftLabel) return 0;
      if (typeof window.CLMCatalog?.getShiftMetaForItem === 'function') {
        return Number(window.CLMCatalog.getShiftMetaForItem(item, shiftLabel)) || 0;
      }
      const norm = String(shiftLabel)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();
      if (norm.includes('SAB') && norm.includes('DOM')) {
        return (Number(item.meta_sabatino) || 0) + (Number(item.meta_dominical) || 0);
      }
      if (norm.includes('SAB')) return Number(item.meta_sabatino) || 0;
      if (norm.includes('DOM')) return Number(item.meta_dominical) || 0;
      if (norm.includes('VESP')) return Number(item.meta_vespertino) || 0;
      if (norm.includes('MAT') || norm.includes('DIURN')) return Number(item.meta_matutino) || 0;
      return 0;
    }

    function hydrateOfferingsFromLocalCatalog() {
      if (!window.CLMCatalog?.readCatalog) return;
      // Mostrar solo cursos activos que ya tienen al menos una meta asignada en turnos
      const cat = window.CLMCatalog.readCatalog().filter(
        i => i.active !== false && getTotalShiftMetaForCatalogItem(i) > 0
      );
      const localOfferings = cat.map(item => ({
        id: item.id,
        capacity: Number(item.becas) || 40,
        training_type: '',
        modality: 'PRESENCIAL',
        class_group: '',
        start_date: item.fecha_inicio || '',
        schedule_time: item.horario || '',
        campus_classroom: DEFAULT_CAMPUS,
        scholarship_type: 'BECA NACIONAL',
        class_days: item.dias || '',
        course_name: item.curso,
        sector_name: window.CLMCatalog.resolveOfficialSector(item.indicador, item.sector),
        shift_name: item.turno || '',
      }));

      state.offerings = localOfferings;
      offeringSelect.replaceChildren();
      const blankOpt = document.createElement('option');
      blankOpt.value = '';
      blankOpt.textContent = '— Captura manual —';
      offeringSelect.append(blankOpt);

      const uniqueCourses = new Set();
      for (const off of state.offerings) {
        const opt = document.createElement('option');
        opt.value = off.id;
        opt.textContent = `${off.course_name}${off.shift_name ? ` · ${off.shift_name}` : ''} (${off.sector_name})`;
        offeringSelect.append(opt);
        if (off.course_name && !uniqueCourses.has(off.course_name)) {
          uniqueCourses.add(off.course_name);
        }
      }
      state.courseOptions = [...uniqueCourses];
    }

    async function loadOfferings() {
      if (state.mode !== 'supabase' || !state.supabase) {
        hydrateOfferingsFromLocalCatalog();
        return;
      }

      // Sincronizar catálogo oficial CLM y permisos especiales por matrícula desde Supabase
      try {
        const [catRes, epRes] = await Promise.all([
          state.supabase.from('clm_catalog_offerings').select('*').eq('active', true).order('indicador').order('curso'),
          state.supabase.from('enrollment_permissions').select('*').eq('active', true),
        ]);
        if (!catRes.error && Array.isArray(catRes.data) && catRes.data.length && window.CLMCatalog?.sanitizeItem && window.CLMCatalog?.writeCatalog) {
          const synced = catRes.data.map((row, idx) => window.CLMCatalog.sanitizeItem({
            id: row.external_id || row.id,
            indicador: row.indicador,
            sector: row.sector,
            curso: row.curso,
            meta_matutino: row.meta_matutino,
            meta_vespertino: row.meta_vespertino,
            meta_sabatino: row.meta_sabatino,
            meta_dominical: row.meta_dominical,
            meta_sab_matutino: row.meta_sab_matutino,
            meta_sab_vespertino: row.meta_sab_vespertino,
            meta_sab_todo: row.meta_sab_todo,
            meta_dom_matutino: row.meta_dom_matutino,
            meta_dom_vespertino: row.meta_dom_vespertino,
            meta_dom_todo: row.meta_dom_todo,
            extra_quota_limit: row.extra_quota_limit,
            becas: row.becas,
            turno: row.turno,
            dias: row.dias,
            fecha_inicio: row.fecha_inicio,
            horario: row.horario,
            active: row.active !== false,
            updated_at: row.updated_at,
          }, idx));
          window.CLMCatalog.writeCatalog(synced);
        }
        if (!epRes.error && Array.isArray(epRes.data) && window.CLMAuth?.writeEnrollmentPermissions) {
          window.CLMAuth.writeEnrollmentPermissions(epRes.data);
        }
      } catch {}

      const { data, error } = await state.supabase
        .from('academic_offerings')
        .select(`
          id, capacity, training_type, modality, class_group, start_date, schedule_time, campus_classroom, scholarship_type, class_days,
          courses(name, areas(sectors(name))),
          shifts(name)
        `)
        .eq('active', true);

      if (error || !data || !data.length) {
        hydrateOfferingsFromLocalCatalog();
        return;
      }
      state.offerings = data.map(item => ({
        id: item.id,
        capacity: Number(item.capacity) || 0,
        training_type: item.training_type || '',
        modality: item.modality || 'PRESENCIAL',
        class_group: item.class_group || '',
        start_date: item.start_date || '',
        schedule_time: item.schedule_time || '',
        campus_classroom: item.campus_classroom || DEFAULT_CAMPUS,
        scholarship_type: item.scholarship_type || 'BECA NACIONAL',
        class_days: item.class_days || '',
        course_name: item.courses?.name || '',
        sector_name: item.courses?.areas?.sectors?.name || '',
        shift_name: item.shifts?.name || '',
      })).filter(off => {
        const catItem = off.course_name ? window.CLMCatalog?.findCourseMatch?.(off.course_name) : null;
        if (catItem) {
          if (getTotalShiftMetaForCatalogItem(catItem) <= 0) return false;
          if (off.shift_name && getShiftMetaForCatalogItem(catItem, off.shift_name) <= 0) return false;
          return true;
        }
        return off.capacity > 0;
      });

      offeringSelect.replaceChildren();
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = state.offerings.length ? '— Seleccionar oferta CLM —' : '— Captura manual —';
      offeringSelect.append(emptyOpt);

      const uniqueCourses = new Set();
      for (const off of state.offerings) {
        const opt = document.createElement('option');
        opt.value = off.id;
        opt.textContent = `${off.course_name} · ${off.shift_name || 'Sin turno'}`;
        offeringSelect.append(opt);
        if (off.course_name && !uniqueCourses.has(off.course_name)) {
          uniqueCourses.add(off.course_name);
        }
      }
      state.courseOptions = [...uniqueCourses];
    }

    async function loadEnrollments() {
      const tbody = byId('enrollmentsTableBody');

      if (state.mode !== 'supabase' || !state.supabase) {
        const localList = readLocalEnrollments().sort(
          (a, b) => (Number(b.enrollment_number) || 0) - (Number(a.enrollment_number) || 0)
        );
        state.enrollments = localList;
        renderEnrollmentsList();
        evaluateLiveQuotaUI();
        return;
      }

      tbody.innerHTML = '<tr><td colspan="9" class="empty-state">Consultando Registro CLM 2027…</td></tr>';

      const ENROLLMENT_LIST_COLUMNS = [
        'enrollment_id', 'enrollment_number', 'enrollment_date', 'registered_at',
        'status', 'management_status', 'student_id',
        'first_name', 'second_name', 'last_name', 'second_last_name',
        'identity_number', 'specialty_course', 'shift_name', 'sector_name',
        'is_repeater', 'is_extra_quota', 'attending_staff_name', 'registered_by_email',
      ].join(',');

      const buildQuery = () =>
        state.supabase
          .from('enrollment_sheets_view')
          .select(ENROLLMENT_LIST_COLUMNS)
          .order('enrollment_number', { ascending: false });
      const { data, error } = window.CLMAuth?.fetchAllRows
        ? await window.CLMAuth.fetchAllRows(buildQuery)
        : await buildQuery();

      if (error) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty-state">No se pudo consultar enrollment_sheets_view. Aplique las migraciones 202612190001, 202612190002 y 202612190003 en Supabase.</td></tr>';
        return;
      }

      state.enrollments = data || [];
      renderEnrollmentsList();
      evaluateLiveQuotaUI();
    }

    async function fetchFullEnrollmentRow(row) {
      if (!row || state.mode !== 'supabase' || !state.supabase || !row.enrollment_id) return row;
      // Si ya tiene el registro completo (ej. observaciones/documentos), evitar otra llamada
      if (row.documents_presented !== undefined && row.birth_date !== undefined) return row;
      const { data, error } = await state.supabase
        .from('enrollment_sheets_view')
        .select('*')
        .eq('enrollment_id', row.enrollment_id)
        .maybeSingle();
      if (error || !data) return row;
      return data;
    }

    function renderEnrollmentsList() {
      const tbody = byId('enrollmentsTableBody');
      const term = byId('listSearch').value.trim().toLowerCase();
      const statusFilter = byId('listStatusFilter').value;
      const shiftFilter = byId('listShiftFilter').value;

      const filtered = state.enrollments.filter(item => {
        const fullName = [item.first_name, item.second_name, item.last_name, item.second_last_name]
          .filter(Boolean).join(' ').toLowerCase();
        const staff = `${item.attending_staff_name ?? ''} ${item.registered_by_email ?? ''}`.toLowerCase();
        const hay = `${formatEnrollmentNumber(item.enrollment_number)} ${item.enrollment_number ?? ''} ${fullName} ${item.identity_number ?? ''} ${item.specialty_course ?? ''} ${staff}`.toLowerCase();
        const matchesTerm = !term || hay.includes(term);
        const matchesStatus = !statusFilter || item.status === statusFilter;
        const matchesShift = !shiftFilter || normalizeText(item.shift_name) === normalizeText(shiftFilter);
        return matchesTerm && matchesStatus && matchesShift;
      });

      byId('statTotal').textContent = String(state.enrollments.length);
      byId('statActive').textContent = String(state.enrollments.filter(r => r.status === 'ACTIVA').length);
      byId('statCancelled').textContent = String(state.enrollments.filter(r => r.status === 'ANULADA').length);
      byId('statRepeaters').textContent = String(state.enrollments.filter(r => r.is_repeater && r.status === 'ACTIVA').length);
      byId('enrollmentsCount').textContent = `${filtered.length} de ${state.enrollments.length} matrículas`;

      tbody.replaceChildren();
      if (!filtered.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 9;
        td.className = 'empty-state';
        td.textContent = state.enrollments.length
          ? 'No hay matrículas que coincidan con los filtros.'
          : 'Aún no hay matrículas registradas.';
        tr.append(td);
        tbody.append(tr);
        return;
      }

      for (const row of filtered) {
        const tr = document.createElement('tr');
        const fullName = [row.first_name, row.second_name, row.last_name, row.second_last_name].filter(Boolean).join(' ');
        const addCell = text => {
          const td = document.createElement('td');
          td.textContent = text;
          tr.append(td);
          return td;
        };

        addCell(formatEnrollmentNumber(row.enrollment_number));
        addCell(formatDateTimeEs(row.registered_at) || formatDateEs(row.enrollment_date));
        addCell(fullName);
        addCell(row.identity_number || 'Sin identificación');
        addCell(row.specialty_course || '—');
        addCell(row.shift_name || '—');
        addCell(row.attending_staff_name || row.registered_by_email || '—');

        const statusTd = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `badge ${row.status === 'ACTIVA' ? 'active' : 'cancelled'}`;
        badge.textContent = row.status === 'ACTIVA' ? (row.management_status || 'MATRICULADO') : 'ANULADA';
        statusTd.append(badge);
        tr.append(statusTd);

        const actionsTd = document.createElement('td');
        const wrap = document.createElement('div');
        wrap.className = 'row-actions';

        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'row-btn';
        loadBtn.textContent = 'Cargar en ficha';
        loadBtn.addEventListener('click', async () => {
          loadBtn.disabled = true;
          const fullRow = await fetchFullEnrollmentRow(row);
          loadBtn.disabled = false;
          populateFullEnrollment(fullRow);
          closeRegistryModal();
          setLog(`Ficha N.° ${formatEnrollmentNumber(fullRow.enrollment_number)} cargada.`, 'success');
        });
        wrap.append(loadBtn);

        const printBtn = document.createElement('button');
        printBtn.type = 'button';
        printBtn.className = 'row-btn';
        printBtn.textContent = 'Imprimir';
        printBtn.addEventListener('click', async () => {
          printBtn.disabled = true;
          const fullRow = await fetchFullEnrollmentRow(row);
          printBtn.disabled = false;
          populateFullEnrollment(fullRow);
          closeRegistryModal();
          setTimeout(() => window.print(), 120);
        });
        wrap.append(printBtn);

        if (state.canWrite && row.status === 'ACTIVA') {
          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'row-btn danger';
          cancelBtn.textContent = 'Anular';
          cancelBtn.addEventListener('click', async () => {
            cancelBtn.disabled = true;
            const fullRow = await fetchFullEnrollmentRow(row);
            cancelBtn.disabled = false;
            closeRegistryModal();
            populateFullEnrollment(fullRow);
            openCancelModal();
          });
          wrap.append(cancelBtn);
        }

        actionsTd.append(wrap);
        tr.append(actionsTd);
        tbody.append(tr);
      }
    }

    // ========================================================================
    // ACCIONES DEL PANEL DERECHO + CONTROLES OPERATIVOS MULTIUSUARIO
    // ========================================================================
    function normalizeIdentityKey(val) {
      return normalizeText(val).replace(/[^A-Z0-9]/g, '');
    }

    function sheetHasUnsavedData() {
      if (state.currentEnrollment) return false;
      return ['first_name', 'last_name', 'identity_number', 'specialty_course']
        .some(id => (byId(id)?.value || '').trim() !== '');
    }

    const liveChannel = typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel('clm2027_live_sync')
      : null;

    if (liveChannel) {
      liveChannel.addEventListener('message', ev => {
        if (ev?.data?.type === 'CATALOG_UPDATED') {
          hydrateOfferingsFromLocalCatalog();
        }
        if (state.mode === 'local') {
          state.enrollments = readLocalEnrollments();
        }
        evaluateLiveQuotaUI();
      });
    }

    function notifyLiveChange(kind, code = '') {
      try {
        liveChannel?.postMessage({ type: kind, code, at: Date.now() });
      } catch {
        // ignore
      }
      window.CLMAuth?.renderGlobalQuotaAlert({
        enrollments: state.mode === 'supabase' ? state.enrollments : readLocalEnrollments(),
        offerings: state.offerings,
      });
    }

    let lastQuotaNotifKey = '';

    function evaluateLiveQuotaUI() {
      const alertBox = byId('sheetQuotaAlert');
      const sourceEnrollments = state.mode === 'supabase' ? state.enrollments : readLocalEnrollments();

      if (window.CLMAuth?.renderGlobalQuotaAlert) {
        window.CLMAuth.renderGlobalQuotaAlert({
          enrollments: sourceEnrollments,
          offerings: state.offerings,
        });
      }
      syncTechnicalCareerUI();

      if (alertBox) {
        alertBox.hidden = true;
        alertBox.textContent = '';
        alertBox.className = 'sheet-quota-alert no-print';
      }

      if (!window.CLMAuth?.evaluateCourseShiftQuotas) return { blocked: false };

      const course = (byId('specialty_course')?.value || '').trim();
      const shift = (byId('shift_name')?.value || '').trim();
      const sector = (byId('sector_name')?.value || '').trim();

      if (!course) {
        lastQuotaNotifKey = '';
        window.CLMNotif?.clearFormAlert?.('quota');
        updatePanelStatus();
        return { blocked: false };
      }

      const { checkQuota } = window.CLMAuth.evaluateCourseShiftQuotas({
        enrollments: sourceEnrollments,
        offerings: state.offerings,
      });
      const excludeId = state.currentEnrollment?.enrollment_id || null;
      const result = checkQuota(course, shift, sector, excludeId);
      const obsEl = byId('observations');
      const autoNotice = window.CLMAuth?.EXTRA_QUOTA_NOTICE || '';

      let notifTag = '✅ CUPOS DISPONIBLES';
      let notifLevel = 'ok';
      let notifIcon = '✅';
      let notifTitle = `${course}${shift ? ` (${shift})` : ''}`;

      if (result.blocked) {
        notifTag = '⛔ CUPO AGOTADO';
        notifLevel = 'danger';
        notifIcon = '⛔';
        btnSaveSheet.disabled = true;
        setLog(`⛔ ${result.message}`, 'error');
      } else if (result.isExtraQuota) {
        notifTag = '⚠️ CUPOS ADICIONALES';
        notifLevel = 'warning';
        notifIcon = '⚠️';
        // Agregar automáticamente el mensaje institucional en Observaciones (si es nueva ficha o aún no está)
        if (obsEl && autoNotice && !obsEl.value.includes('CUPO ADICIONAL (FUERA DE SISTEMA)')) {
          const prev = obsEl.value.trim();
          obsEl.value = prev ? `${autoNotice}\n${prev}` : autoNotice;
        }
        updatePanelStatus();
        setLog(`⚠️ ${result.message}`, 'warning');
      } else {
        // Si cambió a un turno con cupo regular antes de guardar, retirar solo el aviso autoinsertado
        if (!state.currentEnrollment && obsEl && autoNotice && obsEl.value.includes(autoNotice)) {
          obsEl.value = obsEl.value.replace(autoNotice, '').replace(/^\s+|\s+$/g, '');
        }
        updatePanelStatus();
      }

      const notifKey = `${course}||${shift}||${notifLevel}||${result.message}`;
      window.CLMNotif?.setFormAlert?.('quota', {
        id: `QUOTA||${course}||${shift}`,
        tag: notifTag,
        title: notifTitle,
        message: result.message,
        level: notifLevel,
      });
      if (notifKey !== lastQuotaNotifKey) {
        lastQuotaNotifKey = notifKey;
        window.CLMNotif?.push?.({
          id: `QUOTA||${course}||${shift}`,
          tag: notifTag,
          title: notifTitle,
          message: result.message,
          level: notifLevel,
          icon: notifIcon,
          showToast: true,
        });
      }
      return result;
    }

    function syncUserActiveSession(observation = '') {
      if (!state.profile || !window.CLMAuth) return;
      const cur = state.currentEnrollment;
      const mode = !cur ? 'NUEVO' : (cur.status === 'ANULADA' ? 'ANULADA' : 'EDITAR');
      const status = mode === 'EDITAR' ? 'EDITANDO' : 'ACTIVA';
      const code = cur?.enrollment_number ? formatEnrollmentNumber(cur.enrollment_number) : '';
      const obsText = observation || (code ? `Trabajando matrícula N.° ${code}` : 'Nueva ficha lista');

      window.CLMAuth.upsertActiveSession({
        profile: state.profile,
        sheetCode: panelSheetCode.textContent,
        enrollmentCode: code,
        mode,
        status,
        observation: obsText,
      });

      if (state.mode === 'supabase' && state.supabase && state.profile.id) {
        state.supabase
          .from('active_sessions')
          .upsert({
            user_id: state.profile.id,
            email: state.profile.email || '',
            full_name: state.profile.full_name || state.profile.email || '',
            role: state.profile.role || 'COLABORADOR',
            sheet_code: panelSheetCode.textContent || 'FICHA',
            enrollment_code: code || null,
            mode,
            status,
            last_activity_at: new Date().toISOString(),
            observation: obsText,
          }, { onConflict: 'user_id' })
          .then(() => {}, () => {});
      }
    }

    function checkDuplicateAndQuota(studentPayload, enrollmentPayload, excludeEnrollmentId = null) {
      const sourceEnrollments = state.mode === 'supabase' ? state.enrollments : readLocalEnrollments();
      const activeList = sourceEnrollments.filter(item =>
        (item.status || 'ACTIVA') === 'ACTIVA' &&
        (!excludeEnrollmentId || item.enrollment_id !== excludeEnrollmentId)
      );

      // 1. Evitar duplicado de la misma identificación en el mismo curso activo
      const idKey = normalizeIdentityKey(studentPayload.identity_number);
      const courseKey = normalizeText(enrollmentPayload.specialty_course);
      if (idKey && courseKey) {
        const duplicate = activeList.find(item =>
          normalizeIdentityKey(item.identity_number) === idKey &&
          normalizeText(item.specialty_course) === courseKey
        );
        if (duplicate) {
          const dupNo = formatEnrollmentNumber(duplicate.enrollment_number);
          return `La identificación ya está matriculada en "${enrollmentPayload.specialty_course}" (Matrícula N.° ${dupNo}). Use RECUPERAR para consultarla o modificarla.`;
        }
      }

      // 2. Bloquear cursos o turnos del catálogo que NO tienen meta asignada
      if (courseKey && window.CLMCatalog?.findCourseMatch) {
        const catItem = window.CLMCatalog.findCourseMatch(enrollmentPayload.specialty_course);
        if (catItem) {
          const totalMeta = getTotalShiftMetaForCatalogItem(catItem);
          if (totalMeta <= 0) {
            return `El curso "${enrollmentPayload.specialty_course}" no tiene metas asignadas en ningún turno. Asigne metas en el Dashboard de Cursos para habilitarlo.`;
          }
          if (enrollmentPayload.shift_name) {
            const shiftMeta = getShiftMetaForCatalogItem(catItem, enrollmentPayload.shift_name);
            if (shiftMeta <= 0) {
              return `El turno "${enrollmentPayload.shift_name}" no tiene meta asignada para "${enrollmentPayload.specialty_course}". Seleccione un turno habilitado.`;
            }
          }
        }
      }

      // 3. Validar cupo / Meta por Curso y Turno (motor global de alertas y bloqueo)
      if (courseKey && window.CLMAuth?.evaluateCourseShiftQuotas) {
        const { checkQuota } = window.CLMAuth.evaluateCourseShiftQuotas({
          enrollments: sourceEnrollments,
          offerings: state.offerings,
        });
        const quota = checkQuota(
          enrollmentPayload.specialty_course,
          enrollmentPayload.shift_name,
          enrollmentPayload.sector_name,
          excludeEnrollmentId
        );
        if (quota.blocked) {
          return quota.message;
        }
      }

      return null;
    }

    // Botón rápido: abrir consulta oficial de Código de Persona (CSE) en ventana flotante
    byId('btnLookupCse')?.addEventListener('click', () => {
      const names = [byId('first_name')?.value, byId('second_name')?.value].filter(v => String(v || '').trim()).join(' ').trim();
      const lasts = [byId('last_name')?.value, byId('second_last_name')?.value].filter(v => String(v || '').trim()).join(' ').trim();
      const full = `${names} ${lasts}`.trim();
      if (full && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(full).catch(() => {});
        setLog(`Se abrió el CSE en ventana nueva. Nombre copiado: ${full}`);
      } else {
        setLog('Se abrió la consulta oficial de Código de Persona del CSE.');
      }
      const w = 980;
      const h = 720;
      const left = Math.max(0, Math.round((window.screen.width - w) / 2));
      const top = Math.max(0, Math.round((window.screen.height - h) / 2));
      window.open(
        'https://www.cse.gob.ni/es/RegistroCivil/ConsultaCodigoPersona',
        'cse_consulta_persona',
        `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );
    });

    // 1. NUEVA FICHA
    btnNewSheet.addEventListener('click', () => {
      if (sheetHasUnsavedData()) {
        const ok = window.confirm(
          'La ficha actual tiene datos sin guardar.\n\n¿Desea limpiar la ficha e iniciar una nueva?'
        );
        if (!ok) return;
      }
      recoverQuery.value = '';
      resetToNewSheet(true);
      syncUserActiveSession('Nueva ficha — N.° se asigna al guardar');
      byId('first_name').focus();
    });

    // 2. GUARDAR / ACTUALIZAR
    function buildPayloads() {
      const model = readFormModel();
      const studentPayload = {
        id: model.student_id,
        person_code: model.person_code,
        identity_number: model.identity_number,
        identification_type: model.identification_type,
        first_name: model.first_name,
        second_name: model.second_name,
        last_name: model.last_name,
        second_last_name: model.second_last_name,
        birth_date: model.birth_date,
        birth_place: model.birth_place,
        nationality: model.nationality,
        sex: model.sex,
        marital_status: model.marital_status,
        ethnicity: model.ethnicity,
        language: model.language,
        disability_condition: model.disability_condition,
        home_department: model.home_department,
        home_municipality: model.home_municipality,
        district: model.district,
        community_neighborhood: model.community_neighborhood,
        residence_area: model.residence_area,
        address: model.address,
        home_phone: model.home_phone,
        phone: model.phone,
        email: model.email,
        academic_level: model.academic_level,
        profession_occupation: model.profession_occupation,
        is_working: model.is_working,
        household_members_count: model.household_members_count,
        emergency_contact_name: model.emergency_contact_name,
        emergency_contact_relationship: model.emergency_contact_relationship,
        emergency_contact_phone: model.emergency_contact_phone,
        emergency_contact_address: model.emergency_contact_address,
      };

      const enrollmentPayload = {
        offering_id: model.offering_id,
        enrollment_date: model.enrollment_date,
        training_type: model.training_type,
        specialty_course: model.specialty_course,
        modality: model.modality,
        shift_name: model.shift_name,
        class_group: model.class_group,
        course_start_date: model.course_start_date,
        schedule_time: model.schedule_time,
        campus_classroom: model.campus_classroom,
        scholarship_type: model.scholarship_type,
        classroom_location: model.classroom_location,
        is_repeater: model.is_repeater,
        sector_name: model.sector_name,
        class_days: model.class_days,
        is_technical_career_student: Boolean(model.is_technical_career_student),
        technical_career_name: model.technical_career_name || null,
        technical_career_group_code: model.technical_career_group_code || null,
        technical_career_shift: model.technical_career_shift || null,
        documents_presented: model.documents_presented,
        enrollment_channel: model.enrollment_channel,
        management_status: model.management_status,
        attending_staff_name: model.attending_staff_name,
        followup_contact_phone: model.followup_contact_phone,
        registered_by_email: model.registered_by_email,
        observations: model.observations,
      };
      return { studentPayload, enrollmentPayload };
    }

    function validateTechnicalCareerFields() {
      if (byId('is_technical_career_student')?.value !== 'SI') return null;
      const career = (byId('technical_career_name')?.value || '').trim();
      const groupCode = (byId('technical_career_group_code')?.value || '').trim().toUpperCase();
      if (!career) {
        byId('technical_career_name')?.focus();
        return 'Seleccione la Carrera Técnica que cursa el protagonista.';
      }
      if (!groupCode || !TECH_GROUP_CODE_REGEX.test(groupCode)) {
        byId('technical_career_group_code')?.focus();
        return 'Ingrese un código de grupo válido con el formato TG-XXXXX-02-2027 o TE-XXXXX-01-2027.';
      }
      return null;
    }

    function validateRequiredFields() {
      const required = [
        { id: 'first_name', label: 'PRIMER NOMBRE' },
        { id: 'last_name', label: 'PRIMER APELLIDO' },
        { id: 'specialty_course', label: 'ESPECIALIDAD / CURSO' },
      ];
      for (const item of required) {
        const el = byId(item.id);
        if (!el.value.trim()) {
          el.focus();
          setLog(`Complete el campo obligatorio: ${item.label}.`, 'warning');
          return false;
        }
      }
      const techErr = validateTechnicalCareerFields();
      if (techErr) {
        setLog(`⚠️ ${techErr}`, 'warning');
        return false;
      }
      syncTechnicalCareerObservation();
      return true;
    }

    async function saveNewEnrollment() {
      // Garantizar regla: responsable, firma y contacto de seguimiento actualizados antes de guardar
      if (state.profile?.full_name) {
        byId('attending_staff_name').value = state.profile.full_name;
        byId('registered_by_email').value = state.profile.email || '';
      }
      syncFollowupContactField();

      const techErrOnCreate = validateTechnicalCareerFields();
      if (techErrOnCreate) {
        setLog(`⚠️ ${techErrOnCreate}`, 'warning');
        return;
      }
      syncTechnicalCareerObservation();
      const { studentPayload, enrollmentPayload } = buildPayloads();
      const quotaOrDupError = checkDuplicateAndQuota(studentPayload, enrollmentPayload);
      if (quotaOrDupError) {
        setLog(`⛔ ${quotaOrDupError}`, 'error');
        evaluateLiveQuotaUI();
        return;
      }

      // Verificar si esta matrícula entra como CUPO ADICIONAL (fuera de sistema — no suma a la meta real)
      const liveQuotaState = evaluateLiveQuotaUI();
      const isExtraQuota = Boolean(liveQuotaState?.isExtraQuota);
      const autoNotice = window.CLMAuth?.EXTRA_QUOTA_NOTICE || '';
      if (isExtraQuota && autoNotice && !String(enrollmentPayload.observations || '').includes('CUPO ADICIONAL (FUERA DE SISTEMA)')) {
        const prevObs = String(enrollmentPayload.observations || '').trim();
        enrollmentPayload.observations = prevObs ? `${autoNotice}\n${prevObs}` : autoNotice;
        byId('observations').value = enrollmentPayload.observations;
      }
      enrollmentPayload.is_extra_quota = isExtraQuota;

      const actorName = getOfficialStaffFullName(state.profile?.full_name || enrollmentPayload.attending_staff_name, state.profile?.email) || 'Responsable de matrícula';
      enrollmentPayload.attending_staff_name = actorName;
      enrollmentPayload.registered_by_email = state.profile?.email || enrollmentPayload.registered_by_email || '';

      if (state.mode !== 'supabase' || !state.supabase || !navigator.onLine) {
        const newNumber = nextLocalEnrollmentNumber();
        const nowIso = new Date().toISOString();
        const localRecord = {
          ...studentPayload,
          ...enrollmentPayload,
          enrollment_id: (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : `local-${Date.now()}-${newNumber}`,
          student_id: studentPayload.id || ((typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : `stu-${Date.now()}`),
          enrollment_number: newNumber,
          status: 'ACTIVA',
          is_extra_quota: isExtraQuota,
          attending_staff_name: actorName,
          registered_by_email: enrollmentPayload.registered_by_email,
          created_by_email: state.profile?.email || enrollmentPayload.registered_by_email || '',
          created_at: nowIso,
          updated_by_email: state.profile?.email || enrollmentPayload.registered_by_email || '',
          registered_at: nowIso,
          updated_at: nowIso,
          cancelled_at: null,
          cancellation_reason: null,
          edit_history: [],
        };
        const all = readLocalEnrollments();
        all.unshift(localRecord);
        writeLocalEnrollments(all);
        if (!navigator.onLine) {
          window.CLMOffline?.enqueue({
            kind: 'CLM_CREATE',
            student: studentPayload,
            enrollment: { ...enrollmentPayload, enrollment_channel: enrollmentPayload.enrollment_channel || 'PRESENCIAL' },
          });
        }

        populateFullEnrollment(localRecord);
        window.CLMAuth?.logAuditEvent({
          actor: state.profile,
          action: isExtraQuota ? 'CREAR MATRÍCULA (CUPO ADICIONAL)' : 'CREAR MATRÍCULA',
          code: formatEnrollmentNumber(newNumber),
          detail: `${studentPayload.first_name} ${studentPayload.last_name} · ${enrollmentPayload.specialty_course} (${enrollmentPayload.shift_name || 'Sin turno'})${isExtraQuota ? ' [FUERA DE SISTEMA]' : ''}`,
        });
        syncUserActiveSession(`Guardada matrícula N.° ${formatEnrollmentNumber(newNumber)}${isExtraQuota ? ' (Cupo adicional)' : ''}`);
        notifyLiveChange('ENROLLMENT_CREATED', formatEnrollmentNumber(newNumber));
        setLog(
          `Matrícula N.° ${formatEnrollmentNumber(newNumber)} guardada${isExtraQuota ? ' en CUPO ADICIONAL (fuera de sistema)' : ''}.\nPor: ${actorName}\nFecha y hora: ${formatDateTimeEs(nowIso)}`,
          isExtraQuota ? 'warning' : 'success'
        );
        await loadEnrollments();
        return;
      }

      btnSaveSheet.disabled = true;
      setLog('Guardando matrícula en Supabase…');

      const { data: saved, error } = await state.supabase.rpc('register_enrollment_sheet', {
        p_student: studentPayload,
        p_enrollment: enrollmentPayload,
      });

      btnSaveSheet.disabled = false;
      if (error) {
        setLog(`Error al guardar: ${error.message}`, 'error');
        return;
      }

      const num = formatEnrollmentNumber(saved?.enrollment_number);
      byId('enrollment_number_display').value = num;
      if (saved?.student_id) byId('studentId').value = saved.student_id;

      const { data: fullRow } = await state.supabase
        .from('enrollment_sheets_view')
        .select('*')
        .eq('enrollment_id', saved.id)
        .maybeSingle();

      const savedTimestamp = fullRow?.registered_at || saved?.registered_at || new Date().toISOString();
      if (fullRow) {
        populateFullEnrollment(fullRow);
      } else {
        state.currentEnrollment = {
          enrollment_id: saved.id,
          enrollment_number: saved.enrollment_number,
          status: 'ACTIVA',
          attending_staff_name: actorName,
          registered_at: savedTimestamp,
        };
        syncSheetDecorations();
        updatePanelStatus();
      }

      window.CLMAuth?.logAuditEvent({
        actor: state.profile,
        action: 'CREAR MATRÍCULA',
        code: num,
        detail: `${studentPayload.first_name} ${studentPayload.last_name} · ${enrollmentPayload.specialty_course}`,
      });
      syncUserActiveSession(`Guardada matrícula N.° ${num}`);
      notifyLiveChange('ENROLLMENT_CREATED', num);

      setLog(
        `Matrícula N.° ${num} guardada.\nPor: ${actorName}\nFecha y hora: ${formatDateTimeEs(savedTimestamp)}`,
        'success'
      );
      await loadEnrollments();
    }

    // Modal motivo de actualización (EDICIÓN)
    const editReasonModal = byId('editReasonModal');
    const editReasonInput = byId('editReasonInput');
    const editReasonFeedback = byId('editReasonFeedback');

    function openEditReasonModal() {
      const cur = state.currentEnrollment;
      if (!cur) return;
      const permCheck = window.CLMAuth?.canUserOperateOnEnrollment(state.profile, cur, 'EDITAR');
      if (permCheck && !permCheck.allowed) {
        setLog(`⛔ ${permCheck.reason}`, 'error');
        return;
      }
      byId('editReasonSummary').textContent = `Actualizando Matrícula N.° ${formatEnrollmentNumber(cur.enrollment_number)} — ${byId('first_name').value} ${byId('last_name').value}`;
      editReasonInput.value = '';
      editReasonFeedback.hidden = true;
      editReasonModal.hidden = false;
      editReasonModal.setAttribute('aria-hidden', 'false');
      editReasonInput.focus();
    }

    function closeEditReasonModal() {
      editReasonModal.hidden = true;
      editReasonModal.setAttribute('aria-hidden', 'true');
    }

    byId('closeEditReasonModal').addEventListener('click', closeEditReasonModal);
    byId('dismissEditReason').addEventListener('click', closeEditReasonModal);
    editReasonModal.addEventListener('click', e => { if (e.target === editReasonModal) closeEditReasonModal(); });

    byId('editReasonForm').addEventListener('submit', async event => {
      event.preventDefault();
      const reason = editReasonInput.value.trim();
      if (reason.length < 5) {
        editReasonFeedback.textContent = 'Ingrese un motivo de al menos 5 caracteres.';
        editReasonFeedback.hidden = false;
        return;
      }
      const techErrOnEdit = validateTechnicalCareerFields();
      if (techErrOnEdit) {
        editReasonFeedback.textContent = techErrOnEdit;
        editReasonFeedback.hidden = false;
        return;
      }
      syncTechnicalCareerObservation();
      const { studentPayload, enrollmentPayload } = buildPayloads();
      const quotaErrOnEdit = checkDuplicateAndQuota(
        studentPayload,
        enrollmentPayload,
        state.currentEnrollment?.enrollment_id || null
      );
      if (quotaErrOnEdit) {
        editReasonFeedback.textContent = quotaErrOnEdit;
        editReasonFeedback.hidden = false;
        return;
      }

      if (state.mode !== 'supabase' || !state.supabase || !navigator.onLine) {
        const all = readLocalEnrollments();
        const idx = all.findIndex(r => r.enrollment_id === state.currentEnrollment.enrollment_id);
        if (idx === -1) {
          editReasonFeedback.textContent = 'No se encontró la matrícula activa en almacenamiento local.';
          editReasonFeedback.hidden = false;
          return;
        }
        const existing = all[idx];
        const updatedLocal = {
          ...existing,
          ...studentPayload,
          ...enrollmentPayload,
          enrollment_id: existing.enrollment_id,
          enrollment_number: existing.enrollment_number,
          status: existing.status,
          created_by_email: existing.created_by_email || existing.registered_by_email || '',
          created_at: existing.created_at || existing.registered_at || new Date().toISOString(),
          updated_by_email: state.profile?.email || existing.updated_by_email || existing.registered_by_email || '',
          updated_at: new Date().toISOString(),
          edit_history: [
            ...(existing.edit_history || []),
            {
              at: new Date().toISOString(),
              by: state.profile?.full_name || state.profile?.email || 'Local',
              reason,
            },
          ],
        };
        all[idx] = updatedLocal;
        writeLocalEnrollments(all);
        if (!navigator.onLine) {
          window.CLMOffline?.enqueue({
            kind: 'CLM_UPDATE',
            enrollment_id: existing.enrollment_id,
            student: studentPayload,
            enrollment: enrollmentPayload,
            reason,
          });
        }
        closeEditReasonModal();
        populateFullEnrollment(updatedLocal);
        window.CLMAuth?.logAuditEvent({
          actor: state.profile,
          action: 'EDITAR MATRÍCULA',
          code: formatEnrollmentNumber(updatedLocal.enrollment_number),
          detail: `Motivo: ${reason}`,
        });
        syncUserActiveSession(`Actualizada matrícula N.° ${formatEnrollmentNumber(updatedLocal.enrollment_number)}`);
        notifyLiveChange('ENROLLMENT_UPDATED', formatEnrollmentNumber(updatedLocal.enrollment_number));
        setLog(`Matrícula N.° ${formatEnrollmentNumber(updatedLocal.enrollment_number)} actualizada con auditoría.`, 'success');
        await loadEnrollments();
        return;
      }

      const confirmBtn = byId('confirmEditReason');
      confirmBtn.disabled = true;

      const { data: updated, error } = await state.supabase.rpc('update_enrollment_sheet', {
        p_enrollment_id: state.currentEnrollment.enrollment_id,
        p_student: studentPayload,
        p_enrollment: enrollmentPayload,
        p_reason: reason,
      });
      confirmBtn.disabled = false;

      if (error) {
        editReasonFeedback.textContent = `No se pudo actualizar: ${error.message}`;
        editReasonFeedback.hidden = false;
        return;
      }

      closeEditReasonModal();
      const { data: fullRow } = await state.supabase
        .from('enrollment_sheets_view')
        .select('*')
        .eq('enrollment_id', updated.id)
        .maybeSingle();

      if (fullRow) populateFullEnrollment(fullRow);
      notifyLiveChange('ENROLLMENT_UPDATED', formatEnrollmentNumber(updated.enrollment_number));
      setLog(`Matrícula N.° ${formatEnrollmentNumber(updated.enrollment_number)} actualizada con auditoría.`, 'success');
      await loadEnrollments();
    });

    btnSaveSheet.addEventListener('click', async () => {
      if (!state.profile) {
        window.location.replace('login.html');
        return;
      }
      if (!state.canWrite) {
        setLog('Su rol es de solo lectura (Auditor); no puede registrar, editar ni anular matrículas.', 'error');
        return;
      }
      if (!validateRequiredFields()) return;

      if (normalizeText(byId('shift_name').value) === 'SABADO Y DOMINGO'
          && normalizeOfficialSector(byId('sector_name').value) !== 'ARTE Y CULTURA') {
        setLog('El turno Sábado y domingo está reservado para cursos del indicador Arte y Cultura.', 'error');
        return;
      }

      if (state.currentEnrollment?.enrollment_id) {
        openEditReasonModal();
      } else {
        await saveNewEnrollment();
      }
    });

    // 3. RECUPERAR (por N.° matrícula, cédula o nombre)
    async function handleRecover() {
      const raw = recoverQuery.value.trim();
      if (!raw) {
        recoverQuery.focus();
        setLog('Escriba un N.° de matrícula (ej. 01) o número de cédula para recuperar.', 'warning');
        return;
      }

      const cleanedNum = raw.replace(/^#/, '');

      if (state.mode !== 'supabase' || !state.supabase || !navigator.onLine) {
        const all = readLocalEnrollments();
        const normRaw = normalizeText(raw);
        let found = null;
        if (/^\d+$/.test(cleanedNum)) {
          found = all.find(r => Number(r.enrollment_number) === Number(cleanedNum)) || null;
        }
        if (!found) {
          found = all.find(r => normalizeText(r.identity_number) === normRaw) || null;
        }
        if (!found) {
          found = all.find(r => {
            const full = [r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' ');
            return normalizeText(full).includes(normRaw);
          }) || null;
        }

        if (found) {
          const foundCode = formatEnrollmentNumber(found.enrollment_number);
          const lockHolder = window.CLMAuth?.findSessionLockOnCode(foundCode, state.profile?.email);
          if (lockHolder && found.status === 'ACTIVA') {
            setLog(
              `La matrícula N.° ${foundCode} está siendo trabajada actualmente por ${lockHolder.full_name} (última actividad: ${formatDateTimeEs(lockHolder.last_activity_at)}).`,
              'warning'
            );
            return;
          }
          populateFullEnrollment(found);
          syncUserActiveSession(`Editando matrícula N.° ${foundCode}`);
          setLog(
            `Matrícula N.° ${foundCode} recuperada (${found.first_name} ${found.last_name}). Reservada para su edición.`,
            'success'
          );
        } else {
          setLog(`No se encontró ninguna matrícula con "${raw}".`, 'warning');
        }
        return;
      }

      btnRecoverSheet.disabled = true;
      setLog(`Buscando "${raw}"…`);

      let foundEnrollment = null;

      if (/^\d+$/.test(cleanedNum)) {
        const { data } = await state.supabase
          .from('enrollment_sheets_view')
          .select('*')
          .eq('enrollment_number', Number(cleanedNum))
          .maybeSingle();
        foundEnrollment = data;
      }

      if (!foundEnrollment) {
        const { data } = await state.supabase
          .from('enrollment_sheets_view')
          .select('*')
          .ilike('identity_number', raw)
          .order('enrollment_number', { ascending: false })
          .limit(1);
        if (data && data.length) foundEnrollment = data[0];
      }

      if (foundEnrollment) {
        btnRecoverSheet.disabled = false;
        const foundCode = formatEnrollmentNumber(foundEnrollment.enrollment_number);
        const lockHolder = window.CLMAuth?.findSessionLockOnCode(foundCode, state.profile?.email);
        if (lockHolder && foundEnrollment.status === 'ACTIVA') {
          setLog(
            `La matrícula N.° ${foundCode} está siendo trabajada actualmente por ${lockHolder.full_name} (última actividad: ${formatDateTimeEs(lockHolder.last_activity_at)}).`,
            'warning'
          );
          return;
        }
        populateFullEnrollment(foundEnrollment);
        syncUserActiveSession(`Editando matrícula N.° ${foundCode}`);
        setLog(
          `Matrícula N.° ${foundCode} recuperada (${foundEnrollment.first_name} ${foundEnrollment.last_name}).`,
          'success'
        );
        return;
      }

      const { data: student } = await state.supabase
        .from('students')
        .select('*')
        .ilike('identity_number', raw)
        .maybeSingle();

      btnRecoverSheet.disabled = false;
      if (student) {
        resetToNewSheet(false);
        populateStudentFields(student);
        syncSheetDecorations();
        setLog(`Protagonista encontrado (${student.first_name} ${student.last_name}). Sin matrícula previa; listo para nueva ficha.`, 'success');
      } else {
        setLog(`No se encontró matrícula ni protagonista con "${raw}".`, 'warning');
      }
    }

    btnRecoverSheet.addEventListener('click', handleRecover);
    recoverQuery.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleRecover();
      }
    });

    // 4. ANULAR MATRÍCULA
    const cancelModal = byId('cancelModal');
    const cancelReason = byId('cancelReason');
    const cancelFeedback = byId('cancelFeedback');

    function openCancelModal() {
      const cur = state.currentEnrollment;
      if (!cur || cur.status !== 'ACTIVA') return;
      const permCheck = window.CLMAuth?.canUserOperateOnEnrollment(state.profile, cur, 'ANULAR');
      if (permCheck && !permCheck.allowed) {
        setLog(`⛔ ${permCheck.reason}`, 'error');
        return;
      }
      const fullName = [cur.first_name, cur.second_name, cur.last_name, cur.second_last_name].filter(Boolean).join(' ');
      byId('cancelSummary').textContent = `Matrícula N.° ${formatEnrollmentNumber(cur.enrollment_number)} · ${fullName} · ${cur.specialty_course || 'Sin curso'}`;
      cancelReason.value = '';
      cancelFeedback.hidden = true;
      cancelModal.hidden = false;
      cancelModal.setAttribute('aria-hidden', 'false');
      cancelReason.focus();
    }

    function closeCancelModal() {
      cancelModal.hidden = true;
      cancelModal.setAttribute('aria-hidden', 'true');
    }

    btnCancelEnrollment.addEventListener('click', openCancelModal);
    byId('closeCancelModal').addEventListener('click', closeCancelModal);
    byId('btnDismissCancel').addEventListener('click', closeCancelModal);
    cancelModal.addEventListener('click', e => { if (e.target === cancelModal) closeCancelModal(); });

    byId('cancelForm').addEventListener('submit', async event => {
      event.preventDefault();
      if (!state.currentEnrollment) return;
      const reason = cancelReason.value.trim();
      if (reason.length < 5) {
        cancelFeedback.textContent = 'El motivo de anulación debe tener al menos 5 caracteres.';
        cancelFeedback.hidden = false;
        return;
      }

      if (state.mode !== 'supabase' || !state.supabase) {
        const all = readLocalEnrollments();
        const idx = all.findIndex(r => r.enrollment_id === state.currentEnrollment.enrollment_id);
        if (idx === -1) {
          cancelFeedback.textContent = 'No se encontró la matrícula activa para anular.';
          cancelFeedback.hidden = false;
          return;
        }
        const cancelledLocal = {
          ...all[idx],
          status: 'ANULADA',
          management_status: 'ANULADO',
          cancellation_reason: reason,
          cancelled_at: new Date().toISOString(),
          cancelled_by_name: state.profile?.full_name || 'Local',
          updated_at: new Date().toISOString(),
        };
        all[idx] = cancelledLocal;
        writeLocalEnrollments(all);
        if (!navigator.onLine) {
          window.CLMOffline?.enqueue({
            kind: 'CLM_CANCEL',
            enrollment_id: cancelledLocal.enrollment_id,
            reason,
          });
        }
        closeCancelModal();
        populateFullEnrollment(cancelledLocal);
        window.CLMAuth?.logAuditEvent({
          actor: state.profile,
          action: 'ANULAR MATRÍCULA',
          code: formatEnrollmentNumber(cancelledLocal.enrollment_number),
          detail: `Motivo: ${reason}`,
        });
        syncUserActiveSession(`Anulada matrícula N.° ${formatEnrollmentNumber(cancelledLocal.enrollment_number)}`);
        notifyLiveChange('ENROLLMENT_CANCELLED', formatEnrollmentNumber(cancelledLocal.enrollment_number));
        setLog(`Matrícula N.° ${formatEnrollmentNumber(cancelledLocal.enrollment_number)} anulada correctamente.`, 'warning');
        await loadEnrollments();
        return;
      }

      const btn = byId('btnConfirmCancel');
      btn.disabled = true;
      const { data: cancelled, error } = await state.supabase.rpc('cancel_enrollment', {
        p_enrollment_id: state.currentEnrollment.enrollment_id,
        p_reason: reason,
      });
      btn.disabled = false;

      if (error) {
        cancelFeedback.textContent = `No se pudo anular: ${error.message}`;
        cancelFeedback.hidden = false;
        return;
      }

      closeCancelModal();
      const { data: fullRow } = await state.supabase
        .from('enrollment_sheets_view')
        .select('*')
        .eq('enrollment_id', cancelled.id)
        .maybeSingle();

      if (fullRow) populateFullEnrollment(fullRow);
      notifyLiveChange('ENROLLMENT_CANCELLED', formatEnrollmentNumber(cancelled.enrollment_number));
      setLog(`Matrícula N.° ${formatEnrollmentNumber(cancelled.enrollment_number)} anulada correctamente.`, 'warning');
      await loadEnrollments();
    });

    // 5. REGISTRO CLM 2027 → ABRE LA BASE DE DATOS OFICIAL DE ESTUDIANTES (56 COLUMNAS)
    const registryModal = byId('registryModal');

    function closeRegistryModal() {
      if (!registryModal) return;
      registryModal.hidden = true;
      registryModal.setAttribute('aria-hidden', 'true');
    }

    btnOpenRegistry.addEventListener('click', () => {
      window.location.href = 'estudiantes.html';
    });
    byId('closeRegistryModal')?.addEventListener('click', closeRegistryModal);
    registryModal?.addEventListener('click', e => { if (e.target === registryModal) closeRegistryModal(); });
    byId('listSearch')?.addEventListener('input', renderEnrollmentsList);
    byId('listStatusFilter')?.addEventListener('change', renderEnrollmentsList);
    byId('listShiftFilter')?.addEventListener('change', renderEnrollmentsList);
    byId('btnRefreshList')?.addEventListener('click', loadEnrollments);

    // 6. IMPRIMIR CARTA
    window.addEventListener('beforeprint', () => {
      syncSheetDecorations();
      syncSheetAuditFooter(true);
    });

    window.addEventListener('afterprint', () => {
      syncSheetAuditFooter(false);
    });

    btnPrintSheet.addEventListener('click', async () => {
      // Si es una ficha nueva sin guardar, guardarla primero automáticamente en su registro CLM
      if (!state.currentEnrollment) {
        btnPrintSheet.disabled = true;
        setLog('Guardando matrícula antes de imprimir…');
        try {
          await saveNewEnrollment();
        } finally {
          btnPrintSheet.disabled = false;
        }
        if (!state.currentEnrollment) return; // Si falló validación o cupo, no imprimir
      }
      syncSheetDecorations();
      syncSheetAuditFooter(true);
      setLog('Preparando impresión tamaño Carta…');
      setTimeout(() => window.print(), 120);
    });

    // 7. FINALIZAR MI SESIÓN
    btnEndSession.addEventListener('click', async () => {
      window.CLMAuth?.releaseActiveSession(state.profile?.email, 'Sesión finalizada manualmente');
      window.CLMAuth?.logAuditEvent({
        actor: state.profile,
        action: 'FINALIZAR SESIÓN',
        detail: `Hoja ${panelSheetCode.textContent}`,
      });
      if (state.mode === 'supabase' && state.supabase) {
        if (state.profile?.id) {
          try {
            await state.supabase
              .from('active_sessions')
              .update({
                status: 'FINALIZADA',
                enrollment_code: null,
                last_activity_at: new Date().toISOString(),
                observation: 'Sesión finalizada manualmente',
              })
              .eq('user_id', state.profile.id);
          } catch {}
        }
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('index.html');
    });

    // ========================================================================
    // INICIALIZACIÓN DE SESIÓN (SIEMPRE DESDE LOGIN.HTML — SIN POPUP EXTRA)
    // ========================================================================
    resetToNewSheet(false);

    function applyAuthenticatedProfile(profile, modeLabel, isConnected) {
      const perms = window.CLMAuth
        ? window.CLMAuth.getPermissions(profile)
        : {
            nav: ['inicio', 'matriculas'],
            registerEnrollments: ['SUPERADMINISTRADOR', 'ADMINISTRADOR', 'COLABORADOR'].includes(profile.role),
            manageUsers: ['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(profile.role),
          };

      if (Array.isArray(perms.nav) && !perms.nav.includes('matriculas')) {
        window.location.replace('panel.html');
        return;
      }

      state.connected = isConnected;
      state.canWrite = Boolean(perms.registerEnrollments);

      connPill.textContent = modeLabel;
      if (isConnected) connPill.classList.add('connected');
      applyActiveUserUI(profile);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });

      const usersLink = byId('usersNavLink');
      if (usersLink) usersLink.hidden = !perms.manageUsers;

      const permsLink = byId('permsNavLink');
      if (permsLink) permsLink.hidden = !perms.manageUsers;

      const auditLink = byId('auditNavLink');
      if (auditLink) auditLink.hidden = !perms.viewAudit;

      const coursesLink = byId('coursesNavLink');
      if (coursesLink) coursesLink.hidden = !perms.manageCatalog;

      const reportsLink = byId('reportsNavLink');
      if (reportsLink) reportsLink.hidden = !perms.generateReports;

      updatePanelStatus();
      syncUserActiveSession('Sesión abierta en ficha de matrícula');
      setLog(
        state.canWrite
          ? `Sesión activa como ${profile.full_name} (${profile.role}).`
          : `Sesión activa como ${profile.full_name} (AUDITOR — solo consulta e impresión).`
      );
    }

    bootSessionFn = async function bootSession() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;

      if (!navigator.onLine) {
        if (sessionBootedMode === 'local') return;
        sessionBootedMode = 'local';
        state.mode = 'local';
        state.supabase = null;
        const activeLocalUser = window.CLMAuth?.readLocalSession();
        if (!activeLocalUser) {
          window.location.replace('login.html');
          return;
        }
        applyAuthenticatedProfile(activeLocalUser, '● Modo local sin internet', false);
        await Promise.all([loadOfferings(), loadEnrollments()]);
        return;
      }

      if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (sessionBootedMode === 'supabase') return;
        sessionBootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;

        const session = await bridge.requireSession();
        if (!session) return;

        const { data: profile, error: profileError } = await state.supabase
          .from('profiles')
          .select('id,full_name,email,role,active')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profileError || !profile || !profile.active) {
          await state.supabase.auth.signOut();
          window.location.replace('login.html');
          return;
        }

        await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, profile);
        applyAuthenticatedProfile(profile, '● Conectado', true);

        state.supabase.auth.onAuthStateChange(event => {
          if (event === 'SIGNED_OUT') {
            window.location.replace('login.html');
          }
        });

        await Promise.all([loadOfferings(), loadEnrollments()]);
        const loadParamSupa = new URLSearchParams(window.location.search).get('cargar');
        if (loadParamSupa) {
          recoverQuery.value = loadParamSupa;
          await handleRecover();
        }
        return;
      }

      if (sessionBootedMode === 'local') return;
      sessionBootedMode = 'local';
      state.mode = 'local';

      const activeLocalUser = window.CLMAuth?.readLocalSession();
      if (!activeLocalUser) {
        window.location.replace('login.html');
        return;
      }

      applyAuthenticatedProfile(activeLocalUser, '● Sesión activa', false);
      hydrateOfferingsFromLocalCatalog();
      await loadEnrollments();
      const loadParamLocal = new URLSearchParams(window.location.search).get('cargar');
      if (loadParamLocal) {
        recoverQuery.value = loadParamLocal;
        await handleRecover();
      }
    };

    bootSessionFn();
  }

  window.__CLM_BOOT_MATRICULAS__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initMatriculasApp, { once: true });
    } else {
      initMatriculasApp();
      if (bootSessionFn) bootSessionFn();
    }
  };

  const fallbackInitMatriculas = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initMatriculasApp();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitMatriculas), { once: true });
  } else {
    queueMicrotask(fallbackInitMatriculas);
  }
})();
