(function () {
  if (window.__PREMATRICULAS_TECH_CORE__) return;
  window.__PREMATRICULAS_TECH_CORE__ = true;
  const LOCAL_ROWS_KEY = 'technical_pre_enrollments_local_v1';
  const LOCAL_AUDIT_KEY = 'technical_pre_enrollment_audit_local_v1';
  const TECH_OFFER_CATALOG_KEY = 'technical_career_offer_catalog_v1';
  const CHANNEL_NAME = 'technical_pre_enrollments_live_v1';
  const DEFAULT_CAMPUS = 'CENTRO CULTURAL Y POLITÉCNICO JOSÉ CORONEL URTECHO ¡NO VOLVERÁ EL PASADO!';
  const DEFAULT_PROVISIONAL_NOTE = 'IMPORTANTE: La pre-matrícula registra el interés del protagonista y constituye una reserva provisional de cupo. La matrícula definitiva está sujeta a disponibilidad, apertura del grupo y cumplimiento de los requisitos establecidos por el centro. El protagonista deberá presentarse en la fecha indicada para formalizar su matrícula; de no hacerlo, la reserva quedará sin efecto y el cupo podrá asignarse a otra persona. Conserve esta ficha en buen estado y preséntela como comprobante. En caso de pérdida o deterioro, solicite al centro la verificación de su registro.';

  const TECHNICAL_OFFER = {
    'COMERCIO Y SERVICIO': {
      'TÉCNICO GENERAL': [
        'TÉCNICO GENERAL EN COMPUTACIÓN',
        'TÉCNICO GENERAL EN ADMINISTRACIÓN',
        'TÉCNICO GENERAL EN CONTABILIDAD',
        'TÉCNICO GENERAL EN RECURSOS HUMANOS',
        'TÉCNICO GENERAL EN GESTIÓN ADUANERAS',
      ],
      'TÉCNICO ESPECIALISTA': [
        'TÉCNICO ESPECIALISTA EN MARKETING Y PUBLICIDAD',
        'TÉCNICO ESPECIALISTA EN DISEÑO GRÁFICO',
        'TÉCNICO ESPECIALISTA EN PROGRAMACIÓN',
        'TÉCNICO ESPECIALISTA EN BANCA Y FINANZAS',
      ],
    },
    'INDUSTRIA Y CONSTRUCCIÓN': {
      'TÉCNICO GENERAL': [
        'TÉCNICO GENERAL EN CORTE Y SOLDADURA',
        'TÉCNICO GENERAL EN ELECTRICIDAD INDUSTRIAL',
        'TÉCNICO GENERAL EN MOTOCICLETA',
        'TÉCNICO GENERAL EN MAESTRO DE OBRA VERTICALES',
        'TÉCNICO GENERAL EN TOPOGRAFÍA',
        'TÉCNICO GENERAL EN DISEÑO, CORTE Y CONFECCIÓN',
      ],
      'TÉCNICO ESPECIALISTA': ['TÉCNICO ESPECIALISTA EN DIBUJO ARQUITECTÓNICO'],
    },
  };

  const SHIFT_SCHEDULES = {
    MATUTINO: '7:00 AM - 12:30 PM',
    VESPERTINO: '12:30 PM - 6:00 PM',
    'SÁBADO': '7:30 AM - 4:15 PM',
    DOMINGO: '7:30 AM - 4:15 PM',
  };

  const SHIFT_CLASS_DAYS = {
    MATUTINO: 'LUNES A VIERNES',
    VESPERTINO: 'LUNES A VIERNES',
    'SÁBADO': 'SÁBADO',
    DOMINGO: 'DOMINGO',
  };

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

  const FIELD_IDS = [
    'application_date', 'first_name', 'second_name', 'last_name', 'second_last_name',
    'identification_type', 'identity_number', 'birth_date', 'birth_place',
    'nationality', 'sex', 'marital_status', 'ethnicity', 'language', 'disability_condition',
    'home_department', 'home_municipality', 'district', 'community_neighborhood',
    'residence_area', 'address', 'home_phone', 'phone', 'email', 'academic_level',
    'profession_occupation', 'is_working', 'household_members_count',
    'emergency_contact_name', 'emergency_contact_relationship', 'emergency_contact_phone', 'emergency_contact_address',
    'training_type', 'specialty_course', 'technical_sector', 'modality', 'shift_name',
    'class_group', 'tentative_start_date', 'preferred_schedule', 'campus_classroom',
    'scholarship_type', 'classroom_location', 'class_days',
    'enrollment_channel', 'followup_contact_phone', 'observations',
  ];

  let state = {
    bridge: null,
    mode: 'local',
    dashMode: 'matricula',
    profile: null,
    permissions: null,
    rows: [],
    auditRows: [],
    current: null,
    pendingEdit: null,
    initialized: false,
    channel: null,
  };

  const getTechPageMode = () => (document.body?.dataset?.techMode === 'prematricula' ? 'prematricula' : 'matricula');

  const byId = id => document.getElementById(id);
  const localDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const clean = value => String(value ?? '').trim();
  const normalize = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const normalizeUpper = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const normalizeIdentity = value => normalize(value).replace(/[^a-z0-9]/g, '');
  const yearNow = () => window.CLMYear?.academicYear?.() || new Date().getFullYear();

  const DEPT_BY_NORMALIZED = new Map(NICARAGUA_DEPARTMENTS.map(d => [normalizeUpper(d), d]));
  const DEPT_BY_MUNICIPALITY = new Map();
  for (const [dept, municipalities] of Object.entries(NICARAGUA_DEPARTMENTS_MUNICIPALITIES)) {
    for (const mun of municipalities) {
      const norm = normalizeUpper(mun);
      if (!DEPT_BY_MUNICIPALITY.has(norm)) DEPT_BY_MUNICIPALITY.set(norm, dept);
    }
  }

  function resolveDepartmentKey(rawDepartment) {
    const norm = normalizeUpper(rawDepartment);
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
    const norm = normalizeUpper(rawMunicipality);
    if (!norm) return null;
    return DEPT_BY_MUNICIPALITY.get(norm) || null;
  }

  function formatDateEs(isoDate) {
    if (!isoDate) return '';
    const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(isoDate);
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function formatDateTimeEs(isoDateTime) {
    if (!isoDateTime) return '';
    const d = new Date(isoDateTime);
    if (Number.isNaN(d.getTime())) return String(isoDateTime);
    return new Intl.DateTimeFormat('es-NI', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(d);
  }

  function resolveOfficialName(profile) {
    const full = window.CLMAuth?.resolveFullNameByIdentity
      ? window.CLMAuth.resolveFullNameByIdentity(profile?.full_name, profile?.email)
      : clean(profile?.full_name);
    return full || clean(profile?.full_name) || clean(profile?.email) || 'Usuario';
  }

  function makePreSheetCode(profile) {
    if (window.CLMAuth?.getUserSheetCode) {
      return window.CLMAuth.getUserSheetCode(profile);
    }
    const raw = normalizeUpper(resolveOfficialName(profile))
      .replace(/[^A-Z0-9 ]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 18) || 'USUARIO';
    const seed = profile?.email
      ? `EMAIL:${String(profile.email).trim().toLowerCase()}`
      : (profile?.id ? `ID:${String(profile.id).trim().toLowerCase()}` : `NAME:${raw}`);
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
    return `CAPTURA - ${raw} - ${hex}`;
  }

  function syncPreActiveSession(observation = '') {
    if (!state.profile || !window.CLMAuth) return;
    const cur = state.current;
    const mode = !cur ? 'NUEVO' : (cur.status === 'ANULADA' ? 'ANULADA' : 'EDITAR');
    const status = mode === 'EDITAR' ? 'EDITANDO' : 'ACTIVA';
    const code = cur?.sequence_number ? formatCode(cur) : '';
    const sheetCode = makePreSheetCode(state.profile);
    const obsText = observation || (code ? `Prematrícula Técnica · ${code}` : 'Prematrícula Técnica · Nueva ficha');

    window.CLMAuth.upsertActiveSession({
      profile: state.profile,
      sheetCode,
      enrollmentCode: code,
      mode,
      status,
      observation: obsText,
    });

    if (state.mode === 'supabase' && state.bridge?.supabase && state.profile.id) {
      state.bridge.supabase
        .from('active_sessions')
        .upsert({
          user_id: state.profile.id,
          email: state.profile.email || '',
          full_name: resolveOfficialName(state.profile),
          role: state.profile.role || 'COLABORADOR',
          sheet_code: sheetCode,
          enrollment_code: code || null,
          mode,
          status,
          last_activity_at: new Date().toISOString(),
          observation: obsText,
        }, { onConflict: 'user_id' })
        .then(() => {}, () => {});
    }
  }

  const formatCode = row => row?.sequence_number
    ? `PM-${row.academic_year}-${String(row.sequence_number).padStart(4, '0')}`
    : 'SE ASIGNA AL GUARDAR';
  const fullName = row => [row.first_name, row.second_name, row.last_name, row.second_last_name].filter(Boolean).join(' ');
  const statusLabel = status => ({
    PRE_MATRICULADO: 'PRE-MATRÍCULA',
    CONFIRMADA: 'MATRÍCULA TÉCNICA',
    NO_CONTINUA: 'NO CONTINÚA',
    ANULADA: 'ANULADA',
  })[status] || status || 'PRE-MATRÍCULA';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));

  function feedback(message, kind = '') {
    const el = byId('preFeedback');
    if (!el) return;
    el.textContent = message;
    if (document.body.classList.contains('pre-sheet-mode')) {
      el.className = `panel-log-box${kind ? ` is-${kind}` : ''}`;
    } else {
      el.className = `pre-feedback${kind ? ` is-${kind}` : ''}`;
    }
  }

  function setMode(mode) {
    if (byId('prePanelState')) byId('prePanelState').textContent = mode;
    if (byId('preModePill')) {
      byId('preModePill').textContent = mode === 'NUEVO' ? 'NUEVA FICHA · NÚMERO AL GUARDAR' : mode;
    }
  }

  function autoSizeObservations() {
    const el = byId('observations');
    if (!el || !document.body.classList.contains('pre-sheet-mode')) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(118, el.scrollHeight + 4)}px`;
  }

  function syncFollowupContactPhone() {
    const followup = byId('followup_contact_phone');
    if (!followup) return;
    const cel = clean(byId('phone')?.value);
    const dom = clean(byId('home_phone')?.value);
    const emg = clean(byId('emergency_contact_phone')?.value);
    const parts = [];
    if (cel) parts.push(`Cel: ${cel}`);
    if (dom) parts.push(`Dom: ${dom}`);
    if (emg) parts.push(`Emerg: ${emg}`);
    followup.value = parts.join(' | ');
  }

  function syncPrintMirrors() {
    const map = {
      application_date: formatDateEs(byId('application_date')?.value || ''),
      prePrintCode: byId('prePrintCode')?.value || 'SE ASIGNA AL GUARDAR',
      birth_date: formatDateEs(byId('birth_date')?.value || ''),
      tentative_start_date: formatDateEs(byId('tentative_start_date')?.value || ''),
    };
    document.querySelectorAll('[data-print]').forEach(el => {
      const key = el.getAttribute('data-print');
      if (key in map) el.textContent = map[key];
    });
    const banner = byId('preCourseBanner');
    if (banner) {
      banner.textContent = clean(byId('specialty_course')?.value);
    }
    const sig = byId('preAttendingSignature');
    if (sig) {
      sig.textContent = clean(byId('attending_staff_name')?.value) || resolveOfficialName(state.profile) || '\u00a0';
    }
    const footer = byId('prePrintFooter');
    if (footer) {
      const cur = state.current;
      const savedBy = cur?.attending_staff_name || resolveOfficialName(state.profile);
      const savedAt = cur?.updated_at || cur?.created_at;
      if (cur?.sequence_number) {
        footer.textContent = `GUARDADO POR: ${savedBy}  |  FECHA Y HORA: ${formatDateTimeEs(savedAt)}  |  CÓDIGO: ${formatCode(cur)}`;
      } else {
        footer.textContent = `RESPONSABLE EN SESIÓN: ${resolveOfficialName(state.profile)}  |  HOJA: ${makePreSheetCode(state.profile)}`;
      }
    }
  }

  function canRegister() { return Boolean(state.permissions?.registerPreEnrollments); }
  function canChange(row) {
    const mine = String(row?.registered_by || '') === String(state.profile?.id || '');
    return Boolean(state.permissions?.editPreEnrollments && (mine || state.permissions?.canEditOthersPre));
  }
  function canCancel(row) {
    const mine = String(row?.registered_by || '') === String(state.profile?.id || '');
    return Boolean(state.permissions?.cancelPreEnrollments && (mine || state.permissions?.canCancelOthersPre));
  }

  function setCurrent(row) {
    state.current = row || null;
    const officialName = resolveOfficialName(state.profile);
    if (!row) {
      if (byId('preId')) byId('preId').value = '';
      if (byId('preNumberBadge')) byId('preNumberBadge').textContent = 'SE ASIGNA AL GUARDAR';
      if (byId('preCancel')) byId('preCancel').disabled = true;
      if (byId('prePrintCode')) byId('prePrintCode').value = 'SE ASIGNA AL GUARDAR';
      if (byId('preDisplayStatus')) byId('preDisplayStatus').value = getTechPageMode() === 'matricula' ? 'CONFIRMADA' : 'PRE_MATRICULADO';
      setMode('NUEVO');
      if (byId('attending_staff_name')) byId('attending_staff_name').value = officialName;
      document.querySelectorAll('#preForm input,#preForm select,#preForm textarea,#preForm .combo-toggle').forEach(el => {
        el.disabled = !canRegister();
      });
      if (byId('preSave')) byId('preSave').disabled = !canRegister();
      syncFollowupContactPhone();
      syncPrintMirrors();
      syncPreActiveSession('Prematrícula Técnica · Nueva ficha');
      return;
    }
    if (byId('preId')) byId('preId').value = row.id || '';
    if (byId('prePrintCode')) byId('prePrintCode').value = formatCode(row);
    if (byId('preDisplayStatus')) byId('preDisplayStatus').value = row.status;
    if (byId('preNumberBadge')) {
      byId('preNumberBadge').textContent = `${row.status === 'ANULADA' ? 'ANULADA · ' : ''}${formatCode(row)}`;
    }
    if (byId('preCancel')) byId('preCancel').disabled = row.status === 'ANULADA' || !canCancel(row);
    if (byId('preSave')) byId('preSave').disabled = row.status === 'ANULADA' || !canChange(row);
    const writable = row.status !== 'ANULADA' && canChange(row);
    document.querySelectorAll('#preForm input,#preForm select,#preForm textarea,#preForm .combo-toggle').forEach(el => {
      el.disabled = !writable;
    });
    setMode(row.status === 'ANULADA' ? 'ANULADA' : canChange(row) ? 'EDITAR' : 'CONSULTA');
    syncPrintMirrors();
    syncPreActiveSession(`Prematrícula Técnica · ${formatCode(row)}`);
  }

  function resetForm() {
    byId('preForm')?.reset();
    if (byId('preId')) byId('preId').value = '';
    if (byId('application_date')) byId('application_date').value = localDate();
    if (byId('application_date_print')) byId('application_date_print').value = localDate();
    if (byId('identification_type')) byId('identification_type').value = 'Cédula';
    if (byId('nationality')) byId('nationality').value = 'Nicaragüense';
    if (byId('ethnicity')) byId('ethnicity').value = 'NINGUNA';
    if (byId('language')) byId('language').value = 'Español';
    if (byId('disability_condition')) byId('disability_condition').value = 'Ninguna';
    if (byId('profession_occupation')) byId('profession_occupation').value = 'ESTUDIANTE';
    if (byId('is_working')) byId('is_working').value = 'NO';
    if (byId('modality')) byId('modality').value = 'PRESENCIAL';
    if (byId('scholarship_type')) byId('scholarship_type').value = 'BECA NACIONAL';
    if (byId('campus_classroom')) byId('campus_classroom').value = DEFAULT_CAMPUS;
    if (byId('is_repeater')) byId('is_repeater').checked = false;
    if (byId('training_type')) byId('training_type').value = '';
    if (byId('technical_sector')) byId('technical_sector').value = '';
    if (byId('enrollment_channel')) byId('enrollment_channel').value = 'PRESENCIAL';
    if (byId('attending_staff_name')) byId('attending_staff_name').value = resolveOfficialName(state.profile);
    if (byId('observations') && document.body.classList.contains('pre-sheet-mode')) {
      byId('observations').value = DEFAULT_PROVISIONAL_NOTE;
      autoSizeObservations();
    }
    if (byId('preSearch')) byId('preSearch').value = '';
    document.querySelectorAll('input[name="pre_doc"]').forEach(input => { input.checked = false; });
    byId('observations')?.addEventListener('input', autoSizeObservations);
    autoSizeObservations();
    renderSpecialties();
    setCurrent(null);
    feedback(
      canRegister()
        ? 'Nueva ficha lista. Complete los datos y pulse GUARDAR / ACTUALIZAR.'
        : 'Su rol permite consulta, pero no registrar pre-matrículas.',
      canRegister() ? '' : 'warning'
    );
  }

  function populate(row) {
    byId('preForm')?.reset();
    for (const id of FIELD_IDS) {
      const el = byId(id);
      if (el) el.value = row[id] == null ? '' : String(row[id]);
    }
    if (byId('is_repeater')) byId('is_repeater').checked = Boolean(row.is_repeater);
    if (byId('training_type')) {
      byId('training_type').value = row.training_type || (
        TECHNICAL_OFFER['COMERCIO Y SERVICIO']['TÉCNICO GENERAL'].includes(row.specialty_course)
        || TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN']['TÉCNICO GENERAL'].includes(row.specialty_course)
          ? 'TÉCNICO GENERAL'
          : 'TÉCNICO ESPECIALISTA'
      );
    }
    if (byId('technical_sector')) {
      byId('technical_sector').value = row.technical_sector || inferSector(row.specialty_course);
    }
    renderSpecialties(row.specialty_course);
    if (byId('modality') && !byId('modality').value) byId('modality').value = row.modality || 'PRESENCIAL';
    if (byId('campus_classroom') && !byId('campus_classroom').value) byId('campus_classroom').value = DEFAULT_CAMPUS;
    if (byId('preferred_schedule')) {
      byId('preferred_schedule').value = row.preferred_schedule || SHIFT_SCHEDULES[row.shift_name] || '';
    }
    if (byId('class_days') && !byId('class_days').value) {
      byId('class_days').value = row.class_days || SHIFT_CLASS_DAYS[row.shift_name] || '';
    }
    const docs = Array.isArray(row.documents_presented) ? row.documents_presented : [];
    const normDocs = docs.map(normalize);
    document.querySelectorAll('input[name="pre_doc"]').forEach(input => {
      const valNorm = normalize(input.value);
      const aliasNorm = normalize(input.dataset.legacyAlias || '');
      input.checked = normDocs.includes(valNorm) || (aliasNorm && normDocs.includes(aliasNorm));
    });
    if (byId('preId')) byId('preId').value = row.id || '';
    if (byId('prePrintCode')) byId('prePrintCode').value = formatCode(row);
    if (byId('preDisplayStatus')) byId('preDisplayStatus').value = row.status;
    if (byId('observations') && document.body.classList.contains('pre-sheet-mode') && getTechPageMode() === 'prematricula' && !clean(byId('observations').value)) {
      byId('observations').value = DEFAULT_PROVISIONAL_NOTE;
    }
    autoSizeObservations();
    if (!row.followup_contact_phone) syncFollowupContactPhone();
    setCurrent(row);
    const writable = row.status !== 'ANULADA' && canChange(row);
    feedback(
      writable
        ? `Ficha ${formatCode(row)} recuperada. Los cambios requieren un motivo para auditoría.`
        : `Ficha ${formatCode(row)} cargada en modo de consulta.`,
      writable ? 'success' : 'warning'
    );
  }

  function collectForm() {
    syncFollowupContactPhone();
    const payload = {};
    for (const id of FIELD_IDS) {
      const el = byId(id);
      if (!el) continue;
      if (id === 'household_members_count') {
        const parsed = parseInt(el.value, 10);
        payload[id] = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      } else {
        payload[id] = el.value.trim() || null;
      }
    }
    if (byId('is_repeater')) payload.is_repeater = Boolean(byId('is_repeater').checked);
    payload.documents_presented = [...document.querySelectorAll('input[name="pre_doc"]:checked')].map(el => el.value);
    payload.training_type = payload.training_type || null;
    payload.status = byId('preDisplayStatus')?.value || 'PRE_MATRICULADO';
    payload.technical_sector = byId('technical_sector')?.value || null;
    payload.preferred_schedule = payload.preferred_schedule || SHIFT_SCHEDULES[payload.shift_name] || null;
    payload.class_days = payload.class_days || SHIFT_CLASS_DAYS[payload.shift_name] || null;
    payload.enrollment_channel = payload.enrollment_channel || 'PRESENCIAL';
    payload.attending_staff_name = resolveOfficialName(state.profile) || payload.attending_staff_name || null;
    return payload;
  }

  function inferSector(specialty) {
    for (const [sector, types] of Object.entries(TECHNICAL_OFFER)) {
      if (Object.values(types).some(courses => courses.includes(specialty))) return sector;
    }
    return '';
  }

  function inferTrainingType(specialty) {
    for (const types of Object.values(TECHNICAL_OFFER)) {
      for (const [type, courses] of Object.entries(types)) {
        if (courses.includes(specialty)) return type;
      }
    }
    return '';
  }

  function renderSpecialties(selected = '') {
    const sector = byId('technical_sector')?.value || '';
    const type = byId('training_type')?.value || '';
    const select = byId('specialty_course');
    if (!select) return;
    const prevValue = selected || select.value || '';

    if (sector && type) {
      const courses = TECHNICAL_OFFER[sector]?.[type] || [];
      select.innerHTML = '<option value="">Seleccionar especialidad…</option>'
        + courses.map(course => `<option value="${escapeHtml(course)}">${escapeHtml(course)}</option>`).join('');
      if (prevValue && courses.includes(prevValue)) select.value = prevValue;
    } else {
      const groupsHtml = [];
      const allCourses = [];
      for (const [secName, typesObj] of Object.entries(TECHNICAL_OFFER)) {
        if (sector && secName !== sector) continue;
        for (const [typeName, courses] of Object.entries(typesObj)) {
          if (type && typeName !== type) continue;
          if (!courses.length) continue;
          allCourses.push(...courses);
          groupsHtml.push(
            `<optgroup label="${escapeHtml(secName)} · ${escapeHtml(typeName)}">`
            + courses.map(course => `<option value="${escapeHtml(course)}">${escapeHtml(course)}</option>`).join('')
            + '</optgroup>'
          );
        }
      }
      select.innerHTML = '<option value="">Seleccionar especialidad / carrera técnica…</option>' + groupsHtml.join('');
      if (prevValue && allCourses.includes(prevValue)) select.value = prevValue;
    }
    syncPrintMirrors();
  }

  function updateSchedule() {
    const shift = byId('shift_name')?.value || '';
    const scheduleEl = byId('preferred_schedule');
    const daysEl = byId('class_days');
    if (scheduleEl && SHIFT_SCHEDULES[shift]) scheduleEl.value = SHIFT_SCHEDULES[shift];
    else if (scheduleEl && !shift) scheduleEl.value = '';
    if (daysEl && SHIFT_CLASS_DAYS[shift]) daysEl.value = SHIFT_CLASS_DAYS[shift];
  }

  // ==========================================================================
  // COMBOS INTERACTIVOS (IDÉNTICOS A LA HOJA CLM 2027: DESPLEGABLE + MANUAL)
  // ==========================================================================
  function setupSheetCombos() {
    const inputs = [...document.querySelectorAll('input[data-combo]')];
    if (!inputs.length) return;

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
        'FEMENINO',
        'MASCULINO',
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
        'URBANA',
        'RURAL',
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
      modality: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'PRESENCIAL',
        'VIRTUAL',
        'SEMIPRESENCIAL',
        'POR ENCUENTRO',
      ],
      preferred_schedule: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        '7:00 AM - 12:30 PM',
        '12:30 PM - 6:00 PM',
        '7:30 AM - 4:15 PM',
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
        'LUNES A VIERNES',
        'SÁBADO',
        'DOMINGO',
      ],
      enrollment_channel: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        'PRESENCIAL',
        'TELEFÓNICO',
        'EN LÍNEA',
        'OTRO',
      ],
      classroom_location: () => [
        { value: '', label: '— En blanco —', isBlank: true },
        ...(window.CLMCatalog?.CLASSROOM_LOCATIONS || []),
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

    const normalizeComboItem = raw => (typeof raw === 'string'
      ? { value: raw, label: raw, meta: '', isBlank: false }
      : { value: raw.value ?? '', label: raw.label ?? raw.value ?? '', meta: raw.meta ?? '', isBlank: Boolean(raw.isBlank) });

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
      const provider = COMBO_CATALOGS[input.dataset.combo];
      if (!provider || input.disabled) {
        closeComboMenu();
        return;
      }
      const rawList = provider().map(normalizeComboItem);
      const normFilter = normalizeUpper(filterText);
      const filtered = normFilter
        ? rawList.filter(item => !item.isBlank && normalizeUpper(`${item.label} ${item.value} ${item.meta}`).includes(normFilter))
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
        const currentNorm = normalizeUpper(input.value);
        filtered.forEach((item, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `combo-option${item.isBlank ? ' is-blank' : ''}`;
          btn.setAttribute('role', 'option');
          if (!item.isBlank && currentNorm && normalizeUpper(item.value) === currentNorm) {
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

    inputs.forEach(input => {
      const toggleBtn = input.parentElement?.querySelector('.combo-toggle');
      if (toggleBtn) {
        toggleBtn.addEventListener('mousedown', e => {
          e.preventDefault();
          e.stopPropagation();
          if (input.disabled) return;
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
        if (suppressNextFocus === input) { suppressNextFocus = null; return; }
        renderComboOptions(input, '');
      });
      input.addEventListener('click', () => {
        if (activeComboInput !== input || comboMenu.hidden) renderComboOptions(input, '');
      });
      input.addEventListener('input', e => {
        if (!e.isTrusted) return;
        renderComboOptions(input, input.value);
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (comboMenu.hidden) renderComboOptions(input, '');
          highlightComboIndex(activeComboIndex + 1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (comboMenu.hidden) renderComboOptions(input, '');
          highlightComboIndex(activeComboIndex - 1);
        } else if (e.key === 'Enter' && !comboMenu.hidden && activeComboIndex >= 0 && activeComboItems[activeComboIndex]) {
          e.preventDefault();
          selectComboOption(input, activeComboItems[activeComboIndex].value);
        } else if (e.key === 'Escape' || e.key === 'Tab') {
          closeComboMenu();
        }
      });
    });

    document.addEventListener('mousedown', e => {
      if (comboMenu.hidden) return;
      if (comboMenu.contains(e.target) || e.target === activeComboInput || e.target?.classList?.contains('combo-toggle')) return;
      closeComboMenu();
    });
    window.addEventListener('resize', closeComboMenu);
    window.addEventListener('scroll', () => {
      if (activeComboInput && !comboMenu.hidden) positionComboMenu(activeComboInput);
    }, true);

    byId('home_municipality')?.addEventListener('change', () => {
      const dept = findDepartmentByMunicipality(byId('home_municipality')?.value || '');
      const deptInput = byId('home_department');
      if (dept && deptInput && !clean(deptInput.value)) deptInput.value = dept;
    });
  }

  function localRows() {
    try { const rows = JSON.parse(localStorage.getItem(LOCAL_ROWS_KEY) || '[]'); return Array.isArray(rows) ? rows : []; } catch { return []; }
  }
  function saveLocalRows(rows) { localStorage.setItem(LOCAL_ROWS_KEY, JSON.stringify(rows)); }
  function addLocalAudit(operation, oldRow, newRow, reason) {
    let events = [];
    try { events = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]'); } catch {}
    events.push({
      id: crypto.randomUUID?.() || String(Date.now()),
      pre_enrollment_id: newRow.id,
      code: formatCode(newRow),
      operation,
      actor: resolveOfficialName(state.profile),
      reason: reason || null,
      old_values: oldRow || null,
      new_values: newRow,
      occurred_at: new Date().toISOString(),
    });
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(events));
  }

  async function loadRows() {
    if (state.mode === 'supabase' && navigator.onLine) {
      const catalogQuery = () =>
        state.bridge.supabase
          .from('technical_offer_catalog')
          .select('*')
          .eq('academic_year', yearNow())
          .eq('active', true);
      const catalogResult = window.CLMAuth?.fetchAllRows
        ? await window.CLMAuth.fetchAllRows(catalogQuery)
        : await catalogQuery();
      if (!catalogResult.error && Array.isArray(catalogResult.data) && catalogResult.data.length) {
        const serverCatalogByKey = new Map();
        catalogResult.data.forEach(item => {
          serverCatalogByKey.set(normalizeUpper(item.curso), {
            id: item.id,
            tipo: item.tipo,
            sector: item.sector,
            curso: item.curso,
            meta_matutino: Number(item.meta_matutino) || 0,
            meta_vespertino: Number(item.meta_vespertino) || 0,
            meta_sabado: Number(item.meta_sabado) || 0,
            meta_domingo: Number(item.meta_domingo) || 0,
            extra_limit: Number(item.extra_limit) || 0,
            turno: item.turno,
            dias: item.dias,
            fecha_inicio: item.fecha_inicio,
            horario: item.horario,
            ubicacion: item.ubicacion || '',
            active: true,
          });
        });
        const serverCatalog = buildDefaultTechOfferCatalog().map(base => {
          const saved = serverCatalogByKey.get(normalizeUpper(base.curso));
          return saved ? { ...base, ...saved } : base;
        });
        saveTechOfferCatalog(serverCatalog);
      }
      const buildQuery = () =>
        state.bridge.supabase
          .from('technical_pre_enrollments')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      const { data, error } = window.CLMAuth?.fetchAllRows
        ? await window.CLMAuth.fetchAllRows(buildQuery)
        : await buildQuery();
      if (error) throw error;
      state.rows = data || [];
    } else {
      state.rows = localRows().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    }
    renderRows();
    renderCancellations();
  }

  function initializeTechnicalOfferControls() {
    const sectorSelect = byId('technical_sector');
    const typeSelect = byId('training_type');
    const shiftSelect = byId('shift_name');
    if (sectorSelect) {
      sectorSelect.innerHTML = '<option value="">Seleccionar sector&hellip;</option>' + Object.keys(TECHNICAL_OFFER).map(sector => `<option value="${escapeHtml(sector)}">${escapeHtml(sector)}</option>`).join('');
    }
    if (typeSelect) {
      const types = [...new Set(Object.values(TECHNICAL_OFFER).flatMap(sector => Object.keys(sector)))];
      typeSelect.innerHTML = '<option value="">Seleccionar tipo&hellip;</option>' + types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
    }
    if (shiftSelect) {
      shiftSelect.innerHTML = '<option value="">Seleccionar turno&hellip;</option>' + Object.entries(SHIFT_SCHEDULES).map(([shift, schedule]) => `<option value="${escapeHtml(shift)}">${escapeHtml(shift)} (${escapeHtml(schedule)})</option>`).join('');
    }
  }

  function buildDefaultTechOfferCatalog() {
    const items = [];
    for (const [sector, byType] of Object.entries(TECHNICAL_OFFER)) {
      for (const [tipo, courses] of Object.entries(byType)) {
        for (const curso of courses) {
          items.push({
            id: `${sector}__${tipo}__${curso}`.replace(/[^A-Z0-9]+/gi, '_').toUpperCase(),
            tipo,
            sector,
            curso,
            meta_matutino: 0,
            meta_vespertino: 0,
            meta_sabado: 0,
            meta_domingo: 0,
            extra_limit: 5,
            turno: 'TODOS LOS TURNOS',
            dias: 'SEGÚN TURNO',
            fecha_inicio: 'SEGÚN TURNO',
            horario: 'SEGÚN TURNO (MATUTINO, VESPERTINO, SÁBADO Y DOMINGO)',
            ubicacion: '',
          });
        }
      }
    }
    return items;
  }

  function loadTechOfferCatalog() {
    const defaults = buildDefaultTechOfferCatalog();
    try {
      const saved = JSON.parse(localStorage.getItem(TECH_OFFER_CATALOG_KEY) || 'null');
      if (!Array.isArray(saved) || !saved.length) return defaults;
      const byKey = new Map();
      defaults.forEach(item => byKey.set(normalizeUpper(item.curso), item));
      saved.forEach(item => {
        if (!item || !item.curso) return;
        const key = normalizeUpper(item.curso);
        const base = byKey.get(key) || {};
        byKey.set(key, {
          ...base,
          ...item,
          id: item.id || base.id || `CUSTOM_${key.replace(/[^A-Z0-9]+/g, '_')}`,
          tipo: normalizeUpper(item.tipo || base.tipo || 'TÉCNICO GENERAL'),
          sector: normalizeUpper(item.sector || base.sector || 'COMERCIO Y SERVICIO'),
          curso: normalizeUpper(item.curso),
          meta_matutino: Math.max(0, Number(item.meta_matutino) || 0),
          meta_vespertino: Math.max(0, Number(item.meta_vespertino) || 0),
          meta_sabado: Math.max(0, Number(item.meta_sabado) || 0),
          meta_domingo: Math.max(0, Number(item.meta_domingo) || 0),
          extra_limit: item.extra_limit !== undefined && item.extra_limit !== null ? Math.max(0, Number(item.extra_limit) || 0) : 5,
        });
      });
      return [...byKey.values()];
    } catch {
      return defaults;
    }
  }

  function saveTechOfferCatalog(items) {
    try {
      localStorage.setItem(TECH_OFFER_CATALOG_KEY, JSON.stringify(items || []));
    } catch {}
    if (state.mode === 'supabase' && state.bridge?.supabase) {
      const year = yearNow();
      const rows = (items || []).map(item => ({
        academic_year: year,
        id: String(item.id),
        tipo: normalizeUpper(item.tipo || 'TÉCNICO GENERAL'),
        sector: normalizeUpper(item.sector || 'COMERCIO Y SERVICIO'),
        curso: normalizeUpper(item.curso),
        meta_matutino: Math.max(0, Number(item.meta_matutino) || 0),
        meta_vespertino: Math.max(0, Number(item.meta_vespertino) || 0),
        meta_sabado: Math.max(0, Number(item.meta_sabado) || 0),
        meta_domingo: Math.max(0, Number(item.meta_domingo) || 0),
        extra_limit: Math.max(0, Number(item.extra_limit) || 0),
        turno: item.turno || 'TODOS LOS TURNOS',
        dias: item.dias || 'SEGÚN TURNO',
        fecha_inicio: item.fecha_inicio || 'SEGÚN TURNO',
        horario: item.horario || 'SEGÚN TURNO',
        ubicacion: item.ubicacion || '',
        active: true,
        updated_at: new Date().toISOString(),
      }));
      state.bridge.supabase
        .from('technical_offer_catalog')
        .upsert(rows, { onConflict: 'academic_year,id' })
        .then(({ error }) => {
          if (error) console.error('No se pudo sincronizar el catálogo técnico:', error);
        })
        .catch(error => console.error('No se pudo sincronizar el catálogo técnico:', error));
    }
    return items || [];
  }

  function getTechOfferTotalMeta(item) {
    return (Number(item?.meta_matutino) || 0)
      + (Number(item?.meta_vespertino) || 0)
      + (Number(item?.meta_sabado) || 0)
      + (Number(item?.meta_domingo) || 0);
  }

  function renderTechOfferDashboard() {
    const tbody = byId('preTechOfferTableBody');
    if (!tbody) return;

    const locList = byId('preClassroomLocationList');
    if (locList && window.CLMCatalog?.CLASSROOM_LOCATIONS && !locList.children.length) {
      locList.innerHTML = window.CLMCatalog.CLASSROOM_LOCATIONS
        .map(loc => `<option value="${escapeHtml(loc)}"></option>`)
        .join('');
    }

    const isPreMode = state.dashMode === 'prematricula';
    const modeLabelPlural = isPreMode ? 'PRE-MATRÍCULAS' : 'MATRÍCULAS';
    const btnMat = byId('btnTabTechMatriculas');
    const btnPre = byId('btnTabTechPrematriculas');
    if (btnMat) btnMat.className = `action-btn ${!isPreMode ? 'btn-primary-link' : 'btn-refresh'}`;
    if (btnPre) btnPre.className = `action-btn ${isPreMode ? 'btn-primary-link' : 'btn-refresh'}`;
    if (byId('preDashMainTitle')) {
      byId('preDashMainTitle').textContent = isPreMode
        ? `DASHBOARD DE PREMATRÍCULAS — CARRERAS TÉCNICAS ${yearNow()}`
        : `DASHBOARD DE MATRÍCULAS — CARRERAS TÉCNICAS ${yearNow()}`;
    }
    if (byId('preDashTotalCardLabel')) byId('preDashTotalCardLabel').textContent = isPreMode ? 'Pre-matrículas activas' : 'Matrículas activas';
    if (byId('preDashEnrolledColHeader')) byId('preDashEnrolledColHeader').textContent = modeLabelPlural;

    const activeRows = state.rows.filter(row => {
      if (row.status === 'ANULADA' || row.status === 'NO_CONTINUA') return false;
      return isPreMode ? row.status === 'PRE_MATRICULADO' : row.status === 'CONFIRMADA';
    });
    const catalog = loadTechOfferCatalog();
    const canManage = Boolean(state.permissions?.manageUsers || state.permissions?.registerPreEnrollments || state.profile?.role === 'superadministrador' || state.profile?.role === 'administrador');

    const countByCareerAndShift = (career, shift) => activeRows.filter(row => {
      if (normalize(row.specialty_course) !== normalize(career)) return false;
      const sh = normalizeUpper(row.shift_name);
      if (shift === 'SÁBADO') return sh === 'SABADO' || sh === 'SABATINO';
      if (shift === 'DOMINGO') return sh === 'DOMINGO' || sh === 'DOMINICAL';
      return sh === normalizeUpper(shift);
    }).length;

    const countByCareer = career => activeRows.filter(row => normalize(row.specialty_course) === normalize(career)).length;

    const enriched = catalog.map(item => {
      const mat = countByCareerAndShift(item.curso, 'MATUTINO');
      const vesp = countByCareerAndShift(item.curso, 'VESPERTINO');
      const sab = countByCareerAndShift(item.curso, 'SÁBADO');
      const dom = countByCareerAndShift(item.curso, 'DOMINGO');
      const enrolled = countByCareer(item.curso);
      const totalMeta = getTechOfferTotalMeta(item);
      const extraLimit = item.extra_limit !== undefined && item.extra_limit !== null ? Math.max(0, Number(item.extra_limit) || 0) : 5;
      const extraUsed = totalMeta > 0 ? Math.max(0, enrolled - totalMeta) : 0;
      const extraAvail = Math.max(0, extraLimit - extraUsed);
      const disponibles = totalMeta > 0 ? Math.max(0, totalMeta - enrolled) : 0;
      const pct = totalMeta > 0 ? Math.round((enrolled / totalMeta) * 100) : 0;
      let estado = 'DISPONIBLE';
      if (totalMeta <= 0) estado = 'SIN META';
      else if (disponibles <= 0 && extraAvail <= 0) estado = 'META CUMPLIDA';
      else if (disponibles <= 0 && extraAvail > 0) estado = 'CUPOS ADICIONALES';
      else if (disponibles <= 5 || pct >= 85) estado = 'ÚLTIMOS CUPOS';
      return { ...item, counts: { mat, vesp, sab, dom }, enrolled, totalMeta, extraLimit, extraUsed, extraAvail, disponibles, pct, estado };
    });

    // Sector summary cards (2 sectores · 4 turnos)
    const sectorStats = sectorName => {
      const rowsSec = activeRows.filter(row => (row.technical_sector || inferSector(row.specialty_course)) === sectorName);
      const itemsSec = enriched.filter(it => it.sector === sectorName);
      const meta = itemsSec.reduce((s, it) => s + it.totalMeta, 0);
      const men = rowsSec.filter(r => normalize(r.sex) === 'masculino').length;
      const women = rowsSec.filter(r => normalize(r.sex) === 'femenino').length;
      const shiftMap = {
        MATUTINO: rowsSec.filter(r => normalizeUpper(r.shift_name) === 'MATUTINO').length,
        VESPERTINO: rowsSec.filter(r => normalizeUpper(r.shift_name) === 'VESPERTINO').length,
        'SÁBADO': rowsSec.filter(r => ['SABADO', 'SABATINO'].includes(normalizeUpper(r.shift_name))).length,
        DOMINGO: rowsSec.filter(r => ['DOMINGO', 'DOMINICAL'].includes(normalizeUpper(r.shift_name))).length,
      };
      return { total: rowsSec.length, men, women, meta, avail: meta > 0 ? Math.max(0, meta - rowsSec.length) : 0, shiftMap };
    };

    const com = sectorStats('COMERCIO Y SERVICIO');
    const ind = sectorStats('INDUSTRIA Y CONSTRUCCIÓN');
    const totalAll = activeRows.length;
    const menAll = activeRows.filter(r => normalize(r.sex) === 'masculino').length;
    const womenAll = activeRows.filter(r => normalize(r.sex) === 'femenino').length;
    const metaAll = com.meta + ind.meta;
    const availAll = metaAll > 0 ? Math.max(0, metaAll - totalAll) : 0;

    if (byId('preDashEnrollTotal')) byId('preDashEnrollTotal').textContent = String(totalAll);
    if (byId('preDashEnrollMenTotal')) byId('preDashEnrollMenTotal').textContent = `${menAll} varones`;
    if (byId('preDashEnrollWomenTotal')) byId('preDashEnrollWomenTotal').textContent = `${womenAll} mujeres`;
    if (byId('preDashMetaTotalSub')) byId('preDashMetaTotalSub').textContent = `Meta: ${metaAll} · Disponibles: ${availAll}`;

    if (byId('preDashEnrollComercio')) byId('preDashEnrollComercio').textContent = String(com.total);
    if (byId('preDashEnrollMenComercio')) byId('preDashEnrollMenComercio').textContent = `${com.men} varones`;
    if (byId('preDashEnrollWomenComercio')) byId('preDashEnrollWomenComercio').textContent = `${com.women} mujeres`;
    if (byId('preDashMetaComercio')) byId('preDashMetaComercio').textContent = String(com.meta);
    if (byId('preDashAvailComercio')) byId('preDashAvailComercio').textContent = String(com.avail);
    if (byId('preDashShiftsComercio')) {
      byId('preDashShiftsComercio').innerHTML = Object.entries(com.shiftMap)
        .map(([k, v]) => `<span>${escapeHtml(k)}: <strong>${v}</strong></span>`).join(' ');
    }

    if (byId('preDashEnrollIndustria')) byId('preDashEnrollIndustria').textContent = String(ind.total);
    if (byId('preDashEnrollMenIndustria')) byId('preDashEnrollMenIndustria').textContent = `${ind.men} varones`;
    if (byId('preDashEnrollWomenIndustria')) byId('preDashEnrollWomenIndustria').textContent = `${ind.women} mujeres`;
    if (byId('preDashMetaIndustria')) byId('preDashMetaIndustria').textContent = String(ind.meta);
    if (byId('preDashAvailIndustria')) byId('preDashAvailIndustria').textContent = String(ind.avail);
    if (byId('preDashShiftsIndustria')) {
      byId('preDashShiftsIndustria').innerHTML = Object.entries(ind.shiftMap)
        .map(([k, v]) => `<span>${escapeHtml(k)}: <strong>${v}</strong></span>`).join(' ');
    }

    // Apply filters
    const term = normalize(byId('preDashSearch')?.value || '');
    const fType = byId('preDashTypeFilter')?.value || '';
    const fSector = byId('preDashSectorFilter')?.value || '';
    const fTurno = byId('preDashTurnoFilter')?.value || '';
    const fEstado = byId('preDashEstadoFilter')?.value || '';

    const filtered = enriched.filter(item => {
      if (fType && item.tipo !== fType) return false;
      if (fSector && item.sector !== fSector) return false;
      if (fEstado && item.estado !== fEstado) return false;
      if (fTurno) {
        const metaKey = { MATUTINO: 'meta_matutino', VESPERTINO: 'meta_vespertino', 'SÁBADO': 'meta_sabado', DOMINGO: 'meta_domingo' }[fTurno];
        const countKey = { MATUTINO: 'mat', VESPERTINO: 'vesp', 'SÁBADO': 'sab', DOMINGO: 'dom' }[fTurno];
        const matchesTurno = normalizeUpper(item.turno) === normalizeUpper(fTurno)
          || (metaKey && item[metaKey] > 0)
          || (countKey && item.counts[countKey] > 0);
        if (!matchesTurno) return false;
      }
      if (term) {
        const hay = normalize(`${item.tipo} ${item.sector} ${item.curso} ${item.turno} ${item.dias} ${item.horario} ${item.ubicacion}`);
        if (!hay.includes(term)) return false;
      }
      return true;
    });

    const sumMeta = filtered.reduce((s, it) => s + it.totalMeta, 0);
    const sumEnrolled = filtered.reduce((s, it) => s + it.enrolled, 0);
    const sumExtraLimit = filtered.reduce((s, it) => s + it.extraLimit, 0);
    const sumExtraAvail = filtered.reduce((s, it) => s + it.extraAvail, 0);
    const sumAvail = filtered.reduce((s, it) => s + it.disponibles, 0);
    if (byId('preDashCountPill')) byId('preDashCountPill').textContent = `${filtered.length} carrera(s)`;
    if (byId('preDashSummaryInline')) byId('preDashSummaryInline').textContent = `Meta total: ${sumMeta} · ${modeLabelPlural}: ${sumEnrolled} · Adicionales disp.: ${sumExtraAvail}/${sumExtraLimit} · Disponibles: ${sumAvail}`;

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="20" class="empty-cell">No hay carreras técnicas que coincidan con los filtros aplicados.</td></tr>';
      return;
    }

    const updateInlineField = (careerId, patch) => {
      const updated = loadTechOfferCatalog().map(it => it.id === careerId ? { ...it, ...patch } : it);
      saveTechOfferCatalog(updated);
      renderTechOfferDashboard();
    };

    tbody.innerHTML = '';
    for (const row of filtered) {
      const tr = document.createElement('tr');

      const tdAct = document.createElement('td');
      tdAct.className = 'no-print';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'pre-row-action';
      editBtn.textContent = canManage ? '✏️ Editar' : 'Ver';
      editBtn.addEventListener('click', () => openPreCareerEditor(row));
      tdAct.append(editBtn);
      tr.append(tdAct);

      const addTd = (text, cls = '') => {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        td.textContent = text;
        tr.append(td);
        return td;
      };

      addTd(row.tipo);
      addTd(row.sector);
      addTd(row.curso, 'course-name-cell');

      const shiftMetaFields = [
        ['meta_matutino', row.counts.mat],
        ['meta_vespertino', row.counts.vesp],
        ['meta_sabado', row.counts.sab],
        ['meta_domingo', row.counts.dom],
      ];

      for (const [fieldKey, enrolledCount] of shiftMetaFields) {
        const td = document.createElement('td');
        td.className = 'num-col';
        if (canManage) {
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.min = '0';
          inp.step = '1';
          inp.className = 'shift-meta-inline';
          inp.value = String(row[fieldKey] || 0);
          inp.title = 'Meta del turno (Enter o salir guarda)';
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
          inp.addEventListener('change', () => {
            const val = Math.max(0, parseInt(inp.value, 10) || 0);
            inp.value = String(val);
            if (val !== (row[fieldKey] || 0)) updateInlineField(row.id, { [fieldKey]: val });
          });
          td.append(inp);
        } else {
          const strong = document.createElement('strong');
          strong.textContent = String(row[fieldKey] || 0);
          td.append(strong);
        }
        const sub = document.createElement('span');
        sub.className = 'shift-cell-sub';
        sub.textContent = `${enrolledCount} insc.`;
        td.append(sub);
        tr.append(td);
      }

      addTd(String(row.totalMeta), 'num-col total-becas-cell');
      addTd(row.turno || 'TODOS LOS TURNOS');
      addTd(row.dias || 'SEGÚN TURNO');
      addTd(row.fecha_inicio || 'SEGÚN TURNO');
      addTd(row.horario || 'SEGÚN TURNO');

      const tdLoc = document.createElement('td');
      if (canManage) {
        const locInp = document.createElement('input');
        locInp.type = 'text';
        locInp.setAttribute('list', 'preClassroomLocationList');
        locInp.className = 'shift-meta-inline';
        locInp.style.width = '200px';
        locInp.style.textAlign = 'center';
        locInp.placeholder = 'Aula / taller…';
        locInp.value = row.ubicacion || '';
        locInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); locInp.blur(); } });
        locInp.addEventListener('change', () => {
          const next = String(locInp.value || '').trim().toUpperCase();
          locInp.value = next;
          if (next !== (row.ubicacion || '')) updateInlineField(row.id, { ubicacion: next });
        });
        tdLoc.append(locInp);
      } else {
        tdLoc.textContent = row.ubicacion || '—';
      }
      tr.append(tdLoc);

      addTd(String(row.enrolled), 'num-col');

      const tdExtra = document.createElement('td');
      tdExtra.className = 'num-col';
      if (canManage) {
        const exInp = document.createElement('input');
        exInp.type = 'number';
        exInp.min = '0';
        exInp.step = '1';
        exInp.className = 'shift-meta-inline';
        exInp.value = String(row.extraLimit);
        exInp.title = 'Cupos adicionales editables (por defecto 5)';
        exInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); exInp.blur(); } });
        exInp.addEventListener('change', () => {
          const val = Math.max(0, parseInt(exInp.value, 10) || 0);
          exInp.value = String(val);
          if (val !== row.extraLimit) updateInlineField(row.id, { extra_limit: val });
        });
        tdExtra.append(exInp);
      } else {
        tdExtra.textContent = String(row.extraLimit);
      }
      tr.append(tdExtra);

      addTd(String(row.extraAvail), 'num-col');
      addTd(row.totalMeta > 0 ? String(row.disponibles) : '—', 'num-col');
      addTd(row.totalMeta > 0 ? `${row.pct}%` : '—', 'num-col');

      const tdEst = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `pre-state${row.estado === 'META CUMPLIDA' ? ' cancelled' : ''}`;
      badge.textContent = row.estado;
      tdEst.append(badge);
      tr.append(tdEst);

      tbody.append(tr);
    }

    const totalTr = document.createElement('tr');
    totalTr.className = 'pre-dashboard-total';
    const sumMat = filtered.reduce((s, r) => s + (r.meta_matutino || 0), 0);
    const sumVesp = filtered.reduce((s, r) => s + (r.meta_vespertino || 0), 0);
    const sumSab = filtered.reduce((s, r) => s + (r.meta_sabado || 0), 0);
    const sumDom = filtered.reduce((s, r) => s + (r.meta_domingo || 0), 0);
    const totalPct = sumMeta > 0 ? `${Math.round((sumEnrolled / sumMeta) * 100)}%` : '—';
    totalTr.innerHTML = `<th class="no-print">—</th><th colspan="3">TOTAL GENERAL (${filtered.length} CARRERAS)</th><th>${sumMat}</th><th>${sumVesp}</th><th>${sumSab}</th><th>${sumDom}</th><th>${sumMeta}</th><th colspan="5">—</th><th>${sumEnrolled}</th><th>${sumExtraLimit}</th><th>${sumExtraAvail}</th><th>${sumAvail}</th><th>${totalPct}</th><th>—</th>`;
    tbody.append(totalTr);
  }

  function openPreCareerEditor(item = null) {
    const modal = byId('preCareerEditorModal');
    if (!modal) return;
    byId('preCareerEditorTitle').textContent = item ? `Editar carrera: ${item.curso}` : 'Agregar carrera técnica';
    byId('preEditCareerId').value = item?.id || '';
    byId('preEditTipo').value = item?.tipo || 'TÉCNICO GENERAL';
    byId('preEditSector').value = item?.sector || 'COMERCIO Y SERVICIO';
    byId('preEditCarrera').value = item?.curso || '';
    byId('preEditMetaMatutino').value = String(item?.meta_matutino || 0);
    byId('preEditMetaVespertino').value = String(item?.meta_vespertino || 0);
    byId('preEditMetaSabado').value = String(item?.meta_sabado || 0);
    byId('preEditMetaDomingo').value = String(item?.meta_domingo || 0);
    byId('preEditTurno').value = item?.turno || 'TODOS LOS TURNOS';
    byId('preEditDias').value = item?.dias || 'SEGÚN TURNO';
    byId('preEditFechaInicio').value = item?.fecha_inicio || 'SEGÚN TURNO';
    byId('preEditHorario').value = item?.horario || 'SEGÚN TURNO (MATUTINO, VESPERTINO, SÁBADO Y DOMINGO)';
    if (byId('preEditExtraLimit')) byId('preEditExtraLimit').value = String(item?.extra_limit !== undefined && item?.extra_limit !== null ? item.extra_limit : 5);
    byId('preEditUbicacion').value = item?.ubicacion || '';
    const updatePreview = () => {
      const total = ['preEditMetaMatutino', 'preEditMetaVespertino', 'preEditMetaSabado', 'preEditMetaDomingo']
        .reduce((s, id) => s + Math.max(0, parseInt(byId(id)?.value, 10) || 0), 0);
      if (byId('preEditTotalMetaPreview')) byId('preEditTotalMetaPreview').textContent = String(total);
    };
    updatePreview();
    ['preEditMetaMatutino', 'preEditMetaVespertino', 'preEditMetaSabado', 'preEditMetaDomingo'].forEach(id => {
      if (byId(id)) byId(id).oninput = updatePreview;
    });
    modal.hidden = false;
  }

  function exportTechOfferCsv() {
    const isPreMode = state.dashMode === 'prematricula';
    const modeLabelPlural = isPreMode ? 'PRE-MATRÍCULAS' : 'MATRÍCULAS';
    const btnMat = byId('btnTabTechMatriculas');
    const btnPre = byId('btnTabTechPrematriculas');
    if (btnMat) btnMat.className = `action-btn ${!isPreMode ? 'btn-primary-link' : 'btn-refresh'}`;
    if (btnPre) btnPre.className = `action-btn ${isPreMode ? 'btn-primary-link' : 'btn-refresh'}`;
    if (byId('preDashMainTitle')) {
      byId('preDashMainTitle').textContent = isPreMode
        ? `DASHBOARD DE PREMATRÍCULAS — CARRERAS TÉCNICAS ${yearNow()}`
        : `DASHBOARD DE MATRÍCULAS — CARRERAS TÉCNICAS ${yearNow()}`;
    }
    if (byId('preDashTotalCardLabel')) byId('preDashTotalCardLabel').textContent = isPreMode ? 'Pre-matrículas activas' : 'Matrículas activas';
    if (byId('preDashEnrolledColHeader')) byId('preDashEnrolledColHeader').textContent = modeLabelPlural;

    const activeRows = state.rows.filter(row => {
      if (row.status === 'ANULADA' || row.status === 'NO_CONTINUA') return false;
      return isPreMode ? row.status === 'PRE_MATRICULADO' : row.status === 'CONFIRMADA';
    });
    const catalog = loadTechOfferCatalog();
    const headers = ['TIPO', 'SECTOR', 'CARRERA TÉCNICA', 'META MATUTINO', 'META VESPERTINO', 'META SÁBADO', 'META DOMINGO', 'META TOTAL', 'TURNO PRINCIPAL', 'DÍAS', 'FECHA INICIO', 'HORARIO', 'UBICACIÓN', 'PRE-MATRÍCULAS', 'DISPONIBLES'];
    const lines = catalog.map(it => {
      const enrolled = activeRows.filter(r => normalize(r.specialty_course) === normalize(it.curso)).length;
      const meta = getTechOfferTotalMeta(it);
      const avail = meta > 0 ? Math.max(0, meta - enrolled) : 0;
      return [it.tipo, it.sector, it.curso, it.meta_matutino, it.meta_vespertino, it.meta_sabado, it.meta_domingo, meta, it.turno, it.dias, it.fecha_inicio, it.horario, it.ubicacion, enrolled, avail];
    });
    const csv = '\ufeff' + [headers, ...lines].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DASHBOARD_CARRERAS_TECNICAS_${yearNow()}_${localDate()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderPreControlDashboard() {
    const summaryEl = byId('preCtrlSummaryKpis');
    if (!summaryEl) return;
    if (byId('preControlYear')) byId('preControlYear').textContent = String(yearNow());

    const rows = state.rows || [];
    const activeRows = rows.filter(r => r.status !== 'ANULADA');
    const preRows = rows.filter(r => r.status === 'PRE_MATRICULADO');
    const confRows = rows.filter(r => r.status === 'CONFIRMADA');
    const noContRows = rows.filter(r => r.status === 'NO_CONTINUA');
    const cancRows = rows.filter(r => r.status === 'ANULADA');

    const generalCareers = [
      ...TECHNICAL_OFFER['COMERCIO Y SERVICIO']['TÉCNICO GENERAL'],
      ...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN']['TÉCNICO GENERAL'],
    ];
    const specialistCareers = [
      ...TECHNICAL_OFFER['COMERCIO Y SERVICIO']['TÉCNICO ESPECIALISTA'],
      ...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN']['TÉCNICO ESPECIALISTA'],
    ];
    const allCareers = [...generalCareers, ...specialistCareers];

    const isGen = r => (r.training_type || inferTrainingType(r.specialty_course)) === 'TÉCNICO GENERAL';
    const isSpec = r => (r.training_type || inferTrainingType(r.specialty_course)) === 'TÉCNICO ESPECIALISTA';
    const isMale = r => normalize(r.sex) === 'masculino';
    const isFemale = r => normalize(r.sex) === 'femenino';

    const summaryKpis = [
      ['TOTAL PRE-MATRÍCULAS', activeRows.length],
      ['TÉCNICOS GENERALES', activeRows.filter(isGen).length],
      ['TÉCNICOS ESPECIALISTAS', activeRows.filter(isSpec).length],
      ['PRE-MATRICULADOS', preRows.length],
      ['CONFIRMADAS', confRows.length],
      ['PENDIENTES', preRows.length],
      ['NO CONTINÚA', noContRows.length],
      ['ANULADAS', cancRows.length],
    ];
    summaryEl.innerHTML = summaryKpis.map(([l, v]) => `<article><span>${escapeHtml(l)}</span><strong>${v}</strong></article>`).join('');

    const sexEl = byId('preCtrlSexKpis');
    if (sexEl) {
      const sexKpis = [
        ['TOTAL VARONES', activeRows.filter(isMale).length],
        ['TOTAL MUJERES', activeRows.filter(isFemale).length],
        ['GENERAL VARONES', activeRows.filter(r => isGen(r) && isMale(r)).length],
        ['GENERAL MUJERES', activeRows.filter(r => isGen(r) && isFemale(r)).length],
        ['ESPECIALISTA VARONES', activeRows.filter(r => isSpec(r) && isMale(r)).length],
        ['ESPECIALISTA MUJERES', activeRows.filter(r => isSpec(r) && isFemale(r)).length],
      ];
      sexEl.innerHTML = sexKpis.map(([l, v]) => `<article><span>${escapeHtml(l)}</span><strong>${v}</strong></article>`).join('');
    }

    const buildCareerStats = career => {
      const cRows = rows.filter(r => normalize(r.specialty_course) === normalize(career));
      const cAct = cRows.filter(r => r.status !== 'ANULADA');
      const pre = cRows.filter(r => r.status === 'PRE_MATRICULADO').length;
      const conf = cRows.filter(r => r.status === 'CONFIRMADA').length;
      const pend = pre;
      const noCont = cRows.filter(r => r.status === 'NO_CONTINUA').length;
      const men = cAct.filter(isMale).length;
      const women = cAct.filter(isFemale).length;
      const canc = cRows.filter(r => r.status === 'ANULADA').length;
      return { total: cAct.length, pre, conf, pend, noCont, men, women, canc };
    };

    const renderCareerGroup = (targetId, careers, extraRowsHtml = '') => {
      const tb = byId(targetId);
      if (!tb) return;
      const sums = { total: 0, pre: 0, conf: 0, pend: 0, noCont: 0, men: 0, women: 0, canc: 0 };
      const html = careers.map(c => {
        const s = buildCareerStats(c);
        Object.keys(sums).forEach(k => { sums[k] += s[k]; });
        return `<tr><td>${escapeHtml(c)}</td><td>${s.total}</td><td>${s.pre}</td><td>${s.conf}</td><td>${s.pend}</td><td>${s.noCont}</td><td>${s.men}</td><td>${s.women}</td><td>${s.canc}</td></tr>`;
      }).join('');
      tb.innerHTML = `${html}<tr class="pre-dashboard-total"><th>TOTAL</th><th>${sums.total}</th><th>${sums.pre}</th><th>${sums.conf}</th><th>${sums.pend}</th><th>${sums.noCont}</th><th>${sums.men}</th><th>${sums.women}</th><th>${sums.canc}</th></tr>${extraRowsHtml}`;
    };

    renderCareerGroup('preCtrlGeneralBody', generalCareers);

    const unmappedCancelled = cancRows.filter(r => !allCareers.some(c => normalize(c) === normalize(r.specialty_course))).length;
    const specialistExtra = `<tr><td>ANULACIONES SIN ESPECIALIDAD IDENTIFICADA</td><td>${unmappedCancelled}</td><td colspan="7">—</td></tr><tr class="pre-dashboard-total"><th>TOTAL HISTÓRICO (ACTIVAS + ANULADAS)</th><th>${rows.length}</th><th colspan="7">—</th></tr>`;
    renderCareerGroup('preCtrlSpecialistBody', specialistCareers, specialistExtra);

    const matchShift = (r, shKey) => {
      const sh = normalizeUpper(r.shift_name);
      if (shKey === 'SABATINO') return sh === 'SABADO' || sh === 'SABATINO';
      if (shKey === 'DOMINICAL') return sh === 'DOMINGO' || sh === 'DOMINICAL';
      return sh === shKey;
    };
    const shifts = ['MATUTINO', 'VESPERTINO', 'SABATINO', 'DOMINICAL'];

    const globalShiftBody = byId('preCtrlGlobalShiftBody');
    if (globalShiftBody) {
      const gCounts = shifts.map(sh => activeRows.filter(r => matchShift(r, sh)).length);
      const gTotal = gCounts.reduce((a, b) => a + b, 0);
      globalShiftBody.innerHTML = `<tr class="pre-dashboard-total"><th>TOTAL GENERAL</th>${gCounts.map(v => `<th>${v}</th>`).join('')}<th>${gTotal}</th></tr>`;
    }

    const careerShiftBody = byId('preCtrlCareerShiftBody');
    if (careerShiftBody) {
      const sTotals = [0, 0, 0, 0, 0];
      const rowsHtml = allCareers.map(c => {
        const cAct = activeRows.filter(r => normalize(r.specialty_course) === normalize(c));
        const vals = shifts.map(sh => cAct.filter(r => matchShift(r, sh)).length);
        const tot = vals.reduce((a, b) => a + b, 0);
        vals.forEach((v, i) => { sTotals[i] += v; });
        sTotals[4] += tot;
        return `<tr><td>${escapeHtml(c)}</td>${vals.map(v => `<td>${v}</td>`).join('')}<td><strong>${tot}</strong></td></tr>`;
      }).join('');
      careerShiftBody.innerHTML = `${rowsHtml}<tr class="pre-dashboard-total"><th>TOTAL GENERAL</th>${sTotals.map(v => `<th>${v}</th>`).join('')}<th>${sTotals[4]}</th></tr>`;
    }
  }

  function exportPreControlCsv() {
    const rows = state.rows || [];
    const activeRows = rows.filter(r => r.status !== 'ANULADA');
    const allCareers = [
      ...TECHNICAL_OFFER['COMERCIO Y SERVICIO']['TÉCNICO GENERAL'],
      ...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN']['TÉCNICO GENERAL'],
      ...TECHNICAL_OFFER['COMERCIO Y SERVICIO']['TÉCNICO ESPECIALISTA'],
      ...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN']['TÉCNICO ESPECIALISTA'],
    ];
    const headers = ['CARRERA TÉCNICA', 'TOTAL ACTIVAS', 'PRE-MATRICULADO', 'CONFIRMADO', 'NO CONTINÚA', 'VARONES', 'MUJERES', 'ANULADAS', 'MATUTINO', 'VESPERTINO', 'SABATINO', 'DOMINICAL'];
    const matchShift = (r, shKey) => {
      const sh = normalizeUpper(r.shift_name);
      if (shKey === 'SABATINO') return sh === 'SABADO' || sh === 'SABATINO';
      if (shKey === 'DOMINICAL') return sh === 'DOMINGO' || sh === 'DOMINICAL';
      return sh === shKey;
    };
    const data = allCareers.map(c => {
      const cRows = rows.filter(r => normalize(r.specialty_course) === normalize(c));
      const cAct = cRows.filter(r => r.status !== 'ANULADA');
      return [
        c,
        cAct.length,
        cRows.filter(r => r.status === 'PRE_MATRICULADO').length,
        cRows.filter(r => r.status === 'CONFIRMADA').length,
        cRows.filter(r => r.status === 'NO_CONTINUA').length,
        cAct.filter(r => normalize(r.sex) === 'masculino').length,
        cAct.filter(r => normalize(r.sex) === 'femenino').length,
        cRows.filter(r => r.status === 'ANULADA').length,
        cAct.filter(r => matchShift(r, 'MATUTINO')).length,
        cAct.filter(r => matchShift(r, 'VESPERTINO')).length,
        cAct.filter(r => matchShift(r, 'SABATINO')).length,
        cAct.filter(r => matchShift(r, 'DOMINICAL')).length,
      ];
    });
    const csv = '\ufeff' + [headers, ...data].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CONTROL_PREMATRICULAS_${yearNow()}_${localDate()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderDashboard() {
    renderTechOfferDashboard();
    renderPreControlDashboard();
    const kpiContainer = byId('preDashboardKpis');
    if (!kpiContainer) return;
    const isPreMode = state.dashMode === 'prematricula';
    const modeLabelPlural = isPreMode ? 'PRE-MATRÍCULAS' : 'MATRÍCULAS';
    const btnMat = byId('btnTabTechMatriculas');
    const btnPre = byId('btnTabTechPrematriculas');
    if (btnMat) btnMat.className = `action-btn ${!isPreMode ? 'btn-primary-link' : 'btn-refresh'}`;
    if (btnPre) btnPre.className = `action-btn ${isPreMode ? 'btn-primary-link' : 'btn-refresh'}`;
    if (byId('preDashMainTitle')) {
      byId('preDashMainTitle').textContent = isPreMode
        ? `DASHBOARD DE PREMATRÍCULAS — CARRERAS TÉCNICAS ${yearNow()}`
        : `DASHBOARD DE MATRÍCULAS — CARRERAS TÉCNICAS ${yearNow()}`;
    }
    if (byId('preDashTotalCardLabel')) byId('preDashTotalCardLabel').textContent = isPreMode ? 'Pre-matrículas activas' : 'Matrículas activas';
    if (byId('preDashEnrolledColHeader')) byId('preDashEnrolledColHeader').textContent = modeLabelPlural;

    const activeRows = state.rows.filter(row => {
      if (row.status === 'ANULADA' || row.status === 'NO_CONTINUA') return false;
      return isPreMode ? row.status === 'PRE_MATRICULADO' : row.status === 'CONFIRMADA';
    });
    const count = predicate => state.rows.filter(predicate).length;
    const countActive = predicate => activeRows.filter(predicate).length;
    const generalType = 'TÉCNICO GENERAL';
    const specialistType = 'TÉCNICO ESPECIALISTA';
    const commerceCount = countActive(row => (row.technical_sector || inferSector(row.specialty_course)) === 'COMERCIO Y SERVICIO');
    const industryCount = countActive(row => (row.technical_sector || inferSector(row.specialty_course)) === 'INDUSTRIA Y CONSTRUCCIÓN');
    const kpis = [
      ['TOTAL PRE-MATRÍCULAS', activeRows.length],
      ['COMERCIO Y SERVICIO', commerceCount],
      ['INDUSTRIA Y CONSTRUCCIÓN', industryCount],
      ['TÉCNICOS GENERALES', countActive(row => row.training_type === generalType)],
      ['TÉCNICOS ESPECIALISTAS', countActive(row => row.training_type === specialistType)],
      ['VARONES', countActive(row => normalize(row.sex) === 'masculino')],
      ['MUJERES', countActive(row => normalize(row.sex) === 'femenino')],
      ['ANULADAS', count(row => row.status === 'ANULADA')],
    ];
    kpiContainer.innerHTML = kpis.map(([label, value]) => `<article><span>${escapeHtml(label)}</span><strong>${value}</strong></article>`).join('');
    const dashboardShifts = ['MATUTINO', 'VESPERTINO', 'SÁBADO', 'DOMINGO'];
    const activeCourseRows = course => activeRows.filter(row => normalize(row.specialty_course) === normalize(course));
    const shiftValue = (course, shift) => activeCourseRows(course).filter(row => {
      const sh = normalizeUpper(row.shift_name);
      if (shift === 'SÁBADO') return sh === 'SABADO' || sh === 'SABATINO' || sh === 'SABADO Y DOMINGO';
      if (shift === 'DOMINGO') return sh === 'DOMINGO' || sh === 'DOMINICAL' || sh === 'SABADO Y DOMINGO';
      return sh === normalizeUpper(shift);
    }).length;
    const renderShiftTable = (targetId, courses) => {
      const target = byId(targetId);
      if (!target) return;
      const totals = [0, 0, 0, 0, 0];
      const body = courses.map(course => {
        const values = dashboardShifts.map(shift => shiftValue(course, shift));
        const uniqueTotal = activeCourseRows(course).length;
        values.forEach((value, index) => { totals[index] += value; });
        totals[4] += uniqueTotal;
        return `<tr><td>${escapeHtml(course)}</td>${values.map(value => `<td>${value}</td>`).join('')}<td>${uniqueTotal}</td></tr>`;
      }).join('');
      target.innerHTML = `${body}<tr class="pre-dashboard-total"><th>TOTAL DEL SECTOR</th>${totals.map(value => `<th>${value}</th>`).join('')}</tr>`;
    };
    const commerce = [...TECHNICAL_OFFER['COMERCIO Y SERVICIO'][generalType], ...TECHNICAL_OFFER['COMERCIO Y SERVICIO'][specialistType]];
    const industry = [...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN'][generalType], ...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN'][specialistType]];
    renderShiftTable('preDashboardCommerce', commerce);
    renderShiftTable('preDashboardIndustry', industry);
  }

  function hasDocGroup(docs, group) {
    const norm = (Array.isArray(docs) ? docs : []).map(normalize);
    if (group === 'cedula') return norm.some(d => d.includes('cedula') || d.includes('partida'));
    if (group === 'diploma') return norm.some(d => d.includes('diploma') || d.includes('certificado'));
    if (group === 'photo') return norm.some(d => d.includes('fotografia'));
    if (group === 'other') return norm.some(d => d.includes('otro') || d.includes('pasaporte'));
    return false;
  }

  function renderRows() {
    const body = byId('preTableBody');
    const term = normalize(byId('preListSearch')?.value || '');
    const status = byId('preListStatus')?.value || '';
    const active = state.rows.filter(row => row.status !== 'ANULADA');
    if (byId('preCountTotal')) byId('preCountTotal').textContent = String(state.rows.length);
    if (byId('preCountConfirmed')) byId('preCountConfirmed').textContent = String(active.filter(row => row.status === 'CONFIRMADA').length);
    if (byId('preCountPending')) byId('preCountPending').textContent = String(active.filter(row => row.status === 'PRE_MATRICULADO').length);
    if (byId('preCountNoContinue')) byId('preCountNoContinue').textContent = String(state.rows.filter(row => row.status === 'NO_CONTINUA').length);
    if (byId('preCountCancelled')) byId('preCountCancelled').textContent = String(state.rows.filter(row => row.status === 'ANULADA').length);
    if (byId('preCountGeneral')) byId('preCountGeneral').textContent = String(state.rows.filter(row => row.training_type === 'TÉCNICO GENERAL').length);
    if (byId('preCountSpecialist')) byId('preCountSpecialist').textContent = String(state.rows.filter(row => row.training_type === 'TÉCNICO ESPECIALISTA').length);
    if (byId('preCountMen')) byId('preCountMen').textContent = String(state.rows.filter(row => normalize(row.sex) === 'masculino').length);
    if (byId('preCountWomen')) byId('preCountWomen').textContent = String(state.rows.filter(row => normalize(row.sex) === 'femenino').length);
    if (byId('preRegisterYear')) byId('preRegisterYear').textContent = yearNow();
    renderDashboard();
    if (!body) return;
    const filtered = state.rows.filter(row => {
      if (status && row.status !== status) return false;
      const searchable = normalize(`${formatCode(row)} ${fullName(row)} ${row.identity_number || ''} ${row.specialty_course || ''} ${row.attending_staff_name || ''}`);
      return !term || searchable.includes(term);
    });
    if (byId('preListCount')) {
      byId('preListCount').textContent = `${filtered.length} registro(s) · ${active.filter(row => row.status === 'PRE_MATRICULADO').length} pendientes · ${active.filter(row => row.status === 'CONFIRMADA').length} confirmadas`;
    }
    if (!filtered.length) {
      body.innerHTML = '<tr><td colspan="47" class="pre-empty">No hay registros que coincidan con la búsqueda.</td></tr>';
      return;
    }
    const dateTime = value => value ? new Date(value).toLocaleString('es-NI') : '—';
    const cell = value => `<td>${escapeHtml(value || '—')}</td>`;
    body.innerHTML = filtered.map(row => {
      const docs = Array.isArray(row.documents_presented) ? row.documents_presented : [];
      const pending = [
        ['cedula', 'Cédula / partida'],
        ['diploma', 'Diploma / constancia'],
        ['photo', 'Fotografía'],
      ].filter(([group]) => !hasDocGroup(docs, group)).map(([, label]) => label).join(', ') || 'NINGUNO';
      const prior = row.previous_status ? statusLabel(row.previous_status) : '—';
      const canConfirm = row.status === 'PRE_MATRICULADO';
      const canTransfer = row.status !== 'ANULADA';
      return `<tr>
        ${cell(formatCode(row))}${cell(row.application_date)}${cell(row.first_name)}${cell(row.second_name)}${cell(row.last_name)}${cell(row.second_last_name)}${cell(row.identity_number)}${cell(row.phone)}${cell(row.email)}${cell(row.home_department)}${cell(row.home_municipality)}${cell(row.training_type)}${cell(row.specialty_course)}${cell(row.modality)}${cell(row.shift_name)}<td><span class="pre-state${row.status === 'ANULADA' || row.status === 'NO_CONTINUA' ? ' cancelled' : ''}">${escapeHtml(statusLabel(row.status))}</span></td>${cell(pending)}${cell(row.observations)}${cell(row.birth_date)}${cell(row.nationality)}${cell(row.sex)}${cell(row.marital_status)}${cell(row.academic_level)}${cell(row.community_neighborhood)}${cell(row.residence_area)}${cell(row.address)}${cell(row.disability_condition)}${cell(row.emergency_contact_name)}${cell(row.emergency_contact_relationship)}${cell(row.emergency_contact_phone)}${cell(row.emergency_contact_address)}${cell(row.class_group)}${cell(row.tentative_start_date)}${cell(row.preferred_schedule)}${cell(row.campus_classroom)}${cell(row.enrollment_channel)}${cell(row.attending_staff_name)}${cell(row.followup_contact_phone)}${cell(hasDocGroup(docs, 'cedula') ? 'SÍ' : 'NO')}${cell(hasDocGroup(docs, 'diploma') ? 'SÍ' : 'NO')}${cell(hasDocGroup(docs, 'photo') ? 'SÍ' : 'NO')}${cell(hasDocGroup(docs, 'other') ? 'SÍ' : 'NO')}${cell(dateTime(row.cancelled_at))}${cell(row.cancellation_reason)}${cell(row.cancelled_by_name || row.cancelled_by)}${cell(prior)}<td class="pre-row-actions"><button type="button" class="pre-row-action" data-pre-load="${escapeHtml(row.id)}">Cargar ficha</button><button type="button" class="pre-row-action" data-pre-print="${escapeHtml(row.id)}">Imprimir</button><button type="button" class="pre-row-action" style="background:#ccfbf1;color:#115e59;border-color:#5eead4;" data-pre-print-ficha="${escapeHtml(row.id)}">Ficha Matrícula</button>${canConfirm ? `<button type="button" class="pre-row-action" style="background:#dcfce7;color:#166534;border-color:#86efac;" data-pre-confirm="${escapeHtml(row.id)}">✓ Confirmar</button>` : ''}${canTransfer ? `<button type="button" class="pre-row-action" style="background:#e0f2fe;color:#075985;border-color:#7dd3fc;" data-pre-to-clm="${escapeHtml(row.id)}">→ Pasar a CLM</button>` : ''}</td>
      </tr>`;
    }).join('');
    body.querySelectorAll('[data-pre-load]').forEach(button => button.addEventListener('click', () => {
      const row = state.rows.find(item => item.id === button.dataset.preLoad);
      if (!row) return;
      if (document.body.dataset.preView) {
        window.location.href = `prematriculas.html?cargar=${encodeURIComponent(row.id)}`;
        return;
      }
      populate(row);
      if (byId('preRegistryModal')) byId('preRegistryModal').hidden = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
    body.querySelectorAll('[data-pre-print]').forEach(button => button.addEventListener('click', () => {
      const row = state.rows.find(item => item.id === button.dataset.prePrint);
      if (!row) return;
      if (document.body.dataset.preView) {
        window.location.href = `prematriculas.html?cargar=${encodeURIComponent(row.id)}&imprimir=1`;
        return;
      }
      populate(row);
      applyEnrollmentSheetPrintMode(false);
      if (byId('preRegistryModal')) byId('preRegistryModal').hidden = true;
      window.setTimeout(() => window.print(), 120);
    }));
    body.querySelectorAll('[data-pre-print-ficha]').forEach(button => button.addEventListener('click', () => {
      const row = state.rows.find(item => item.id === button.dataset.prePrintFicha);
      if (!row) return;
      if (!isTechnicalCareerRecord(row.specialty_course, row.training_type)) {
        return feedback('La Ficha de Matrícula desde Prematrícula aplica únicamente a Carreras Técnicas.', 'error');
      }
      if (document.body.dataset.preView) {
        window.location.href = `prematriculas.html?cargar=${encodeURIComponent(row.id)}&imprimir_ficha=1`;
        return;
      }
      populate(row);
      applyEnrollmentSheetPrintMode(true);
      if (byId('preRegistryModal')) byId('preRegistryModal').hidden = true;
      window.setTimeout(() => window.print(), 120);
    }));
    body.querySelectorAll('[data-pre-confirm]').forEach(button => button.addEventListener('click', async () => {
      const row = state.rows.find(item => item.id === button.dataset.preConfirm);
      if (!row) return;
      if (!window.confirm(`¿Confirmar la pre-matrícula ${formatCode(row)} de ${fullName(row)}?`)) return;
      button.disabled = true;
      button.textContent = 'Confirmando…';
      try {
        if (state.mode === 'supabase') {
          const { error } = await state.bridge.supabase
            .from('technical_pre_enrollments')
            .update({ status: 'CONFIRMADA', last_change_reason: 'Confirmada en 1 clic desde Registro General' })
            .eq('id', row.id)
            .neq('status', 'ANULADA');
          if (error) throw error;
        } else {
          const rows = localRows();
          const idx = rows.findIndex(r => r.id === row.id);
          if (idx >= 0) {
            rows[idx].status = 'CONFIRMADA';
            rows[idx].last_change_reason = 'Confirmada en 1 clic desde Registro General';
            rows[idx].updated_at = new Date().toISOString();
            saveLocalRows(rows);
          }
        }
        await loadRows();
      } catch (err) {
        window.alert(`No se pudo confirmar: ${err?.message || err}`);
        button.disabled = false;
        button.textContent = '✓ Confirmar';
      }
    }));
    body.querySelectorAll('[data-pre-to-clm]').forEach(button => button.addEventListener('click', () => {
      const row = state.rows.find(item => item.id === button.dataset.preToClm);
      if (!row) return;
      try {
        sessionStorage.setItem('clm2027_transfer_from_pre', JSON.stringify(row));
      } catch {}
      window.location.href = 'matriculas.html';
    }));
  }

  function findRecord(query) {
    const q = normalize(query);
    if (!q) return null;
    return state.rows.find(row => normalize(formatCode(row)) === q)
      || state.rows.find(row => clean(row.sequence_number) && normalize(String(row.sequence_number)) === q)
      || state.rows.find(row => normalize(row.identity_number) === q)
      || state.rows.find(row => normalize(fullName(row)).includes(q)) || null;
  }

  function duplicateRecord(payload, excludeId = null) {
    const identity = normalizeIdentity(payload.identity_number);
    const course = normalize(payload.specialty_course);
    if (!identity || !course) return null;
    return state.rows.find(row => row.id !== excludeId && row.status !== 'ANULADA' && row.status !== 'NO_CONTINUA'
      && normalizeIdentity(row.identity_number) === identity
      && normalize(row.specialty_course) === course) || null;
  }

  async function createRecord(payload) {
    const duplicate = duplicateRecord(payload);
    if (duplicate) throw new Error(`La identificación ya tiene un registro activo en esta carrera (${formatCode(duplicate)}). Recupere esa ficha para consultarla o actualizarla.`);
    const initialStatus = getTechPageMode() === 'matricula' ? 'CONFIRMADA' : 'PRE_MATRICULADO';
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase
        .from('technical_pre_enrollments')
        .insert({ ...payload, academic_year: yearNow(), status: initialStatus })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const rows = localRows();
    const year = yearNow();
    const number = rows.filter(r => Number(r.academic_year) === Number(year)).reduce((max, r) => Math.max(max, Number(r.sequence_number) || 0), 0) + 1;
    const row = {
      ...payload,
      id: crypto.randomUUID?.() || `pre-${Date.now()}`,
      academic_year: year,
      sequence_number: number,
      status: initialStatus,
      registered_by: state.profile?.id || state.profile?.email,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    rows.push(row);
    saveLocalRows(rows);
    addLocalAudit('CREATE', null, row, null);
    if (!navigator.onLine) {
      window.CLMOffline?.enqueue({
        kind: 'PRE_CREATE',
        payload: { ...payload, academic_year: year, status: initialStatus },
      });
    }
    return row;
  }

  async function updateRecord(payload, reason) {
    const duplicate = duplicateRecord(payload, state.current?.id);
    if (duplicate) throw new Error(`La identificación ya tiene una pre-matrícula activa en esta carrera (${formatCode(duplicate)}).`);
    if (state.mode === 'supabase' && navigator.onLine) {
      const { data, error } = await state.bridge.supabase
        .from('technical_pre_enrollments')
        .update({ ...payload, last_change_reason: reason })
        .eq('id', state.current.id)
        .neq('status', 'ANULADA')
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const rows = localRows();
    const index = rows.findIndex(r => r.id === state.current.id);
    if (index < 0 || rows[index].status === 'ANULADA') throw new Error('No se encontró una pre-matrícula activa para actualizar.');
    const oldRow = rows[index];
    const row = {
      ...oldRow,
      ...payload,
      last_change_reason: reason,
      updated_at: new Date().toISOString(),
      updated_by: state.profile?.id || state.profile?.email,
    };
    rows[index] = row;
    saveLocalRows(rows);
    addLocalAudit('UPDATE', oldRow, row, reason);
    if (!navigator.onLine) {
      window.CLMOffline?.enqueue({
        kind: 'PRE_UPDATE',
        id: row.id,
        payload,
        reason,
      });
    }
    return row;
  }

  async function cancelRecord(reason) {
    if (state.mode === 'supabase' && navigator.onLine) {
      const { data, error } = await state.bridge.supabase
        .from('technical_pre_enrollments')
        .update({ status: 'ANULADA', cancellation_reason: reason })
        .eq('id', state.current.id)
        .neq('status', 'ANULADA')
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const rows = localRows();
    const index = rows.findIndex(r => r.id === state.current.id);
    if (index < 0 || rows[index].status === 'ANULADA') throw new Error('No se encontró una pre-matrícula activa para anular.');
    const oldRow = rows[index];
    const row = {
      ...oldRow,
      status: 'ANULADA',
      previous_status: oldRow.status,
      cancellation_reason: reason,
      cancelled_at: new Date().toISOString(),
      cancelled_by: state.profile?.id || state.profile?.email,
      cancelled_by_name: resolveOfficialName(state.profile),
      updated_at: new Date().toISOString(),
    };
    rows[index] = row;
    saveLocalRows(rows);
    addLocalAudit('CANCEL', oldRow, row, reason);
    if (!navigator.onLine) {
      window.CLMOffline?.enqueue({
        kind: 'PRE_CANCEL',
        id: row.id,
        reason,
      });
    }
    return row;
  }

  async function afterWrite(row, message) {
    state.current = row;
    setCurrent(row);
    await loadRows();
    if (state.channel) state.channel.postMessage({ type: 'refresh', id: row.id });
    feedback(`${message}: ${formatCode(row)} (${resolveOfficialName(state.profile)} · ${formatDateTimeEs(row.updated_at || row.created_at)}).`, 'success');
  }

  function exportCsv() {
    const headers = [
      'N.º PRE-MATRÍCULA', 'FECHA', 'PRIMER NOMBRE', 'SEGUNDO NOMBRE', 'PRIMER APELLIDO', 'SEGUNDO APELLIDO',
      'TIPO DE IDENTIFICACIÓN', 'IDENTIFICACIÓN', 'TELÉFONO CELULAR', 'TELÉFONO DOMICILIO', 'CORREO',
      'DEPARTAMENTO', 'MUNICIPIO', 'DISTRITO', 'TIPO DE FORMACIÓN', 'SECTOR', 'ESPECIALIDAD / CURSO',
      'MODALIDAD', 'TURNO', 'DÍAS DE CLASES', 'TIPO DE BECA', 'ES REPITENTE', 'ESTADO',
      'DOCUMENTOS PENDIENTES', 'OBSERVACIONES', 'FECHA DE NACIMIENTO', 'LUGAR DE NACIMIENTO',
      'NACIONALIDAD', 'SEXO', 'ESTADO CIVIL', 'ETNIA', 'IDIOMA', 'NIVEL ACADÉMICO',
      'PROFESIÓN U OFICIO', '¿TRABAJA?', 'NÚM. PERSONAS HOGAR', 'COMUNIDAD / BARRIO', 'ÁREA',
      'DIRECCIÓN DOMICILIAR', 'DISCAPACIDAD / CONDICIÓN', 'CONTACTO DE EMERGENCIA', 'PARENTESCO',
      'TELÉFONO EMERGENCIA', 'DIRECCIÓN / REFERENCIA', 'GRUPO', 'FECHA TENTATIVA DE INICIO',
      'HORARIO PREFERIDO', 'SEDE / AULA', 'CANAL DE PRE-MATRÍCULA', 'RESPONSABLE QUE ATIENDE',
      'TELÉFONO / CONTACTO SEGUIMIENTO', 'DOCUMENTOS PRESENTADOS',
      'FECHA / HORA DE ANULACIÓN', 'MOTIVO DE ANULACIÓN', 'ANULADO POR', 'ESTADO ANTERIOR',
    ];
    const rows = state.rows.map(row => {
      const docs = Array.isArray(row.documents_presented) ? row.documents_presented : [];
      const pending = [
        ['cedula', 'Cédula / partida'],
        ['diploma', 'Diploma / constancia'],
        ['photo', 'Fotografía'],
      ].filter(([group]) => !hasDocGroup(docs, group)).map(([, label]) => label).join(', ') || 'NINGUNO';
      return [
        formatCode(row), row.application_date, row.first_name, row.second_name, row.last_name, row.second_last_name,
        row.identification_type, row.identity_number, row.phone, row.home_phone, row.email,
        row.home_department, row.home_municipality, row.district, row.training_type, row.technical_sector, row.specialty_course,
        row.modality, row.shift_name, row.class_days, row.scholarship_type, row.is_repeater ? 'SÍ' : 'NO', statusLabel(row.status),
        pending, row.observations, row.birth_date, row.birth_place,
        row.nationality, row.sex, row.marital_status, row.ethnicity, row.language, row.academic_level,
        row.profession_occupation, row.is_working, row.household_members_count, row.community_neighborhood, row.residence_area,
        row.address, row.disability_condition, row.emergency_contact_name, row.emergency_contact_relationship,
        row.emergency_contact_phone, row.emergency_contact_address, row.class_group, row.tentative_start_date,
        row.preferred_schedule, row.campus_classroom, row.enrollment_channel, row.attending_staff_name,
        row.followup_contact_phone, docs.join('; '),
        row.cancelled_at, row.cancellation_reason, row.cancelled_by_name || row.cancelled_by,
        row.previous_status ? statusLabel(row.previous_status) : '',
      ];
    });
    const csv = '\ufeff' + [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `REGISTRO_PREMATRICULAS_${yearNow()}_${localDate()}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  async function loadAudit() {
    if (!state.permissions?.viewPreEnrollmentAudit) throw new Error('Su rol no tiene acceso a la auditoría de prematrículas.');
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase
        .from('technical_pre_enrollment_audit')
        .select('*')
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      state.auditRows = data || [];
    } else {
      try { state.auditRows = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]').reverse(); } catch { state.auditRows = []; }
    }
    const body = byId('preAuditBody');
    if (!body) return;
    if (!state.auditRows.length) { body.innerHTML = '<tr><td colspan="6">No hay operaciones auditadas.</td></tr>'; return; }
    body.innerHTML = state.auditRows.map((event, index) => {
      const code = event.code || `PM-${event.academic_year || event.new_values?.academic_year || ''}-${String(event.sequence_number || event.new_values?.sequence_number || '').padStart(4, '0')}`;
      const actor = event.actor || event.actor_id || 'Cuenta institucional';
      return `<tr><td>${escapeHtml(event.occurred_at || '—')}</td><td><strong>${escapeHtml(code)}</strong></td><td>${escapeHtml(event.operation || '—')}</td><td>${escapeHtml(actor)}</td><td>${escapeHtml(event.reason || '—')}</td><td><button type="button" class="pre-row-action" data-pre-audit-detail="${index}">Ver ficha</button></td></tr>`;
    }).join('');
    body.querySelectorAll('[data-pre-audit-detail]').forEach(button => button.addEventListener('click', () => {
      const event = state.auditRows[Number(button.dataset.preAuditDetail)];
      byId('preAuditJson').textContent = JSON.stringify({
        operation: event.operation,
        occurred_at: event.occurred_at,
        actor: event.actor || event.actor_id,
        reason: event.reason,
        old_values: event.old_values || null,
        new_values: event.new_values || null,
      }, null, 2);
      byId('preAuditDetailModal').hidden = false;
    }));
  }

  function renderCancellations() {
    const body = byId('preCancellationsBody');
    if (!body) return;
    const rows = state.rows.filter(row => row.status === 'ANULADA').sort((a, b) => String(b.cancelled_at || '').localeCompare(String(a.cancelled_at || '')));
    if (!rows.length) { body.innerHTML = '<tr><td colspan="8" class="pre-empty">No hay pre-matrículas anuladas.</td></tr>'; return; }
    const cell = value => `<td>${escapeHtml(value || '—')}</td>`;
    body.innerHTML = rows.map(row => `<tr>${cell(formatCode(row))}${cell(fullName(row))}${cell(row.specialty_course)}${cell(row.shift_name)}${cell(row.cancelled_at ? new Date(row.cancelled_at).toLocaleString('es-NI') : '')}${cell(row.cancellation_reason)}${cell(row.cancelled_by_name || row.cancelled_by)}${cell(row.previous_status ? statusLabel(row.previous_status) : '')}</tr>`).join('');
  }

  function applyRoleVisibility() {
    document.querySelectorAll('[data-module]').forEach(el => {
      el.hidden = !state.permissions?.nav?.includes(el.dataset.module);
    });
    const writable = canRegister();
    const officialName = resolveOfficialName(state.profile);
    if (byId('preNew')) byId('preNew').disabled = !writable;
    if (byId('preSave')) byId('preSave').disabled = !writable;
    if (byId('prePanelUser')) byId('prePanelUser').textContent = officialName;
    const emailEl = byId('prePanelEmail');
    const emailRow = byId('prePanelEmailRow');
    if (emailEl && emailRow) {
      if (state.profile?.email) {
        emailEl.textContent = state.profile.email;
        emailRow.hidden = false;
      } else {
        emailEl.textContent = '—';
        emailRow.hidden = true;
      }
    }
    if (byId('preUserName')) byId('preUserName').textContent = officialName;
    if (byId('preUserRole')) byId('preUserRole').textContent = state.permissions?.label || state.profile?.role || '—';
    if (byId('preUserAvatar')) byId('preUserAvatar').textContent = window.CLMAuth?.getInitials(officialName) || 'US';
    if (byId('preSheetCode')) byId('preSheetCode').textContent = makePreSheetCode(state.profile);
  }

  async function init(bridge = null) {
    if (state.initialized) return;
    state.initialized = true;
    state.bridge = bridge;
    const localProfile = window.CLMAuth?.readLocalSession?.();
    if (!navigator.onLine) {
      state.profile = localProfile;
      state.mode = 'local';
      if (!state.profile) { window.location.replace('login.html'); return; }
    }
    if (!state.profile && bridge?.supabase && bridge.isSupabaseConfigured) {
      const { data: { session } } = await bridge.supabase.auth.getSession();
      if (session) {
        let profile = null;
        const { data: profileData, error: profileError } = await bridge.supabase.rpc('technical_pre_enrollment_session_profile');
        if (!profileError && profileData) {
          profile = Array.isArray(profileData) ? profileData[0] : profileData;
        }
        if (!profile) {
          const { data: fallbackProf } = await bridge.supabase
            .from('profiles')
            .select('id,email,full_name,role,active')
            .eq('id', session.user.id)
            .maybeSingle();
          if (fallbackProf?.active) {
            profile = {
              user_id: fallbackProf.id,
              email: fallbackProf.email,
              full_name: fallbackProf.full_name,
              role: fallbackProf.role,
            };
          }
        }
        if (!profile || profile.user_id !== session.user.id) {
          feedback('La cuenta no tiene un perfil activo para Prematrícula Técnica. Consulte al administrador.', 'error');
          return;
        }
        state.profile = {
          id: profile.user_id,
          email: profile.email,
          full_name: profile.full_name,
          role: profile.role,
          active: true,
        };
        state.mode = 'supabase';
        await window.CLMAuth?.syncUserPermissionsFromSupabase?.(bridge.supabase, state.profile);
      }
    }
    if (!state.profile) { state.profile = localProfile; state.mode = 'local'; }
    if (!state.profile) { window.location.replace('login.html'); return; }
    state.permissions = window.CLMAuth?.getPermissionsForUser(state.profile) || {};
    if (!state.permissions.nav?.includes('prematriculas') || !state.permissions.consultPreEnrollments) {
      window.location.replace('panel.html');
      return;
    }

    initializeTechnicalOfferControls();
    setupSheetCombos();
    applyRoleVisibility();

    const status = byId('preConnectionStatus');
    if (status) {
      status.textContent = state.mode === 'supabase' ? '● Conectado' : 'Modo local · Prematrícula Técnica';
      status.classList.toggle('is-online', state.mode === 'supabase');
      status.classList.toggle('online', state.mode === 'supabase');
    }

    if (byId('attending_staff_name')) byId('attending_staff_name').value = resolveOfficialName(state.profile);
    if (byId('application_date')) byId('application_date').value = localDate();
    if (byId('application_date_print')) byId('application_date_print').value = localDate();
    if (byId('campus_classroom') && !clean(byId('campus_classroom').value)) {
      byId('campus_classroom').value = DEFAULT_CAMPUS;
    }
    if (byId('observations') && document.body.classList.contains('pre-sheet-mode') && getTechPageMode() === 'prematricula' && !clean(byId('observations').value)) {
      byId('observations').value = DEFAULT_PROVISIONAL_NOTE;
    }
    autoSizeObservations();
    setCurrent(null);

    await loadRows().catch(error => feedback(`No se pudo cargar el registro: ${error.message || error}`, 'error'));

    const standaloneView = document.body.dataset.preView;
    if (standaloneView) {
      document.querySelector('.pre-page')?.setAttribute('hidden', '');
      const targetId = { dashboard: 'preDashboardModal', control: 'preControlModal', registro: 'preRegistryModal', anulaciones: 'preCancellationsModal' }[standaloneView];
      const targetEl = targetId ? byId(targetId) : null;
      const mainContent = document.querySelector('.main-content');
      if (targetEl) {
        if (mainContent && targetEl.parentElement !== mainContent) {
          const copyrightFooter = mainContent.querySelector('#clmCopyrightFooter');
          if (copyrightFooter) mainContent.insertBefore(targetEl, copyrightFooter);
          else mainContent.appendChild(targetEl);
        }
        targetEl.hidden = false;
        targetEl.classList.add('pre-page-view');
      }
      const viewTitle = ({
        dashboard: 'Dashboard de Carreras Técnicas',
        control: 'Control Automático de Pre-Matrículas 2027',
        registro: 'Registro general de Carreras Técnicas',
        anulaciones: 'Anulaciones de Carreras Técnicas',
      }[standaloneView] || 'Prematrícula Técnica');
      document.title = `${viewTitle} · Prematrícula Técnica`;
      const topH1 = document.querySelector('.topbar h1');
      if (topH1) topH1.textContent = viewTitle;
      const topBreadcrumb = document.querySelector('.topbar .breadcrumb');
      if (topBreadcrumb) topBreadcrumb.textContent = `Formación técnica / ${viewTitle}`;
      document.querySelectorAll('.pre-subnav').forEach(link => {
        link.classList.toggle('active', link.id === ({ dashboard: 'preDashboardNav', control: 'preControlNav', registro: 'preRegistryNav', anulaciones: 'preCancellationsNav' }[standaloneView]));
      });
    } else {
      const params = new URLSearchParams(window.location.search);
      const loadId = params.get('cargar');
      if (loadId) {
        const found = state.rows.find(item => String(item.id) === String(loadId)) || findRecord(loadId);
        if (found) {
          populate(found);
          if (params.get('imprimir') === '1') {
            applyEnrollmentSheetPrintMode(false);
            window.setTimeout(() => window.print(), 180);
          } else if (params.get('imprimir_ficha') === '1' && isTechnicalCareerRecord(found.specialty_course, found.training_type)) {
            applyEnrollmentSheetPrintMode(true);
            window.setTimeout(() => window.print(), 180);
          }
        }
      }
    }

    ['phone', 'home_phone', 'emergency_contact_phone'].forEach(id => {
      byId(id)?.addEventListener('input', syncFollowupContactPhone);
      byId(id)?.addEventListener('change', syncFollowupContactPhone);
    });

    ['application_date', 'birth_date', 'tentative_start_date', 'specialty_course'].forEach(id => {
      byId(id)?.addEventListener('change', syncPrintMirrors);
    });

    byId('specialty_course')?.addEventListener('change', () => {
      const courseName = clean(byId('specialty_course')?.value);
      const shiftName = clean(byId('shift_name')?.value);
      const match = window.CLMCatalog?.findCourseMatch?.(courseName, shiftName);
      if (match?.ubicacion && byId('classroom_location')) {
        byId('classroom_location').value = match.ubicacion;
      }
    });

    byId('btnLookupCse')?.addEventListener('click', () => {
      const names = [byId('first_name')?.value, byId('second_name')?.value].filter(v => String(v || '').trim()).join(' ').trim();
      const lasts = [byId('last_name')?.value, byId('second_last_name')?.value].filter(v => String(v || '').trim()).join(' ').trim();
      const full = `${names} ${lasts}`.trim();
      if (full && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(full).catch(() => {});
        feedback(`Se abrió el CSE en ventana nueva. Nombre copiado: ${full}`, 'success');
      } else {
        feedback('Se abrió la consulta oficial de Código de Persona del CSE.');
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

    byId('preNew')?.addEventListener('click', resetForm);
    byId('preSave')?.addEventListener('click', async () => {
      if (!canRegister() && !state.current) return feedback('Su rol no permite crear pre-matrículas.', 'error');
      if (byId('preForm') && !byId('preForm').reportValidity()) return;
      try {
        const payload = collectForm();
        if (!state.current) await afterWrite(await createRecord(payload), 'Pre-matrícula guardada');
        else {
          if (!canChange(state.current)) return feedback('Su rol no permite modificar esta ficha.', 'error');
          state.pendingEdit = payload;
          byId('preReason').value = '';
          byId('preReasonModal').hidden = false;
        }
      } catch (error) {
        feedback(`No se pudo guardar: ${error.message || error}`, 'error');
      }
    });

    byId('preReasonConfirm')?.addEventListener('click', async () => {
      const reason = clean(byId('preReason').value);
      if (reason.length < 5) return feedback('El motivo de actualización debe tener al menos 5 caracteres.', 'warning');
      try {
        const row = await updateRecord(state.pendingEdit, reason);
        byId('preReasonModal').hidden = true;
        state.pendingEdit = null;
        await afterWrite(row, 'Pre-matrícula actualizada');
      } catch (error) {
        feedback(`No se pudo actualizar: ${error.message || error}`, 'error');
      }
    });
    byId('preReasonBack')?.addEventListener('click', () => { byId('preReasonModal').hidden = true; state.pendingEdit = null; });

    byId('preCancel')?.addEventListener('click', () => {
      if (!state.current || !canCancel(state.current)) return;
      byId('preCancelReason').value = '';
      byId('preCancelModal').hidden = false;
    });
    byId('preCancelBack')?.addEventListener('click', () => { byId('preCancelModal').hidden = true; });
    byId('preCancelConfirm')?.addEventListener('click', async () => {
      const reason = clean(byId('preCancelReason').value);
      if (reason.length < 5) return feedback('El motivo de anulación debe tener al menos 5 caracteres.', 'warning');
      try {
        const row = await cancelRecord(reason);
        byId('preCancelModal').hidden = true;
        await afterWrite(row, 'Pre-matrícula anulada y conservada en auditoría');
      } catch (error) {
        feedback(`No se pudo anular: ${error.message || error}`, 'error');
      }
    });

    byId('preRecover')?.addEventListener('click', () => {
      const row = findRecord(byId('preSearch')?.value);
      if (!row) return feedback('No se encontró una pre-matrícula con ese código, identificación o nombre.', 'warning');
      populate(row);
    });
    byId('preSearch')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); byId('preRecover')?.click(); }
    });

    byId('preOpenList')?.addEventListener('click', () => { window.location.href = 'prematricula-registro.html'; });
    byId('preRegistryNav')?.addEventListener('click', event => { event.preventDefault(); window.location.href = 'prematricula-registro.html'; });
    byId('preDashboardNav')?.addEventListener('click', event => { event.preventDefault(); window.location.href = 'prematricula-dashboard.html'; });
    byId('preControlNav')?.addEventListener('click', event => { event.preventDefault(); window.location.href = 'prematricula-control.html'; });
    byId('btnPreControlRefresh')?.addEventListener('click', () => loadRows().catch(error => feedback(`No se pudo actualizar: ${error.message || error}`, 'error')));
    byId('btnPreControlExportCsv')?.addEventListener('click', exportPreControlCsv);
    byId('btnPreControlPrint')?.addEventListener('click', () => window.print());
    byId('preDashboardClose')?.addEventListener('click', () => {
      if (document.body.dataset.preView) window.location.href = 'prematriculas.html';
      else byId('preDashboardModal').hidden = true;
    });
    byId('preDashboardModal')?.addEventListener('click', event => {
      if (event.target === byId('preDashboardModal')) byId('preDashboardModal').hidden = true;
    });
    byId('btnTabTechMatriculas')?.addEventListener('click', () => {
      state.dashMode = 'matricula';
      renderTechOfferDashboard();
    });
    byId('btnTabTechPrematriculas')?.addEventListener('click', () => {
      state.dashMode = 'prematricula';
      renderTechOfferDashboard();
    });
    byId('preDashboardRefresh')?.addEventListener('click', () => loadRows().catch(error => feedback(`No se pudo actualizar el dashboard: ${error.message || error}`, 'error')));
    byId('btnPreDashRefresh')?.addEventListener('click', () => loadRows().catch(error => feedback(`No se pudo actualizar el dashboard: ${error.message || error}`, 'error')));
    byId('btnPreAddCareer')?.addEventListener('click', () => openPreCareerEditor(null));
    byId('btnPreExportTechExcel')?.addEventListener('click', exportTechOfferCsv);
    byId('btnPrePrintTechDash')?.addEventListener('click', () => window.print());
    ['preDashSearch', 'preDashTypeFilter', 'preDashSectorFilter', 'preDashTurnoFilter', 'preDashEstadoFilter'].forEach(id => {
      byId(id)?.addEventListener('input', renderTechOfferDashboard);
      byId(id)?.addEventListener('change', renderTechOfferDashboard);
    });
    byId('btnClosePreCareerEditor')?.addEventListener('click', () => { if (byId('preCareerEditorModal')) byId('preCareerEditorModal').hidden = true; });
    byId('btnCancelPreCareerEditor')?.addEventListener('click', () => { if (byId('preCareerEditorModal')) byId('preCareerEditorModal').hidden = true; });
    byId('preCareerEditorForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const id = byId('preEditCareerId').value;
      const tipo = normalizeUpper(byId('preEditTipo').value);
      const sector = normalizeUpper(byId('preEditSector').value);
      const curso = normalizeUpper(byId('preEditCarrera').value);
      if (!curso) return;
      const payload = {
        id: id || `${sector}__${tipo}__${curso}`.replace(/[^A-Z0-9]+/gi, '_').toUpperCase(),
        tipo,
        sector,
        curso,
        meta_matutino: Math.max(0, parseInt(byId('preEditMetaMatutino').value, 10) || 0),
        meta_vespertino: Math.max(0, parseInt(byId('preEditMetaVespertino').value, 10) || 0),
        meta_sabado: Math.max(0, parseInt(byId('preEditMetaSabado').value, 10) || 0),
        meta_domingo: Math.max(0, parseInt(byId('preEditMetaDomingo').value, 10) || 0),
        turno: normalizeUpper(byId('preEditTurno').value || 'TODOS LOS TURNOS'),
        dias: normalizeUpper(byId('preEditDias').value || 'SEGÚN TURNO'),
        fecha_inicio: clean(byId('preEditFechaInicio').value || 'SEGÚN TURNO'),
        horario: clean(byId('preEditHorario').value || 'SEGÚN TURNO'),
        extra_limit: Math.max(0, parseInt(byId('preEditExtraLimit')?.value, 10) || 0),
        ubicacion: normalizeUpper(byId('preEditUbicacion').value || ''),
      };
      const current = loadTechOfferCatalog();
      const exists = current.some(it => it.id === payload.id || normalizeUpper(it.curso) === payload.curso);
      const next = exists
        ? current.map(it => (it.id === payload.id || normalizeUpper(it.curso) === payload.curso) ? payload : it)
        : [...current, payload];
      saveTechOfferCatalog(next);
      if (byId('preCareerEditorModal')) byId('preCareerEditorModal').hidden = true;
      renderTechOfferDashboard();
    });
    byId('preCancellationsNav')?.addEventListener('click', event => { event.preventDefault(); window.location.href = 'prematricula-anulaciones.html'; });
    byId('preCancellationsRefresh')?.addEventListener('click', () => loadRows().then(renderCancellations).catch(error => feedback(`No se pudo actualizar anulaciones: ${error.message || error}`, 'error')));
    byId('preCancellationsClose')?.addEventListener('click', () => {
      if (document.body.dataset.preView) window.location.href = 'prematriculas.html';
      else byId('preCancellationsModal').hidden = true;
    });
    byId('preCancellationsModal')?.addEventListener('click', event => {
      if (event.target === byId('preCancellationsModal')) byId('preCancellationsModal').hidden = true;
    });
    byId('preCloseList')?.addEventListener('click', () => {
      if (document.body.dataset.preView) window.location.href = 'prematriculas.html';
      else byId('preRegistryModal').hidden = true;
    });
    byId('preCloseListBottom')?.addEventListener('click', () => {
      if (document.body.dataset.preView) window.location.href = 'prematriculas.html';
      else byId('preRegistryModal').hidden = true;
    });
    byId('preRegistryModal')?.addEventListener('click', e => {
      if (e.target === byId('preRegistryModal')) byId('preRegistryModal').hidden = true;
    });
    byId('preListSearch')?.addEventListener('input', renderRows);
    byId('preListStatus')?.addEventListener('change', renderRows);
    byId('preRefresh')?.addEventListener('click', () => loadRows().catch(error => feedback(`No se pudo actualizar: ${error.message || error}`, 'error')));
    byId('preExport')?.addEventListener('click', exportCsv);
    if (byId('preOpenAudit')) byId('preOpenAudit').hidden = !state.permissions?.viewPreEnrollmentAudit;
    byId('preOpenAudit')?.addEventListener('click', async () => {
      try { await loadAudit(); byId('preAuditModal').hidden = false; }
      catch (error) { feedback(`No se pudo abrir la auditoría: ${error.message || error}`, 'error'); }
    });
    byId('preCloseAudit')?.addEventListener('click', () => { byId('preAuditModal').hidden = true; });
    byId('preAuditModal')?.addEventListener('click', e => { if (e.target === byId('preAuditModal')) byId('preAuditModal').hidden = true; });
    byId('preCloseAuditDetail')?.addEventListener('click', () => { byId('preAuditDetailModal').hidden = true; });
    byId('preAuditDetailModal')?.addEventListener('click', e => { if (e.target === byId('preAuditDetailModal')) byId('preAuditDetailModal').hidden = true; });

    function isTechnicalCareerRecord(courseName, trainingType) {
      const course = clean(courseName).toUpperCase();
      const tType = clean(trainingType).toUpperCase();
      if (!course) return false;
      if (tType === 'TECNICO GENERAL' || tType === 'TECNICO ESPECIALISTA') return true;
      return Boolean(inferTrainingType(course) || inferSector(course));
    }

    function applyEnrollmentSheetPrintMode(active) {
      const titleEl = byId('preSheetMainTitle');
      const dateLabelEl = byId('preMetaDateLabel');
      const codeLabelEl = byId('preMetaCodeLabel');
      const obsLabelEl = byId('preObsSectionLabel');
      const sigLabelEl = byId('preStaffSignatureLabel');
      const bannerEl = byId('preCourseBanner');
      if (active) {
        if (titleEl) titleEl.innerHTML = `FICHA DE MATRÍCULA <span id="prePrintYear">${yearNow()}</span>`;
        if (dateLabelEl) dateLabelEl.textContent = 'FECHA DE MATRÍCULA';
        if (codeLabelEl) codeLabelEl.textContent = 'N.° MATRÍCULA';
        if (obsLabelEl) obsLabelEl.textContent = 'V. OBSERVACIONES / INFORMACIÓN ADICIONAL:';
        if (sigLabelEl) sigLabelEl.textContent = 'FIRMA Y SELLO DEL RESPONSABLE DE MATRÍCULA';
        if (bannerEl) {
          const career = clean(byId('specialty_course')?.value).toUpperCase();
          bannerEl.textContent = career ? `CARRERA TÉCNICA: ${career}` : 'CARRERA TÉCNICA';
        }
      } else {
        if (getTechPageMode() === 'matricula') {
          if (titleEl) titleEl.innerHTML = `FICHA MATRÍCULAS <span id="prePrintYear">${yearNow()}</span>`;
          if (dateLabelEl) dateLabelEl.textContent = 'FECHA DE MATRÍCULA';
          if (codeLabelEl) codeLabelEl.textContent = 'N.° MATRÍCULA';
          if (obsLabelEl) obsLabelEl.textContent = 'V. OBSERVACIONES / INFORMACIÓN ADICIONAL:';
          if (sigLabelEl) sigLabelEl.textContent = 'FIRMA Y SELLO DEL RESPONSABLE DE MATRÍCULA';
        } else {
          if (titleEl) titleEl.innerHTML = `FICHA PRE-MATRÍCULA <span id="prePrintYear">${yearNow()}</span>`;
          if (dateLabelEl) dateLabelEl.textContent = 'FECHA DE PRE-MATRÍCULA';
          if (codeLabelEl) codeLabelEl.textContent = 'N.° PRE-MATRÍCULA';
          if (obsLabelEl) obsLabelEl.textContent = 'V. OBSERVACIONES / INFORMACIÓN ADICIONAL (Pre-Matrícula Provisional):';
          if (sigLabelEl) sigLabelEl.textContent = 'FIRMA Y SELLO DEL RESPONSABLE DE PRE-MATRÍCULA';
        }
        syncPrintMirrors();
      }
    }

    byId('prePrint')?.addEventListener('click', async () => {
      applyEnrollmentSheetPrintMode(false);
      // Si es una pre-matrícula nueva sin guardar, guardarla primero automáticamente en su registro
      if (!state.current) {
        if (!canRegister()) return feedback('Su rol no permite crear pre-matrículas.', 'error');
        if (byId('preForm') && !byId('preForm').reportValidity()) return;
        const printBtn = byId('prePrint');
        if (printBtn) printBtn.disabled = true;
        try {
          const payload = collectForm();
          await afterWrite(await createRecord(payload), 'Pre-matrícula guardada para impresión');
        } catch (error) {
          feedback(`No se pudo guardar antes de imprimir: ${error.message || error}`, 'error');
          if (printBtn) printBtn.disabled = false;
          return;
        }
        if (printBtn) printBtn.disabled = false;
      }
      syncPrintMirrors();
      window.setTimeout(() => window.print(), 120);
    });

    byId('prePrintEnrollmentSheet')?.addEventListener('click', async () => {
      const courseName = byId('specialty_course')?.value || '';
      const trainingType = byId('training_type')?.value || '';
      if (!isTechnicalCareerRecord(courseName, trainingType)) {
        return feedback('Seleccione una Carrera Técnica en Especialidad / Curso para imprimir la Ficha de Matrícula.', 'error');
      }
      if (!state.current) {
        if (!canRegister()) return feedback('Su rol no permite crear pre-matrículas.', 'error');
        if (byId('preForm') && !byId('preForm').reportValidity()) return;
        const printBtn = byId('prePrintEnrollmentSheet');
        if (printBtn) printBtn.disabled = true;
        try {
          const payload = collectForm();
          await afterWrite(await createRecord(payload), 'Pre-matrícula guardada para Ficha de Matrícula');
        } catch (error) {
          feedback(`No se pudo guardar antes de imprimir: ${error.message || error}`, 'error');
          if (printBtn) printBtn.disabled = false;
          return;
        }
        if (printBtn) printBtn.disabled = false;
      }
      syncPrintMirrors();
      applyEnrollmentSheetPrintMode(true);
      window.setTimeout(() => window.print(), 120);
    });

    window.addEventListener('afterprint', () => {
      applyEnrollmentSheetPrintMode(false);
    });
    window.addEventListener('beforeprint', () => {
      syncPrintMirrors();
      const printedAt = formatDateTimeEs(new Date().toISOString());
      const cur = state.current;
      const savedPart = cur?.sequence_number
        ? `GUARDADO POR: ${cur.attending_staff_name || resolveOfficialName(state.profile)} (${formatDateTimeEs(cur.updated_at || cur.created_at)})  |  `
        : '';
      if (byId('prePrintFooter')) {
        byId('prePrintFooter').textContent = `${savedPart}IMPRESO POR: ${resolveOfficialName(state.profile)}  |  FECHA Y HORA: ${printedAt}`;
      }
    });

    byId('preLogout')?.addEventListener('click', async () => {
      window.CLMAuth?.releaseActiveSession?.(state.profile?.email, 'Sesión finalizada manualmente');
      if (state.mode === 'supabase' && state.bridge?.supabase && state.profile?.id) {
        try {
          await state.bridge.supabase
            .from('active_sessions')
            .update({ status: 'FINALIZADA', enrollment_code: null, observation: 'Sesión finalizada manualmente' })
            .eq('user_id', state.profile.id);
        } catch {}
      }
      try { if (state.mode === 'supabase') await state.bridge.supabase.auth.signOut(); } catch {}
      window.CLMAuth?.clearLocalSession?.();
      window.location.replace('index.html');
    });

    byId('technical_sector')?.addEventListener('change', () => renderSpecialties());
    byId('application_date')?.addEventListener('change', () => {
      if (byId('application_date_print')) byId('application_date_print').value = byId('application_date').value;
      syncPrintMirrors();
    });
    byId('training_type')?.addEventListener('change', () => renderSpecialties());
    byId('specialty_course')?.addEventListener('change', () => {
      const chosen = byId('specialty_course')?.value || '';
      if (chosen) {
        const autoSector = inferSector(chosen);
        const autoType = inferTrainingType(chosen);
        if (autoSector && byId('technical_sector') && byId('technical_sector').value !== autoSector) {
          byId('technical_sector').value = autoSector;
        }
        if (autoType && byId('training_type') && byId('training_type').value !== autoType) {
          byId('training_type').value = autoType;
        }
        renderSpecialties(chosen);
      }
      syncPrintMirrors();
    });
    byId('shift_name')?.addEventListener('change', updateSchedule);
    byId('modality')?.addEventListener('change', () => {
      if (normalizeUpper(byId('modality').value) === 'VIRTUAL') {
        if (byId('shift_name')) byId('shift_name').value = '';
        if (byId('preferred_schedule')) byId('preferred_schedule').value = '';
      } else {
        updateSchedule();
      }
    });

    byId('observations')?.addEventListener('input', autoSizeObservations);
    autoSizeObservations();
    renderSpecialties();
    updateSchedule();
    syncPrintMirrors();

    if (typeof BroadcastChannel !== 'undefined') {
      state.channel = new BroadcastChannel(CHANNEL_NAME);
      state.channel.addEventListener('message', () => loadRows().catch(() => {}));
    }
    if (state.mode === 'supabase' && state.bridge?.supabase) {
      let preRtTimer = null;
      const schedulePreReload = () => {
        clearTimeout(preRtTimer);
        preRtTimer = setTimeout(() => { loadRows().catch(() => {}); }, 200);
      };
      try {
        state.bridge.supabase
          .channel('clm2027-prematriculas-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'technical_pre_enrollments' }, schedulePreReload)
          .subscribe();
      } catch {}
    }
    window.addEventListener('storage', event => {
      if (!event.key || event.key === LOCAL_ROWS_KEY) loadRows().catch(() => {});
    });
  }

  window.__PREMATRICULAS_TECH_BOOT__ = init;
  const fallbackInitPre = () => {
    if (!window.__PREMATRICULAS_TECH_BRIDGE__) init();
  };
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitPre), { once: true });
  } else {
    queueMicrotask(fallbackInitPre);
  }
})();
