(function () {
  if (window.__PREMATRICULAS_TECH_CORE__) return;
  window.__PREMATRICULAS_TECH_CORE__ = true;
  const LOCAL_ROWS_KEY = 'technical_pre_enrollments_local_v1';
  const LOCAL_AUDIT_KEY = 'technical_pre_enrollment_audit_local_v1';
  const CHANNEL_NAME = 'technical_pre_enrollments_live_v1';
  const TECHNICAL_OFFER = {
    'COMERCIO Y SERVICIO': {
      'T\u00c9CNICO GENERAL': [
        'T\u00c9CNICO GENERAL EN COMPUTACI\u00d3N',
        'T\u00c9CNICO GENERAL EN ADMINISTRACI\u00d3N',
        'T\u00c9CNICO GENERAL EN CONTABILIDAD',
        'T\u00c9CNICO GENERAL EN RECURSOS HUMANOS',
        'T\u00c9CNICO GENERAL EN DISE\u00d1O, CORTE Y CONFECCI\u00d3N',
        'T\u00c9CNICO GENERAL EN GESTI\u00d3N ADUANERAS',
      ],
      'T\u00c9CNICO ESPECIALISTA': [
        'T\u00c9CNICO ESPECIALISTA EN MARKETING Y PUBLICIDAD',
        'T\u00c9CNICO ESPECIALISTA EN DISE\u00d1O GR\u00c1FICO',
        'T\u00c9CNICO ESPECIALISTA EN PROGRAMACI\u00d3N',
        'T\u00c9CNICO ESPECIALISTA EN BANCA Y FINANZAS',
      ],
    },
    'INDUSTRIA Y CONSTRUCCI\u00d3N': {
      'T\u00c9CNICO GENERAL': [
        'T\u00c9CNICO GENERAL EN CORTE Y SOLDADURA',
        'T\u00c9CNICO GENERAL EN ELECTRICIDAD INDUSTRIAL',
        'T\u00c9CNICO GENERAL EN MOTOCICLETA',
        'T\u00c9CNICO GENERAL EN MAESTRO DE OBRA VERTICALES',
        'T\u00c9CNICO GENERAL EN TOPOGRAF\u00cdA',
      ],
      'T\u00c9CNICO ESPECIALISTA': ['T\u00c9CNICO ESPECIALISTA EN DIBUJO ARQUITECT\u00d3NICO'],
    },
  };
  const SHIFT_SCHEDULES = {
    MATUTINO: '7:00 AM - 12:30 PM',
    VESPERTINO: '12:00 PM - 6:00 PM',
    'S\u00c1BADO Y DOMINGO': '7:30 AM - 4:15 PM',
  };
  const FIELD_IDS = [
    'application_date','first_name','second_name','last_name','second_last_name','identity_number','birth_date','nationality','sex','marital_status','academic_level',
    'home_department','home_municipality','community_neighborhood','residence_area','address','phone','email','disability_condition','emergency_contact_name',
    'emergency_contact_relationship','emergency_contact_phone','emergency_contact_address','training_type','specialty_course','technical_sector','modality','shift_name','class_group',
    'tentative_start_date','preferred_schedule','campus_classroom','enrollment_channel','followup_contact_phone','observations',
  ];
  let state = { bridge: null, mode: 'local', profile: null, permissions: null, rows: [], auditRows: [], current: null, pendingEdit: null, initialized: false, channel: null };
  const byId = id => document.getElementById(id);
  const localDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const clean = value => String(value ?? '').trim();
  const normalize = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const normalizeIdentity = value => normalize(value).replace(/[^a-z0-9]/g, '');
  const yearNow = () => window.CLMYear?.academicYear?.() || new Date().getFullYear();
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
    const raw = normalize(resolveOfficialName(profile))
      .toUpperCase()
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
  const formatCode = row => row?.sequence_number ? `PM-${row.academic_year}-${String(row.sequence_number).padStart(4,'0')}` : 'SE ASIGNA AL GUARDAR';
  const fullName = row => [row.first_name,row.second_name,row.last_name,row.second_last_name].filter(Boolean).join(' ');
  const statusLabel = status => ({ PRE_MATRICULADO:'PENDIENTE', CONFIRMADA:'CONFIRMADA', NO_CONTINUA:'NO CONTINÚA', ANULADA:'ANULADA' })[status] || status || 'PENDIENTE';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  function feedback(message, kind = '') {
    const el = byId('preFeedback');
    el.textContent = message;
    el.className = `pre-feedback${kind ? ` is-${kind}` : ''}`;
  }
  function setMode(mode) {
    byId('prePanelState').textContent = mode;
    byId('preModePill').textContent = `${mode === 'NUEVO' ? 'NUEVA FICHA · NÚMERO AL GUARDAR' : mode}`;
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
    if (!row) {
      byId('preId').value = '';
      byId('preNumberBadge').textContent = 'SE ASIGNA AL GUARDAR';
      byId('preCancel').disabled = true;
      byId('prePrintCode').value = 'SE ASIGNA AL GUARDAR';
      byId('preDisplayStatus').value = 'PRE_MATRICULADO';
      setMode('NUEVO');
      byId('attending_staff_name').value = resolveOfficialName(state.profile);
      document.querySelectorAll('#preForm input,#preForm select,#preForm textarea').forEach(el => { el.disabled = !canRegister(); });
      byId('preSave').disabled = !canRegister();
      syncPreActiveSession('Prematrícula Técnica · Nueva ficha');
      return;
    }
    byId('preId').value = row.id || '';
    byId('prePrintCode').value = formatCode(row);
      byId('preDisplayStatus').value = row.status;
    byId('preNumberBadge').textContent = `${row.status === 'ANULADA' ? 'ANULADA · ' : 'CÓDIGO DE PRE-MATRÍCULA · '}${formatCode(row)}`;
    byId('preCancel').disabled = row.status === 'ANULADA' || !canCancel(row);
    byId('preSave').disabled = row.status === 'ANULADA' || !canChange(row);
    const writable = row.status !== 'ANULADA' && canChange(row);
    document.querySelectorAll('#preForm input,#preForm select,#preForm textarea').forEach(el => { el.disabled = !writable; });
    setMode(row.status === 'ANULADA' ? 'ANULADA · CONSULTA' : canChange(row) ? 'EDITAR' : 'SOLO LECTURA');
    syncPreActiveSession(`Prematrícula Técnica · ${formatCode(row)}`);
  }
  function resetForm() {
    byId('preForm').reset();
    byId('preId').value = '';
    byId('application_date').value = localDate();
    byId('application_date_print').value = localDate();
    byId('training_type').value = '';
    byId('enrollment_channel').value = 'PRESENCIAL';
    byId('attending_staff_name').value = resolveOfficialName(state.profile);
    byId('preSearch').value = '';
    document.querySelectorAll('input[name="pre_doc"]').forEach(input => { input.checked = false; });
    setCurrent(null);
    document.querySelectorAll('#preForm input,#preForm select,#preForm textarea').forEach(el => { el.disabled = !canRegister(); });
    byId('preSave').disabled = !canRegister();
    feedback(canRegister() ? 'Complete la ficha y guarde para asignar el código de pre-matrícula.' : 'Su rol permite consulta, pero no registrar pre-matrículas.', canRegister() ? '' : 'warning');
  }
  function populate(row) {
    byId('preForm').reset();
    for (const id of FIELD_IDS) {
      const el = byId(id);
      if (el) el.value = row[id] == null ? '' : String(row[id]);
    }
    byId('training_type').value = row.training_type || (TECHNICAL_OFFER['COMERCIO Y SERVICIO']['TÉCNICO GENERAL'].includes(row.specialty_course) || TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCIÓN']['TÉCNICO GENERAL'].includes(row.specialty_course) ? 'TÉCNICO GENERAL' : 'TÉCNICO ESPECIALISTA');
    byId('technical_sector').value = row.technical_sector || inferSector(row.specialty_course);
    renderSpecialties(row.specialty_course);
    byId('modality').value = row.modality || '';
    byId('preferred_schedule').value = row.preferred_schedule || SHIFT_SCHEDULES[row.shift_name] || '';
    const docs = Array.isArray(row.documents_presented) ? row.documents_presented : [];
    document.querySelectorAll('input[name="pre_doc"]').forEach(input => { input.checked = docs.includes(input.value); });
    byId('preId').value = row.id || '';
    byId('prePrintCode').value = formatCode(row);
    byId('preDisplayStatus').value = row.status;
    setCurrent(row);
    const writable = row.status !== 'ANULADA' && canChange(row);
    document.querySelectorAll('#preForm input,#preForm select,#preForm textarea').forEach(el => { el.disabled = !writable; });
    byId('preSave').disabled = !writable;
    feedback(writable ? `Ficha ${formatCode(row)} recuperada. Los cambios requieren un motivo para auditoría.` : `Ficha ${formatCode(row)} cargada en modo de consulta.`, writable ? 'success' : 'warning');
  }
  function collectForm() {
    const payload = {};
    for (const id of FIELD_IDS) {
      const el = byId(id);
      payload[id] = el?.value.trim() || null;
    }
    payload.documents_presented = [...document.querySelectorAll('input[name="pre_doc"]:checked')].map(el => el.value);
    payload.training_type = payload.training_type || null;
    payload.status = byId('preDisplayStatus').value || 'PRE_MATRICULADO';
    payload.technical_sector = byId('technical_sector').value || null;
    payload.preferred_schedule = SHIFT_SCHEDULES[payload.shift_name] || '';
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
  function renderSpecialties(selected = '') {
    const sector = byId('technical_sector').value;
    const type = byId('training_type').value;
    const courses = TECHNICAL_OFFER[sector]?.[type] || [];
    const select = byId('specialty_course');
    select.innerHTML = '<option value="">Seleccionar especialidad…</option>' + courses.map(course => `<option value="${escapeHtml(course)}">${escapeHtml(course)}</option>`).join('');
    if (selected && courses.includes(selected)) select.value = selected;
  }
  function updateSchedule() {
    byId('preferred_schedule').value = SHIFT_SCHEDULES[byId('shift_name').value] || '';
  }
  function localRows() {
    try { const rows = JSON.parse(localStorage.getItem(LOCAL_ROWS_KEY) || '[]'); return Array.isArray(rows) ? rows : []; } catch { return []; }
  }
  function saveLocalRows(rows) { localStorage.setItem(LOCAL_ROWS_KEY, JSON.stringify(rows)); }
  function addLocalAudit(operation, oldRow, newRow, reason) {
    let events = [];
    try { events = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]'); } catch {}
    events.push({ id: crypto.randomUUID?.() || String(Date.now()), pre_enrollment_id: newRow.id, code: formatCode(newRow), operation, actor: state.profile?.full_name || state.profile?.email || 'Usuario local', reason: reason || null, old_values: oldRow || null, new_values: newRow, occurred_at: new Date().toISOString() });
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(events));
  }
  async function loadRows() {
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase.from('technical_pre_enrollments').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      state.rows = data || [];
    } else state.rows = localRows().sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    renderRows();
    renderCancellations();
  }
  function initializeTechnicalOfferControls() {
    const sectorSelect = byId('technical_sector');
    const typeSelect = byId('training_type');
    const shiftSelect = byId('shift_name');
    sectorSelect.innerHTML = '<option value="">Seleccionar sector&hellip;</option>' + Object.keys(TECHNICAL_OFFER).map(sector => `<option value="${escapeHtml(sector)}">${escapeHtml(sector)}</option>`).join('');
    const types = [...new Set(Object.values(TECHNICAL_OFFER).flatMap(sector => Object.keys(sector)))];
    typeSelect.innerHTML = '<option value="">Seleccionar tipo&hellip;</option>' + types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
    shiftSelect.innerHTML = '<option value="">Seleccionar turno&hellip;</option>' + Object.entries(SHIFT_SCHEDULES).map(([shift,schedule]) => `<option value="${escapeHtml(shift)}">${escapeHtml(shift)} (${escapeHtml(schedule)})</option>`).join('');
  }
  function renderDashboard() {
    const count = predicate => state.rows.filter(predicate).length;
    const generalType = 'T\u00c9CNICO GENERAL';
    const specialistType = 'T\u00c9CNICO ESPECIALISTA';
    const kpis = [
      ['TOTAL PRE-MATR\u00cdCULAS',state.rows.length],['T\u00c9CNICOS GENERALES',count(row => row.training_type === generalType)],
      ['VARONES',count(row => normalize(row.sex) === 'masculino')],['MUJERES',count(row => normalize(row.sex) === 'femenino')],['ANULADAS',count(row => row.status === 'ANULADA')],
    ];
    byId('preDashboardKpis').innerHTML = kpis.map(([label,value]) => `<article><span>${escapeHtml(label)}</span><strong>${value}</strong></article>`).join('');
    const dashboardShifts = ['MATUTINO','VESPERTINO','S\u00c1BADO','DOMINGO'];
    const activeCourseRows = course => state.rows.filter(row => normalize(row.specialty_course) === normalize(course) && row.status !== 'ANULADA' && row.status !== 'NO_CONTINUA');
    const shiftValue = (course, shift) => activeCourseRows(course).filter(row => {
      if (shift === 'S\u00c1BADO' || shift === 'DOMINGO') return row.shift_name === shift || row.shift_name === 'S\u00c1BADO Y DOMINGO';
      return row.shift_name === shift;
    }).length;
    const renderShiftTable = (targetId, courses) => {
      const totals = [0,0,0,0,0];
      const body = courses.map(course => {
        const values = dashboardShifts.map(shift => shiftValue(course,shift));
        const uniqueTotal = activeCourseRows(course).filter(row => ['MATUTINO','VESPERTINO','S\u00c1BADO','DOMINGO','S\u00c1BADO Y DOMINGO'].includes(row.shift_name)).length;
        values.forEach((value,index) => { totals[index] += value; });
        totals[4] += uniqueTotal;
        return `<tr><td>${escapeHtml(course)}</td>${values.map(value => `<td>${value}</td>`).join('')}<td>${uniqueTotal}</td></tr>`;
      }).join('');
      byId(targetId).innerHTML = `${body}<tr class="pre-dashboard-total"><th>TOTAL DEL SECTOR</th>${totals.map(value => `<th>${value}</th>`).join('')}</tr>`;
    };
    const commerce = [...TECHNICAL_OFFER['COMERCIO Y SERVICIO'][generalType],...TECHNICAL_OFFER['COMERCIO Y SERVICIO'][specialistType]];
    const industry = [...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCI\u00d3N'][generalType],...TECHNICAL_OFFER['INDUSTRIA Y CONSTRUCCI\u00d3N'][specialistType]];
    renderShiftTable('preDashboardCommerce',commerce);
    renderShiftTable('preDashboardIndustry',industry);
  }
  function renderRows() {
    const term = normalize(byId('preListSearch').value);
    const status = byId('preListStatus').value;
    const active = state.rows.filter(row => row.status !== 'ANULADA');
    byId('preCountTotal').textContent = String(state.rows.length);
    byId('preCountConfirmed').textContent = String(active.filter(row => row.status === 'CONFIRMADA').length);
    byId('preCountPending').textContent = String(active.filter(row => row.status === 'PRE_MATRICULADO').length);
    byId('preCountNoContinue').textContent = String(state.rows.filter(row => row.status === 'NO_CONTINUA').length);
    byId('preCountCancelled').textContent = String(state.rows.filter(row => row.status === 'ANULADA').length);
    byId('preCountGeneral').textContent = String(state.rows.filter(row => row.training_type === 'TÉCNICO GENERAL').length);
    byId('preCountSpecialist').textContent = String(state.rows.filter(row => row.training_type === 'TÉCNICO ESPECIALISTA').length);
    byId('preCountMen').textContent = String(state.rows.filter(row => normalize(row.sex) === 'masculino').length);
    byId('preCountWomen').textContent = String(state.rows.filter(row => normalize(row.sex) === 'femenino').length);
    byId('preRegisterYear').textContent = yearNow();
    renderDashboard();
    const filtered = state.rows.filter(row => {
      if (status && row.status !== status) return false;
      const searchable = normalize(`${formatCode(row)} ${fullName(row)} ${row.identity_number || ''} ${row.specialty_course || ''} ${row.attending_staff_name || ''}`);
      return !term || searchable.includes(term);
    });
    byId('preListCount').textContent = `${filtered.length} registro(s) · ${active.filter(row => row.status === 'PRE_MATRICULADO').length} pendientes · ${active.filter(row => row.status === 'CONFIRMADA').length} confirmadas`;
    const body = byId('preTableBody');
    if (!filtered.length) { body.innerHTML = '<tr><td colspan="47" class="pre-empty">No hay registros que coincidan con la búsqueda.</td></tr>'; return; }
    const presented = row => Array.isArray(row.documents_presented) ? row.documents_presented : [];
    const docCedula = 'Cédula de identidad / partida de nacimiento';
    const docPhoto = 'Fotografía / archivo digital';
    const docDiploma = 'Diploma / Certificado de Notas 3ro - 4to - 5to años';
    const docOther = 'Otro requisito';
    const dateTime = value => value ? new Date(value).toLocaleString('es-NI') : '—';
    const cell = value => `<td>${escapeHtml(value || '—')}</td>`;
    body.innerHTML = filtered.map(row => {
      const docs = presented(row);
      const pending = [[docCedula,'Cédula / partida'],[docDiploma,'Diploma / constancia'],[docPhoto,'Fotografía'],[docOther,'Otro requisito']].filter(([key]) => !docs.includes(key)).map(([,label]) => label).join(', ') || 'NINGUNO';
      const prior = row.previous_status ? statusLabel(row.previous_status) : '—';
      return `<tr>
        ${cell(formatCode(row))}${cell(row.application_date)}${cell(row.first_name)}${cell(row.second_name)}${cell(row.last_name)}${cell(row.second_last_name)}${cell(row.identity_number)}${cell(row.phone)}${cell(row.email)}${cell(row.home_department)}${cell(row.home_municipality)}${cell(row.training_type)}${cell(row.specialty_course)}${cell(row.modality)}${cell(row.shift_name)}<td><span class="pre-state${row.status === 'ANULADA' || row.status === 'NO_CONTINUA' ? ' cancelled' : ''}">${escapeHtml(statusLabel(row.status))}</span></td>${cell(pending)}${cell(row.observations)}${cell(row.birth_date)}${cell(row.nationality)}${cell(row.sex)}${cell(row.marital_status)}${cell(row.academic_level)}${cell(row.community_neighborhood)}${cell(row.residence_area)}${cell(row.address)}${cell(row.disability_condition)}${cell(row.emergency_contact_name)}${cell(row.emergency_contact_relationship)}${cell(row.emergency_contact_phone)}${cell(row.emergency_contact_address)}${cell(row.class_group)}${cell(row.tentative_start_date)}${cell(row.preferred_schedule)}${cell(row.campus_classroom)}${cell(row.enrollment_channel)}${cell(row.attending_staff_name)}${cell(row.followup_contact_phone)}${cell(docs.includes(docCedula) ? 'SÍ' : 'NO')}${cell(docs.includes(docDiploma) ? 'SÍ' : 'NO')}${cell(docs.includes(docPhoto) ? 'SÍ' : 'NO')}${cell(docs.includes(docOther) ? 'SÍ' : 'NO')}${cell(dateTime(row.cancelled_at))}${cell(row.cancellation_reason)}${cell(row.cancelled_by_name || row.cancelled_by)}${cell(prior)}<td class="pre-row-actions"><button type="button" class="pre-row-action" data-pre-load="${escapeHtml(row.id)}">Cargar ficha</button><button type="button" class="pre-row-action" data-pre-print="${escapeHtml(row.id)}">Imprimir</button></td>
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
      byId('preRegistryModal').hidden = true;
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
      byId('preRegistryModal').hidden = true;
      window.setTimeout(() => window.print(), 120);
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
    if (duplicate) throw new Error(`La identificación ya tiene una pre-matrícula activa en esta carrera (${formatCode(duplicate)}). Recupere esa ficha para consultarla o actualizarla.`);
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase.from('technical_pre_enrollments').insert({ ...payload, academic_year: yearNow(), status: 'PRE_MATRICULADO' }).select('*').single();
      if (error) throw error;
      return data;
    }
    const rows = localRows();
    const year = yearNow();
    const number = rows.filter(r => Number(r.academic_year) === Number(year)).reduce((max,r) => Math.max(max, Number(r.sequence_number)||0), 0) + 1;
    const row = { ...payload, id: crypto.randomUUID?.() || `pre-${Date.now()}`, academic_year: year, sequence_number: number, status: 'PRE_MATRICULADO', registered_by: state.profile?.id || state.profile?.email, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    rows.push(row); saveLocalRows(rows); addLocalAudit('CREATE', null, row, null); return row;
  }
  async function updateRecord(payload, reason) {
    const duplicate = duplicateRecord(payload, state.current?.id);
    if (duplicate) throw new Error(`La identificación ya tiene una pre-matrícula activa en esta carrera (${formatCode(duplicate)}).`);
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase.from('technical_pre_enrollments').update({ ...payload, last_change_reason: reason }).eq('id', state.current.id).neq('status','ANULADA').select('*').single();
      if (error) throw error;
      return data;
    }
    const rows = localRows();
    const index = rows.findIndex(r => r.id === state.current.id);
    if (index < 0 || rows[index].status === 'ANULADA') throw new Error('No se encontró una pre-matrícula activa para actualizar.');
    const oldRow = rows[index];
    const row = { ...oldRow, ...payload, last_change_reason: reason, updated_at: new Date().toISOString(), updated_by: state.profile?.id || state.profile?.email };
    rows[index] = row; saveLocalRows(rows); addLocalAudit('UPDATE', oldRow, row, reason); return row;
  }
  async function cancelRecord(reason) {
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase.from('technical_pre_enrollments').update({ status: 'ANULADA', cancellation_reason: reason }).eq('id', state.current.id).neq('status','ANULADA').select('*').single();
      if (error) throw error;
      return data;
    }
    const rows = localRows();
    const index = rows.findIndex(r => r.id === state.current.id);
    if (index < 0 || rows[index].status === 'ANULADA') throw new Error('No se encontró una pre-matrícula activa para anular.');
    const oldRow = rows[index];
    const row = { ...oldRow, status:'ANULADA', previous_status:oldRow.status, cancellation_reason:reason, cancelled_at:new Date().toISOString(), cancelled_by:state.profile?.id || state.profile?.email, cancelled_by_name:state.profile?.full_name || state.profile?.email, updated_at:new Date().toISOString() };
    rows[index] = row; saveLocalRows(rows); addLocalAudit('CANCEL', oldRow, row, reason); return row;
  }
  async function afterWrite(row, message) {
    state.current = row;
    setCurrent(row);
    await loadRows();
    if (state.channel) state.channel.postMessage({ type:'refresh', id:row.id });
    feedback(`${message}: ${formatCode(row)}.`, 'success');
  }
  function exportCsv() {
    const headers = ['N.º PRE-MATRÍCULA','FECHA','PRIMER NOMBRE','SEGUNDO NOMBRE','PRIMER APELLIDO','SEGUNDO APELLIDO','IDENTIFICACIÓN','TELÉFONO','CORREO','DEPARTAMENTO','MUNICIPIO','TIPO DE FORMACIÓN','ESPECIALIDAD / CURSO','MODALIDAD','TURNO','ESTADO','DOCUMENTOS PENDIENTES','OBSERVACIONES','FECHA DE NACIMIENTO','NACIONALIDAD','SEXO','ESTADO CIVIL','NIVEL ACADÉMICO','COMUNIDAD / BARRIO','ÁREA','DIRECCIÓN DOMICILIAR','DISCAPACIDAD / CONDICIÓN','CONTACTO DE EMERGENCIA','PARENTESCO','TELÉFONO EMERGENCIA','DIRECCIÓN / REFERENCIA','GRUPO','FECHA TENTATIVA DE INICIO','HORARIO PREFERIDO','SEDE / AULA','CANAL DE PRE-MATRÍCULA','RESPONSABLE QUE ATIENDE','TELÉFONO / CONTACTO SEGUIMIENTO','CÉDULA / PARTIDA','DIPLOMA / CONSTANCIA','FOTOGRAFÍA','OTRO REQUISITO','FECHA / HORA DE ANULACIÓN','MOTIVO DE ANULACIÓN','ANULADO POR','ESTADO ANTERIOR'];
    const rows = state.rows.map(row => {
      const docs = Array.isArray(row.documents_presented) ? row.documents_presented : [];
      const present = value => docs.includes(value) ? 'SÍ' : 'NO';
      const pending = [[ 'Cédula / partida', 'Cédula de identidad / partida de nacimiento' ],[ 'Diploma / constancia', 'Diploma / Certificado de Notas 3ro - 4to - 5to años' ],[ 'Fotografía', 'Fotografía / archivo digital' ],[ 'Otro requisito', 'Otro requisito' ]].filter(([label,value]) => !docs.includes(value)).map(([label]) => label).join(', ') || 'NINGUNO';
      return [formatCode(row),row.application_date,row.first_name,row.second_name,row.last_name,row.second_last_name,row.identity_number,row.phone,row.email,row.home_department,row.home_municipality,row.training_type,row.specialty_course,row.modality,row.shift_name,statusLabel(row.status),pending,row.observations,row.birth_date,row.nationality,row.sex,row.marital_status,row.academic_level,row.community_neighborhood,row.residence_area,row.address,row.disability_condition,row.emergency_contact_name,row.emergency_contact_relationship,row.emergency_contact_phone,row.emergency_contact_address,row.class_group,row.tentative_start_date,row.preferred_schedule,row.campus_classroom,row.enrollment_channel,row.attending_staff_name,row.followup_contact_phone,present('Cédula de identidad / partida de nacimiento'),present('Diploma / Certificado de Notas 3ro - 4to - 5to años'),present('Fotografía / archivo digital'),present('Otro requisito'),row.cancelled_at,row.cancellation_reason,row.cancelled_by_name || row.cancelled_by,row.previous_status ? statusLabel(row.previous_status) : ''];
    });
    const csv = '\ufeff' + [headers,...rows].map(row => row.map(value => `"${String(value ?? '').replace(/"/g,'""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); link.download = `REGISTRO_PREMATRICULAS_${yearNow()}_${localDate()}.csv`; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
  }
  async function loadAudit() {
    if (!state.permissions?.viewPreEnrollmentAudit) throw new Error('Su rol no tiene acceso a la auditoría de prematrículas.');
    if (state.mode === 'supabase') {
      const { data, error } = await state.bridge.supabase.from('technical_pre_enrollment_audit').select('*').order('occurred_at', { ascending:false });
      if (error) throw error;
      state.auditRows = data || [];
    } else {
      try { state.auditRows = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]').reverse(); } catch { state.auditRows = []; }
    }
    const body = byId('preAuditBody');
    if (!state.auditRows.length) { body.innerHTML='<tr><td colspan="6">No hay operaciones auditadas.</td></tr>'; return; }
    body.innerHTML = state.auditRows.map((event,index) => {
      const code = event.code || `PM-${event.academic_year || event.new_values?.academic_year || ''}-${String(event.sequence_number || event.new_values?.sequence_number || '').padStart(4,'0')}`;
      const actor = event.actor || event.actor_id || 'Cuenta institucional';
      return `<tr><td>${escapeHtml(event.occurred_at || '—')}</td><td><strong>${escapeHtml(code)}</strong></td><td>${escapeHtml(event.operation || '—')}</td><td>${escapeHtml(actor)}</td><td>${escapeHtml(event.reason || '—')}</td><td><button type="button" class="pre-row-action" data-pre-audit-detail="${index}">Ver ficha</button></td></tr>`;
    }).join('');
    body.querySelectorAll('[data-pre-audit-detail]').forEach(button => button.addEventListener('click', () => {
      const event = state.auditRows[Number(button.dataset.preAuditDetail)];
      byId('preAuditJson').textContent = JSON.stringify({ operation:event.operation, occurred_at:event.occurred_at, actor:event.actor || event.actor_id, reason:event.reason, old_values:event.old_values || null, new_values:event.new_values || null }, null, 2);
      byId('preAuditDetailModal').hidden = false;
    }));
  }
  function renderCancellations() {
    const rows = state.rows.filter(row => row.status === 'ANULADA').sort((a,b) => String(b.cancelled_at || '').localeCompare(String(a.cancelled_at || '')));
    const body = byId('preCancellationsBody');
    if (!rows.length) { body.innerHTML = '<tr><td colspan="8" class="pre-empty">No hay pre-matrículas anuladas.</td></tr>'; return; }
    const cell = value => `<td>${escapeHtml(value || '—')}</td>`;
    body.innerHTML = rows.map(row => `<tr>${cell(formatCode(row))}${cell(fullName(row))}${cell(row.specialty_course)}${cell(row.shift_name)}${cell(row.cancelled_at ? new Date(row.cancelled_at).toLocaleString('es-NI') : '')}${cell(row.cancellation_reason)}${cell(row.cancelled_by_name || row.cancelled_by)}${cell(row.previous_status ? statusLabel(row.previous_status) : '')}</tr>`).join('');
  }
  function applyRoleVisibility() {
    document.querySelectorAll('[data-module]').forEach(el => { el.hidden = !state.permissions?.nav?.includes(el.dataset.module); });
    const writable = canRegister();
    const officialName = resolveOfficialName(state.profile);
    byId('preNew').disabled = !writable;
    byId('preSave').disabled = !writable;
    byId('prePanelUser').textContent = officialName;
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
    byId('preUserName').textContent = officialName;
    byId('preUserRole').textContent = state.permissions?.label || state.profile?.role || '—';
    byId('preUserAvatar').textContent = window.CLMAuth?.getInitials(officialName) || 'US';
    byId('preSheetCode').textContent = makePreSheetCode(state.profile);
  }
  async function init(bridge = null) {
    if (state.initialized) return;
    state.initialized = true;
    state.bridge = bridge;
    const localProfile = window.CLMAuth?.readLocalSession?.();
    if (bridge?.supabase && bridge.isSupabaseConfigured) {
      const { data:{session} } = await bridge.supabase.auth.getSession();
      if (session) {
        const { data:profileData, error:profileError } = await bridge.supabase.rpc('technical_pre_enrollment_session_profile');
        const profile = Array.isArray(profileData) ? profileData[0] : profileData;
        if (profileError || !profile || profile.user_id !== session.user.id) {
          feedback('La cuenta no tiene un perfil activo para Prematrícula Técnica. Consulte al administrador.', 'error');
          return;
        }
        state.profile = { id:profile.user_id,email:profile.email,full_name:profile.full_name,role:profile.role,active:true };
        state.mode = 'supabase';
        await window.CLMAuth?.syncUserPermissionsFromSupabase?.(bridge.supabase, state.profile);
      }
    }
    if (!state.profile) { state.profile = localProfile; state.mode = 'local'; }
    if (!state.profile) { window.location.replace('login.html'); return; }
    state.permissions = window.CLMAuth?.getPermissionsForUser(state.profile) || {};
    if (!state.permissions.nav?.includes('prematriculas') || !state.permissions.consultPreEnrollments) { window.location.replace('index.html'); return; }
    initializeTechnicalOfferControls();
    applyRoleVisibility();
    const status = byId('preConnectionStatus');
    status.textContent = state.mode === 'supabase' ? 'En tiempo real · Prematrícula Técnica' : 'Modo local · Prematrícula Técnica';
    status.classList.toggle('is-online', state.mode === 'supabase');
    byId('attending_staff_name').value = resolveOfficialName(state.profile);
    byId('application_date').value = localDate();
    byId('application_date_print').value = localDate();
    setCurrent(null);
    await loadRows().catch(error => feedback(`No se pudo cargar el registro: ${error.message || error}`, 'error'));
    const standaloneView = document.body.dataset.preView;
    if (standaloneView) {
      document.querySelector('.pre-page')?.setAttribute('hidden','');
      const targetId = { dashboard:'preDashboardModal', registro:'preRegistryModal', anulaciones:'preCancellationsModal' }[standaloneView];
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
      const viewTitle = ({ dashboard:'Dashboard de Prematrícula', registro:'Registro general de pre-matrículas', anulaciones:'Anulaciones de pre-matrícula' }[standaloneView] || 'Prematrícula Técnica');
      document.title = `${viewTitle} · Prematrícula Técnica`;
      document.querySelector('.topbar h1').textContent = viewTitle;
      document.querySelector('.topbar .breadcrumb').textContent = `Formación técnica / ${viewTitle}`;
      document.querySelectorAll('.pre-subnav').forEach(link => link.classList.toggle('active', link.id === ({ dashboard:'preDashboardNav', registro:'preRegistryNav', anulaciones:'preCancellationsNav' }[standaloneView])));
    } else {
      const params = new URLSearchParams(window.location.search);
      const loadId = params.get('cargar');
      if (loadId) {
        const found = state.rows.find(item => String(item.id) === String(loadId)) || findRecord(loadId);
        if (found) {
          populate(found);
          if (params.get('imprimir') === '1') {
            window.setTimeout(() => window.print(), 180);
          }
        }
      }
    }
    byId('preNew').addEventListener('click', resetForm);
    byId('preSave').addEventListener('click', async () => {
      if (!canRegister() && !state.current) return feedback('Su rol no permite crear pre-matrículas.', 'error');
      if (!byId('preForm').reportValidity()) return;
      try {
        const payload = collectForm();
        if (!state.current) await afterWrite(await createRecord(payload), 'Pre-matrícula guardada');
        else {
          if (!canChange(state.current)) return feedback('Su rol no permite modificar esta ficha.', 'error');
          state.pendingEdit = payload;
          byId('preReason').value = '';
          byId('preReasonModal').hidden = false;
        }
      } catch (error) { feedback(`No se pudo guardar: ${error.message || error}`, 'error'); }
    });
    byId('preReasonConfirm').addEventListener('click', async () => {
      const reason = clean(byId('preReason').value);
      if (reason.length < 5) return feedback('El motivo de actualización debe tener al menos 5 caracteres.', 'warning');
      try { const row = await updateRecord(state.pendingEdit, reason); byId('preReasonModal').hidden = true; state.pendingEdit = null; await afterWrite(row,'Pre-matrícula actualizada'); }
      catch (error) { feedback(`No se pudo actualizar: ${error.message || error}`, 'error'); }
    });
    byId('preReasonBack').addEventListener('click', () => { byId('preReasonModal').hidden = true; state.pendingEdit = null; });
    byId('preCancel').addEventListener('click', () => { if (!state.current || !canCancel(state.current)) return; byId('preCancelReason').value=''; byId('preCancelModal').hidden=false; });
    byId('preCancelBack').addEventListener('click', () => { byId('preCancelModal').hidden=true; });
    byId('preCancelConfirm').addEventListener('click', async () => {
      const reason=clean(byId('preCancelReason').value);
      if (reason.length<5) return feedback('El motivo de anulación debe tener al menos 5 caracteres.','warning');
      try { const row=await cancelRecord(reason); byId('preCancelModal').hidden=true; await afterWrite(row,'Pre-matrícula anulada y conservada en auditoría'); }
      catch(error) { feedback(`No se pudo anular: ${error.message || error}`,'error'); }
    });
    byId('preRecover').addEventListener('click', () => {
      const row=findRecord(byId('preSearch').value);
      if (!row) return feedback('No se encontró una pre-matrícula con ese código, identificación o nombre.','warning');
      populate(row);
    });
    byId('preSearch').addEventListener('keydown', e => { if (e.key==='Enter') { e.preventDefault(); byId('preRecover').click(); } });
    const openGeneralRegister = () => { byId('preRegistryModal').hidden=false; renderRows(); };
    byId('preOpenList').addEventListener('click', () => { window.location.href='prematricula-registro.html'; });
    byId('preRegistryNav').addEventListener('click', event => { event.preventDefault(); window.location.href='prematricula-registro.html'; });
    byId('preDashboardNav').addEventListener('click', event => { event.preventDefault(); window.location.href='prematricula-dashboard.html'; });
    byId('preDashboardClose').addEventListener('click', () => { if (document.body.dataset.preView) window.location.href='prematriculas.html'; else byId('preDashboardModal').hidden=true; });
    byId('preDashboardModal').addEventListener('click', event => { if (event.target === byId('preDashboardModal')) byId('preDashboardModal').hidden=true; });
    byId('preDashboardRefresh').addEventListener('click', () => loadRows().catch(error => feedback(`No se pudo actualizar el dashboard: ${error.message || error}`,'error')));
    byId('preCancellationsNav').addEventListener('click', event => { event.preventDefault(); window.location.href='prematricula-anulaciones.html'; });
    byId('preCancellationsRefresh').addEventListener('click', () => loadRows().then(renderCancellations).catch(error => feedback(`No se pudo actualizar anulaciones: ${error.message || error}`,'error')));
    byId('preCancellationsClose').addEventListener('click', () => { if (document.body.dataset.preView) window.location.href='prematriculas.html'; else byId('preCancellationsModal').hidden=true; });
    byId('preCancellationsModal').addEventListener('click', event => { if (event.target===byId('preCancellationsModal')) byId('preCancellationsModal').hidden=true; });    byId('preCloseList').addEventListener('click', () => { if (document.body.dataset.preView) window.location.href='prematriculas.html'; else byId('preRegistryModal').hidden=true; });
    byId('preCloseListBottom').addEventListener('click', () => { if (document.body.dataset.preView) window.location.href='prematriculas.html'; else byId('preRegistryModal').hidden=true; });
    byId('preRegistryModal').addEventListener('click', e => { if (e.target===byId('preRegistryModal')) byId('preRegistryModal').hidden=true; });
    byId('preListSearch').addEventListener('input', renderRows);
    byId('preListStatus').addEventListener('change', renderRows);
    byId('preRefresh').addEventListener('click', () => loadRows().catch(error => feedback(`No se pudo actualizar: ${error.message || error}`,'error')));
    byId('preExport').addEventListener('click', exportCsv);
    byId('preOpenAudit').hidden = !state.permissions?.viewPreEnrollmentAudit;
    byId('preOpenAudit').addEventListener('click', async () => {
      try { await loadAudit(); byId('preAuditModal').hidden = false; }
      catch (error) { feedback(`No se pudo abrir la auditoría: ${error.message || error}`, 'error'); }
    });
    byId('preCloseAudit').addEventListener('click', () => { byId('preAuditModal').hidden = true; });
    byId('preAuditModal').addEventListener('click', e => { if (e.target===byId('preAuditModal')) byId('preAuditModal').hidden=true; });
    byId('preCloseAuditDetail').addEventListener('click', () => { byId('preAuditDetailModal').hidden=true; });
    byId('preAuditDetailModal').addEventListener('click', e => { if (e.target===byId('preAuditDetailModal')) byId('preAuditDetailModal').hidden=true; });
    byId('prePrint').addEventListener('click', () => { if (!state.current && !byId('preForm').reportValidity()) return; window.print(); });
    window.addEventListener('beforeprint', () => {
      const printedAt = new Intl.DateTimeFormat('es-NI', { dateStyle:'short', timeStyle:'short' }).format(new Date());
      byId('prePrintFooter').textContent = `IMPRESO POR: ${state.profile?.full_name || state.profile?.email || 'USUARIO'}  |  FECHA Y HORA: ${printedAt}`;
    });
    byId('preLogout').addEventListener('click', async () => {
      window.CLMAuth?.releaseActiveSession?.(state.profile?.email, 'Sesión finalizada manualmente');
      if (state.mode === 'supabase' && state.bridge?.supabase && state.profile?.id) {
        try {
          await state.bridge.supabase
            .from('active_sessions')
            .update({ status: 'FINALIZADA', enrollment_code: null, observation: 'Sesión finalizada manualmente' })
            .eq('user_id', state.profile.id);
        } catch {}
      }
      try { if (state.mode==='supabase') await state.bridge.supabase.auth.signOut(); } catch {}
      window.CLMAuth?.clearLocalSession?.(); window.location.replace('login.html');
    });
    byId('technical_sector').addEventListener('change', () => renderSpecialties());
    byId('application_date').addEventListener('change', () => { byId('application_date_print').value = byId('application_date').value; });
    byId('training_type').addEventListener('change', () => renderSpecialties());
    byId('shift_name').addEventListener('change', updateSchedule);
    byId('modality').addEventListener('change', () => {
      if (byId('modality').value === 'VIRTUAL') { byId('shift_name').value = ''; byId('preferred_schedule').value = ''; }
      else updateSchedule();
    });
    renderSpecialties();
    updateSchedule();
    if (typeof BroadcastChannel !== 'undefined') {
      state.channel = new BroadcastChannel(CHANNEL_NAME);
      state.channel.addEventListener('message', () => loadRows().catch(()=>{}));
    }
    window.addEventListener('storage', event => { if (!event.key || event.key===LOCAL_ROWS_KEY) loadRows().catch(()=>{}); });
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



















