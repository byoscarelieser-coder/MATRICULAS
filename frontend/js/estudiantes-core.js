// ============================================================================
// MATRÍCULAS CLM 2027 — BASE DE DATOS DE ESTUDIANTES Y MATRÍCULAS (56 COLUMNAS)
// Conectado en tiempo real a localStorage (Live Server) y Supabase (producción).
// ============================================================================
(function () {
  if (window.__CLM_STUDENTS_CORE_LOADED__) return;
  window.__CLM_STUDENTS_CORE_LOADED__ = true;

  const LOCAL_ENROLLMENTS_KEY = 'clm2027_local_enrollments_v1';

  const DOCUMENT_LABELS = [
    ['cert_6to_grado', 'Cert. 6to Grado'],
    ['cert_1er_anio', 'Cert. 1er Año'],
    ['cert_2do_anio', 'Cert. 2do Año'],
    ['cert_3er_anio', 'Cert. 3er Año'],
    ['cert_4to_anio', 'Cert. 4to Año'],
    ['cert_5to_anio', 'Cert. 5to Año'],
    ['diploma_primaria', 'Diploma Primaria'],
    ['diploma_bachiller', 'Diploma Bachiller'],
    ['diploma_tecnico_profesional', 'Diploma Técnico'],
    ['diploma_titulo_universitario', 'Título Universitario'],
    ['fotocopia_cedula', 'Fotocopia Cédula'],
    ['fotocopia_part_nac', 'Partida Nacimiento'],
    ['fotocopia_pasaporte', 'Pasaporte'],
    ['fotocopia_fotografia_digital', 'Foto Digital'],
  ];

  function normalizeText(text) {
    return String(text || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
  }

  function formatEnrollmentNumber(num) {
    if (num === null || num === undefined || num === '') return '—';
    const str = String(num).trim();
    return /^\d+$/.test(str) ? str.padStart(2, '0') : str;
  }

  function formatDateEs(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, d] = str.split('-');
      return `${d}/${m}/${y}`;
    }
    const dt = new Date(str);
    if (Number.isNaN(dt.getTime())) return str;
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
  }

  function formatDateTimeEs(val) {
    if (!val) return '';
    const dt = new Date(val);
    if (Number.isNaN(dt.getTime())) return String(val);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    const h24 = dt.getHours();
    const period = h24 >= 12 ? 'p. m.' : 'a. m.';
    const h12 = String(h24 % 12 || 12).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    const sec = String(dt.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${h12}:${min}:${sec} ${period}`;
  }

  function formatDocuments(docs) {
    if (!docs) return '';
    if (typeof docs === 'string') return docs;
    if (typeof docs !== 'object') return '';
    const list = [];
    for (const [key, label] of DOCUMENT_LABELS) {
      if (docs[key] === true) list.push(label);
    }
    return list.join(', ');
  }

  function formatFollowup(r) {
    if (r.followup_contact_phone) return String(r.followup_contact_phone);
    const parts = [];
    if (r.phone) parts.push(`Cel: ${r.phone}`);
    if (r.home_phone) parts.push(`Dom: ${r.home_phone}`);
    if (r.emergency_contact_phone) parts.push(`Emerg: ${r.emergency_contact_phone}`);
    return parts.join(' | ');
  }

  function formatYesNo(val) {
    if (val === true) return 'SÍ';
    if (val === false) return 'NO';
    const norm = normalizeText(val);
    if (['SI', 'S', 'TRUE', '1', 'YES'].includes(norm)) return 'SÍ';
    if (['NO', 'N', 'FALSE', '0'].includes(norm)) return 'NO';
    return val ? String(val) : 'NO';
  }

  function escapeHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==========================================================================
  // DEFINICIÓN EXACTA DE LAS 56 COLUMNAS OFICIALES (MISMO ORDEN QUE LA HOJA)
  // ==========================================================================
  const OFFICIAL_COLUMNS = [
    { key: 'codigo_clm', label: 'N°', sticky: 'col-sticky-1', get: r => formatEnrollmentNumber(r.enrollment_number) },
    { key: 'fecha_matricula', label: 'FECHA DE MATRÍCULA', get: r => formatDateEs(r.enrollment_date) },
    { key: 'primer_nombre', label: 'PRIMER NOMBRE', get: r => r.first_name || '' },
    { key: 'segundo_nombre', label: 'SEGUNDO NOMBRE', get: r => r.second_name || '' },
    { key: 'primer_apellido', label: 'PRIMER APELLIDO', get: r => r.last_name || '' },
    { key: 'segundo_apellido', label: 'SEGUNDO APELLIDO', get: r => r.second_last_name || '' },
    { key: 'identificacion', label: 'IDENTIFICACIÓN', get: r => r.identity_number || '' },
    { key: 'telefono', label: 'TELÉFONO', get: r => r.phone || r.home_phone || '' },
    { key: 'correo', label: 'CORREO', get: r => r.email || '' },
    { key: 'sector', label: 'SECTOR', get: r => r.sector_name || '' },
    { key: 'curso_oferta', label: 'CURSO / OFERTA', get: r => r.specialty_course || '' },
    { key: 'sede', label: 'SEDE', get: r => r.campus_classroom || '' },
    { key: 'turno', label: 'TURNO', get: r => r.shift_name || '' },
    { key: 'sexo', label: 'SEXO', get: r => r.sex || '' },
    { key: 'estado', label: 'ESTADO', isStatus: true, get: r => (r.status === 'ANULADA' ? 'ANULADA' : (r.management_status || 'MATRICULADO')) },
    { key: 'responsable', label: 'RESPONSABLE', get: r => (window.CLMAuth?.resolveFullNameByIdentity ? window.CLMAuth.resolveFullNameByIdentity(r.attending_staff_name, r.registered_by_email) : (r.attending_staff_name || '')) },
    { key: 'observaciones', label: 'OBSERVACIONES', get: r => r.observations || '' },
    { key: 'fecha_inicio', label: 'FECHA DE INICIO', get: r => formatDateEs(r.course_start_date) },
    { key: 'horario_curso_1', label: 'HORARIO CURSO 1', get: r => r.schedule_time || '' },
    { key: 'tipo_identificacion', label: 'TIPO DE IDENTIFICACIÓN', get: r => r.identification_type || '' },
    { key: 'fecha_nacimiento', label: 'FECHA DE NACIMIENTO', get: r => formatDateEs(r.birth_date) },
    { key: 'lugar_nacimiento', label: 'LUGAR DE NACIMIENTO', get: r => r.birth_place || '' },
    { key: 'nacionalidad', label: 'NACIONALIDAD', get: r => r.nationality || '' },
    { key: 'estado_civil', label: 'ESTADO CIVIL', get: r => r.marital_status || '' },
    { key: 'etnia', label: 'ETNIA', get: r => r.ethnicity || '' },
    { key: 'idioma', label: 'IDIOMA', get: r => r.language || '' },
    { key: 'discapacidad', label: 'DISCAPACIDAD / CONDICIÓN', get: r => r.disability_condition || '' },
    { key: 'departamento_domiciliar', label: 'DEPARTAMENTO DOMICILIAR', get: r => r.home_department || '' },
    { key: 'municipio_domiciliar', label: 'MUNICIPIO DOMICILIAR', get: r => r.home_municipality || '' },
    { key: 'distrito', label: 'DISTRITO', get: r => r.district || '' },
    { key: 'comunidad_barrio', label: 'COMUNIDAD / BARRIO', get: r => r.community_neighborhood || '' },
    { key: 'area', label: 'ÁREA', get: r => r.residence_area || '' },
    { key: 'direccion_domiciliar', label: 'DIRECCIÓN DOMICILIAR', get: r => r.address || '' },
    { key: 'telefono_domicilio', label: 'TELÉFONO DOMICILIO', get: r => r.home_phone || '' },
    { key: 'nivel_academico', label: 'NIVEL ACADÉMICO', get: r => r.academic_level || '' },
    { key: 'profesion_oficio', label: 'PROFESIÓN U OFICIO', get: r => r.profession_occupation || '' },
    { key: 'trabaja', label: '¿TRABAJA?', get: r => formatYesNo(r.is_working) },
    { key: 'num_personas_hogar', label: 'NÚM. PERSONAS EN EL HOGAR', get: r => (r.household_members_count ?? '') === '' ? '' : String(r.household_members_count) },
    { key: 'emergencia_nombre', label: 'EMERGENCIA - NOMBRE', get: r => r.emergency_contact_name || '' },
    { key: 'emergencia_parentesco', label: 'EMERGENCIA - PARENTESCO', get: r => r.emergency_contact_relationship || '' },
    { key: 'emergencia_telefono', label: 'EMERGENCIA - TELÉFONO', get: r => r.emergency_contact_phone || '' },
    { key: 'emergencia_direccion', label: 'EMERGENCIA - DIRECCIÓN', get: r => r.emergency_contact_address || '' },
    { key: 'tipo_formacion', label: 'TIPO DE FORMACIÓN', get: r => r.training_type || '' },
    { key: 'modalidad', label: 'MODALIDAD', get: r => r.modality || '' },
    { key: 'grupo_clase', label: 'GRUPO DE CLASE', get: r => r.class_group || '' },
    { key: 'tipo_beca', label: 'TIPO DE BECA', get: r => r.scholarship_type || '' },
    { key: 'es_repitente', label: 'ES REPITENTE', get: r => (r.is_repeater ? 'SÍ' : 'NO') },
    { key: 'documentos_presentados', label: 'DOCUMENTOS PRESENTADOS', get: r => formatDocuments(r.documents_presented) },
    { key: 'canal_matricula', label: 'CANAL DE MATRÍCULA', get: r => r.enrollment_channel || '' },
    { key: 'telefono_seguimiento', label: 'TELÉFONO DE SEGUIMIENTO', get: r => formatFollowup(r) },
    { key: 'fecha_hora_registro', label: 'FECHA / HORA REGISTRO', get: r => formatDateTimeEs(r.registered_at) },
    { key: 'correo_usuario_registro', label: 'CORREO USUARIO REGISTRO', get: r => r.registered_by_email || '' },
    { key: 'creado_por_email', label: 'CREADO_POR_EMAIL', get: r => r.created_by_email || r.registered_by_email || '' },
    { key: 'fecha_creacion', label: 'FECHA_CREACION', get: r => formatDateTimeEs(r.created_at || r.registered_at) },
    { key: 'actualizado_por_email', label: 'ACTUALIZADO_POR_EMAIL', get: r => r.updated_by_email || r.registered_by_email || '' },
    { key: 'fecha_actualizacion', label: 'FECHA_ACTUALIZACION', get: r => formatDateTimeEs(r.updated_at || r.registered_at) },
  ];

  const COMPACT_COLUMN_KEYS = new Set([
    'codigo_clm',
    'fecha_matricula',
    'primer_nombre',
    'primer_apellido',
    'identificacion',
    'telefono',
    'sector',
    'curso_oferta',
    'turno',
    'estado',
    'responsable',
    'fecha_hora_registro',
  ]);

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  function initStudentsPage() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);
    if (!byId('studentsTableBody')) return;

    const statusBadge = byId('studentsConnectionStatus');
    const avatarEl = byId('studentsUserAvatar');
    const nameEl = byId('studentsUserName');
    const roleEl = byId('studentsUserRole');
    const searchInput = byId('studentsSearch');
    const sectorFilter = byId('studentsSectorFilter');
    const shiftFilter = byId('studentsShiftFilter');
    const statusFilter = byId('studentsStatusFilter');
    const staffFilter = byId('studentsStaffFilter');
    const tableHead = byId('studentsTableHead');
    const tableBody = byId('studentsTableBody');
    const countPill = byId('studentsCountPill');
    const subbanner = byId('studentsSubbanner');
    const auditFooter = byId('studentsAuditFooter');

    const detailModal = byId('studentDetailModal');
    const detailCode = byId('studentDetailCode');
    const detailTitle = byId('studentDetailTitle');
    const detailBody = byId('studentDetailBody');
    const detailOpenSheet = byId('studentDetailOpenSheet');

    const state = {
      mode: 'local',
      supabase: null,
      profile: null,
      perms: null,
      viewMode: 'full', // 'full' (56 cols) | 'compact'
      enrollments: [],
      filtered: [],
    };

    function readLocalEnrollments() {
      try {
        const parsed = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    function writeLocalEnrollments(list) {
      localStorage.setItem(LOCAL_ENROLLMENTS_KEY, JSON.stringify(list));
    }

    function populateStaffFilter() {
      const prev = staffFilter.value;
      const names = [...new Set(
        state.enrollments
          .map(r => String(r.attending_staff_name || '').trim())
          .filter(Boolean)
      )].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

      staffFilter.replaceChildren();
      const allOpt = document.createElement('option');
      allOpt.value = '';
      allOpt.textContent = 'Todos los responsables';
      staffFilter.append(allOpt);
      for (const n of names) {
        const opt = document.createElement('option');
        opt.value = n;
        opt.textContent = n;
        staffFilter.append(opt);
      }
      if (prev && names.includes(prev)) staffFilter.value = prev;
    }

    function getVisibleColumns() {
      if (state.viewMode === 'compact') {
        return OFFICIAL_COLUMNS.filter(col => COMPACT_COLUMN_KEYS.has(col.key));
      }
      return OFFICIAL_COLUMNS;
    }

    function openDetailModal(row) {
      const code = formatEnrollmentNumber(row.enrollment_number);
      const fullName = [row.first_name, row.second_name, row.last_name, row.second_last_name].filter(Boolean).join(' ') || 'Sin nombre';
      detailCode.textContent = `N° MATRÍCULA: ${code} · ${row.status === 'ANULADA' ? 'ANULADA' : (row.management_status || 'MATRICULADO')}`;
      detailTitle.textContent = fullName;
      detailOpenSheet.href = `matriculas.html?cargar=${encodeURIComponent(code)}`;

      const sections = [
        {
          title: 'Datos Generales y Académicos',
          keys: ['codigo_clm', 'fecha_matricula', 'sector', 'curso_oferta', 'sede', 'turno', 'fecha_inicio', 'horario_curso_1', 'tipo_formacion', 'modalidad', 'grupo_clase', 'tipo_beca', 'es_repitente', 'estado'],
        },
        {
          title: 'Identificación y Datos Personales',
          keys: ['primer_nombre', 'segundo_nombre', 'primer_apellido', 'segundo_apellido', 'tipo_identificacion', 'identificacion', 'fecha_nacimiento', 'lugar_nacimiento', 'nacionalidad', 'sexo', 'estado_civil', 'etnia', 'idioma', 'discapacidad'],
        },
        {
          title: 'Domicilio, Contacto y Perfil Socioeconómico',
          keys: ['departamento_domiciliar', 'municipio_domiciliar', 'distrito', 'comunidad_barrio', 'area', 'direccion_domiciliar', 'telefono', 'telefono_domicilio', 'correo', 'nivel_academico', 'profesion_oficio', 'trabaja', 'num_personas_hogar'],
        },
        {
          title: 'Contacto de Emergencia',
          keys: ['emergencia_nombre', 'emergencia_parentesco', 'emergencia_telefono', 'emergencia_direccion'],
        },
        {
          title: 'Documentos, Seguimiento y Auditoría',
          keys: ['documentos_presentados', 'canal_matricula', 'responsable', 'telefono_seguimiento', 'observaciones', 'fecha_hora_registro', 'correo_usuario_registro', 'creado_por_email', 'fecha_creacion', 'actualizado_por_email', 'fecha_actualizacion'],
        },
      ];

      const colByKey = new Map(OFFICIAL_COLUMNS.map(c => [c.key, c]));
      detailBody.replaceChildren();

      for (const sec of sections) {
        const block = document.createElement('section');
        block.className = 'db-detail-section';
        const h4 = document.createElement('h4');
        h4.textContent = sec.title;
        block.append(h4);

        const grid = document.createElement('div');
        grid.className = 'db-detail-grid';

        for (const k of sec.keys) {
          const col = colByKey.get(k);
          if (!col) continue;
          const item = document.createElement('div');
          item.className = 'db-detail-item';
          const lbl = document.createElement('span');
          lbl.textContent = col.label;
          const val = document.createElement('strong');
          val.textContent = col.get(row) || '—';
          item.append(lbl, val);
          grid.append(item);
        }
        block.append(grid);
        detailBody.append(block);
      }

      detailModal.hidden = false;
      detailModal.setAttribute('aria-hidden', 'false');
    }

    function closeDetailModal() {
      detailModal.hidden = true;
      detailModal.setAttribute('aria-hidden', 'true');
    }

    async function handleDeleteEnrollment(row) {
      if (!state.perms?.deleteData) return;
      const code = formatEnrollmentNumber(row.enrollment_number);
      const fullName = [row.first_name, row.last_name].filter(Boolean).join(' ');
      const reason = window.prompt(
        `ELIMINACIÓN EXCLUSIVA DE SUPERADMINISTRADOR\n\nMatrícula N.° ${code} (${fullName}).\nIndique el motivo obligatorio para auditoría (mínimo 5 caracteres):`
      );
      if (reason === null) return;
      if (reason.trim().length < 5) {
        window.alert('Operación cancelada: el motivo debe tener al menos 5 caracteres.');
        return;
      }
      const confirmDelete = window.confirm(
        `¿Confirma ELIMINAR permanentemente el registro N.° ${code} (${fullName})?\n\nEsta acción es irreversible y quedará registrada en la bitácora de auditoría.`
      );
      if (!confirmDelete) return;

      if (state.mode !== 'supabase' || !state.supabase) {
        const remaining = readLocalEnrollments().filter(item => item.enrollment_id !== row.enrollment_id);
        writeLocalEnrollments(remaining);
        window.CLMAuth?.logAuditEvent({
          actor: state.profile,
          action: 'ELIMINAR MATRÍCULA',
          code,
          detail: `${fullName} · Motivo: ${reason.trim()}`,
        });
        try {
          const ch = new BroadcastChannel('clm2027_live_sync');
          ch.postMessage({ type: 'ENROLLMENT_DELETED', code, at: Date.now() });
          ch.close();
        } catch {}
        await loadData();
        return;
      }

      const { error } = await state.supabase
        .from('enrollments')
        .delete()
        .eq('id', row.enrollment_id);

      if (error) {
        window.alert(`No se pudo eliminar en Supabase: ${error.message}`);
        return;
      }
      await loadData();
    }

    function renderTable() {
      const term = (searchInput.value || '').trim().toLowerCase();
      const sectorVal = normalizeText(sectorFilter.value);
      const shiftVal = normalizeText(shiftFilter.value);
      const statusVal = statusFilter.value;
      const staffVal = normalizeText(staffFilter.value);

      state.filtered = state.enrollments.filter(r => {
        if (sectorVal && normalizeText(r.sector_name) !== sectorVal) return false;
        if (shiftVal && normalizeText(r.shift_name) !== shiftVal) return false;
        if (statusVal) {
          const rStatus = r.status === 'ANULADA' ? 'ANULADA' : 'ACTIVA';
          if (rStatus !== statusVal) return false;
        }
        if (staffVal && normalizeText(r.attending_staff_name) !== staffVal) return false;
        if (term) {
          const hay = OFFICIAL_COLUMNS.map(c => c.get(r)).join(' ').toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      });

      countPill.textContent = `${state.filtered.length} de ${state.enrollments.length} matrícula${state.enrollments.length === 1 ? '' : 's'}`;

      const cols = getVisibleColumns();
      subbanner.textContent = state.viewMode === 'full'
        ? `Mostrando ${state.filtered.length} registro(s) · 56 columnas oficiales (Acciones y N° permanecen fijos a la izquierda · Acciones: Ver detalle, Abrir en Ficha o Eliminar)`
        : `Vista resumida (${cols.length} columnas clave) · La exportación a Excel incluye siempre las 56 columnas completas (sin la columna Acciones)`;

      // Header
      const trHead = document.createElement('tr');
      const thAct = document.createElement('th');
      thAct.className = 'no-print col-sticky-actions';
      thAct.textContent = 'ACCIONES';
      thAct.title = 'Botones rápidos por fila: Ver (los 56 datos), Ficha (abrir en Hoja de Matrícula) y × (Eliminar, solo Superadministrador). No se exporta a Excel.';
      trHead.append(thAct);

      for (const col of cols) {
        const th = document.createElement('th');
        th.textContent = col.label;
        if (col.sticky) th.className = col.sticky;
        trHead.append(th);
      }
      tableHead.replaceChildren(trHead);

      // Body
      tableBody.replaceChildren();
      if (!state.filtered.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = cols.length + 1;
        td.className = 'empty-cell';
        td.textContent = state.enrollments.length
          ? 'No hay estudiantes o matrículas que coincidan con los filtros seleccionados.'
          : 'Aún no hay matrículas guardadas. Registre una desde el módulo de Matrículas y aparecerá aquí al instante.';
        tr.append(td);
        tableBody.append(tr);
        return;
      }

      for (const row of state.filtered) {
        const tr = document.createElement('tr');
        if (row.status === 'ANULADA') tr.className = 'row-cancelled';

        // Acciones por fila
        const tdAct = document.createElement('td');
        tdAct.className = 'no-print col-sticky-actions';
        const actWrap = document.createElement('div');
        actWrap.className = 'db-row-actions';

        const viewBtn = document.createElement('button');
        viewBtn.type = 'button';
        viewBtn.className = 'db-mini-btn db-mini-view';
        viewBtn.title = 'Ver los 56 datos en ficha';
        viewBtn.textContent = 'Ver';
        viewBtn.addEventListener('click', () => openDetailModal(row));
        actWrap.append(viewBtn);

        const openLink = document.createElement('a');
        openLink.className = 'db-mini-btn db-mini-edit';
        openLink.href = `matriculas.html?cargar=${encodeURIComponent(formatEnrollmentNumber(row.enrollment_number))}`;
        openLink.title = 'Abrir esta matrícula en la hoja oficial';
        openLink.textContent = 'Ficha';
        actWrap.append(openLink);

        if (state.perms?.deleteData) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'db-mini-btn db-mini-del';
          delBtn.title = 'Eliminar registro (exclusivo Superadministrador)';
          delBtn.textContent = '×';
          delBtn.addEventListener('click', () => handleDeleteEnrollment(row));
          actWrap.append(delBtn);
        }

        tdAct.append(actWrap);
        tr.append(tdAct);

        for (const col of cols) {
          const td = document.createElement('td');
          if (col.sticky) td.className = col.sticky;
          const val = col.get(row);
          if (col.isStatus) {
            const pill = document.createElement('span');
            pill.className = `db-status-pill ${row.status === 'ANULADA' ? 'is-cancelled' : 'is-active'}`;
            pill.textContent = val || 'MATRICULADO';
            td.append(pill);
          } else {
            td.textContent = val || '';
            if (val && String(val).length > 36) td.title = String(val);
          }
          tr.append(td);
        }

        tableBody.append(tr);
      }

      const actorText = state.profile ? `${state.profile.full_name} (${state.profile.role})` : '—';
      auditFooter.innerHTML =
        `<span><strong>Emitido por:</strong> ${escapeHtml(actorText)}</span>` +
        `<span><strong>Registros mostrados:</strong> ${state.filtered.length}</span>` +
        `<span><strong>Actualizado:</strong> ${escapeHtml(formatDateTimeEs(new Date().toISOString()))}</span>`;
    }

    function exportExcel56Columns() {
      const rows = state.filtered;
      const thHtml = OFFICIAL_COLUMNS.map(
        col => `<th style="background:#36537c;color:#ffffff;font-weight:bold;border:1px solid #2b466b;padding:6px 8px;white-space:nowrap;">${escapeHtml(col.label)}</th>`
      ).join('');

      const bodyHtml = rows.length
        ? rows.map(r => {
            const tds = OFFICIAL_COLUMNS.map(col => {
              const val = col.get(r);
              const style = col.key === 'codigo_clm'
                ? 'mso-number-format:"\\@";border:1px solid #c5d0df;padding:5px 7px;text-align:center;font-weight:bold;'
                : 'border:1px solid #c5d0df;padding:5px 7px;text-align:center;';
              return `<td style="${style}">${escapeHtml(val)}</td>`;
            }).join('');
            return `<tr>${tds}</tr>`;
          }).join('')
        : `<tr><td colspan="${OFFICIAL_COLUMNS.length}" style="border:1px solid #c5d0df;padding:10px;text-align:center;">Sin registros para exportar.</td></tr>`;

      const html = `
        <html xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="UTF-8"><style>th,td{text-align:center;vertical-align:middle;}</style></head>
        <body style="font-family:Arial,sans-serif;font-size:11px;text-align:center;">
          <table>
            <tr>
              <td colspan="${OFFICIAL_COLUMNS.length}" style="background:#10243d;color:#ffffff;font-size:14px;font-weight:bold;padding:10px;text-align:center;">
                MATRÍCULAS CLM ${window.CLMYear?.academicYear() || 2027} — BASE DE DATOS DE ESTUDIANTES (56 COLUMNAS OFICIALES) · Emitido: ${escapeHtml(formatDateTimeEs(new Date().toISOString()))}
              </td>
            </tr>
            <tr>${thHtml}</tr>
            ${bodyHtml}
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const sectorTag = sectorFilter.value ? `_${normalizeText(sectorFilter.value).replace(/\s+/g, '_')}` : '';
      a.download = `MATRICULAS_JCU_${window.CLMYear?.academicYear() || 2027}_BASE_ESTUDIANTES${sectorTag}_${new Date().toISOString().slice(0, 10)}.xls`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function loadData() {
      if (state.mode !== 'supabase' || !state.supabase) {
        const list = readLocalEnrollments().sort(
          (a, b) => (Number(a.enrollment_number) || 0) - (Number(b.enrollment_number) || 0)
        );
        state.enrollments = list;
        statusBadge.textContent = 'En tiempo real (Local)';
        populateStaffFilter();
        renderTable();
        return;
      }

      if (!statusBadge.textContent.includes('En tiempo real')) statusBadge.textContent = 'Sincronizando base…';
      const buildQuery = () =>
        state.supabase
          .from('enrollment_sheets_view')
          .select('*')
          .order('enrollment_number', { ascending: true });
      const { data, error } = window.CLMAuth?.fetchAllRows
        ? await window.CLMAuth.fetchAllRows(buildQuery)
        : await buildQuery();

      if (error) {
        statusBadge.textContent = 'Error de consulta';
        tableBody.innerHTML = `<tr><td colspan="12" class="empty-cell">No se pudo leer la base de datos: ${escapeHtml(error.message)}</td></tr>`;
        return;
      }

      state.enrollments = data || [];
      statusBadge.textContent = 'En tiempo real';
      populateStaffFilter();
      renderTable();
      window.CLMAuth?.renderGlobalQuotaAlert({ enrollments: state.enrollments });
    }

    let realtimeChannel = null;
    function attachSupabaseRealtime() {
      if (!state.supabase || realtimeChannel) return;
      try {
        realtimeChannel = state.supabase
          .channel('clm2027-students-db-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, () => { loadData(); })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => { loadData(); })
          .subscribe();
      } catch {
        // ignore
      }
    }

    // Eventos UI
    searchInput.addEventListener('input', renderTable);
    sectorFilter.addEventListener('change', renderTable);
    shiftFilter.addEventListener('change', renderTable);
    statusFilter.addEventListener('change', renderTable);
    staffFilter.addEventListener('change', renderTable);

    byId('btnModeFull').addEventListener('click', () => {
      state.viewMode = 'full';
      byId('btnModeFull').classList.add('active');
      byId('btnModeCompact').classList.remove('active');
      renderTable();
    });

    byId('btnModeCompact').addEventListener('click', () => {
      state.viewMode = 'compact';
      byId('btnModeCompact').classList.add('active');
      byId('btnModeFull').classList.remove('active');
      renderTable();
    });

    byId('btnRefreshStudents').addEventListener('click', loadData);
    byId('btnExportStudentsExcel').addEventListener('click', exportExcel56Columns);
    // ======================================================================
    // IMPRESIÓN HORIZONTAL AJUSTADA (CARTA / LEGAL) — SIN CORTAR COLUMNAS
    // ======================================================================
    const paperSelect = byId('studentsPrintPaper');
    const printContainer = byId('studentsPrintContainer');
    const PAPER_LABELS = { 'legal landscape': 'Legal horizontal', 'letter landscape': 'Carta horizontal' };

    function applyPrintPageSize() {
      const paper = PAPER_LABELS[paperSelect?.value] ? paperSelect.value : 'legal landscape';
      let styleEl = document.getElementById('clmDynamicPrintPage');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'clmDynamicPrintPage';
      }
      styleEl.textContent = `@page { size: ${paper}; margin: 7mm 7mm; }`;
      document.head.appendChild(styleEl); // siempre al final para ganar sobre reportes.css
      return paper;
    }

    // Columna virtual con el nombre completo (se repite en cada bloque para no perder la fila)
    const NAME_COL = {
      key: 'estudiante_nombre',
      label: 'ESTUDIANTE',
      get: r => [r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' '),
    };

    /** Divide las columnas en bloques horizontales que caben legibles en la hoja. */
    function getPrintBands(paper) {
      if (state.viewMode === 'compact') {
        const cols = getVisibleColumns();
        return [{ title: '', cols }];
      }
      const perBand = paper === 'letter landscape' ? 11 : 14;
      const anchor = [OFFICIAL_COLUMNS[0], NAME_COL];
      const rest = OFFICIAL_COLUMNS.slice(1);
      const total = Math.ceil(rest.length / perBand);
      const bands = [];
      for (let i = 0; i < rest.length; i += perBand) {
        const part = rest.slice(i, i + perBand);
        const from = i + 2;
        const to = i + 1 + part.length;
        bands.push({
          title: `PARTE ${bands.length + 1} DE ${total} — COLUMNAS ${from} A ${to} (N° y Estudiante se repiten como referencia)`,
          cols: anchor.concat(part),
        });
      }
      return bands;
    }

    function getPaper() {
      return PAPER_LABELS[paperSelect?.value] ? paperSelect.value : 'legal landscape';
    }

    function getStatusText(r) {
      return r.status === 'ANULADA' ? 'ANULADA' : (r.management_status || 'MATRICULADO');
    }

    function getFilterSummary() {
      const parts = [];
      if (sectorFilter.value) parts.push('Sector: ' + sectorFilter.value);
      if (shiftFilter.value) parts.push('Turno: ' + shiftFilter.value);
      if (statusFilter.value) parts.push('Estado: ' + (statusFilter.value === 'ANULADA' ? 'Anuladas' : 'Activas'));
      if (staffFilter.value) parts.push('Responsable: ' + staffFilter.value);
      if ((searchInput.value || '').trim()) parts.push('Búsqueda: "' + searchInput.value.trim() + '"');
      return parts.length ? parts.join(' · ') : 'Todos los registros';
    }

    function buildPrintView() {
      if (!printContainer) return;
      const paper = applyPrintPageSize();
      const rows = state.filtered || [];
      const stamp = formatDateTimeEs(new Date().toISOString());
      const modeText = state.viewMode === 'compact' ? 'Vista resumida (12 columnas clave)' : 'Base completa (56 columnas)';
      const emptyMsg = 'No hay matrículas que coincidan con los filtros seleccionados.';
      let html = `<div class="print-meta-line">${rows.length} registro(s) · ${escapeHtml(modeText)} · ${escapeHtml(getFilterSummary())} · ${escapeHtml(PAPER_LABELS[paper])} · Impreso: ${escapeHtml(stamp)}</div>`;

      getPrintBands(paper).forEach((band, idx) => {
        if (band.title) {
          html += `<div class="print-band-title${idx > 0 ? ' band-break' : ''}">${escapeHtml(band.title)}</div>`;
        }
        html += '<table class="print-fit-table"><thead><tr>' +
          band.cols.map(c => `<th class="pc-${c.key}">${escapeHtml(c.label)}</th>`).join('') +
          '</tr></thead><tbody>' +
          (rows.length ? '' : `<tr><td colspan="${band.cols.length}" class="print-empty-cell">${emptyMsg}</td></tr>`) +
          rows.map(r => `<tr class="${r.status === 'ANULADA' ? 'is-cancelled' : ''}">` +
            band.cols.map(c => `<td class="pc-${c.key}">${escapeHtml((c.isStatus ? getStatusText(r) : c.get(r)) || '')}</td>`).join('') +
            '</tr>').join('') +
          '</tbody></table>';
      });
      printContainer.innerHTML = html;
    }

    // ======================================================================
    // DESCARGA DIRECTA EN PDF (MISMO DISEÑO DE LA TABLA, HORIZONTAL)
    // ======================================================================
    function loadScriptOnce(globalCheck, fileName) {
      if (globalCheck()) return Promise.resolve();
      const candidates = [`vendor/${fileName}`, `public/vendor/${fileName}`, `/vendor/${fileName}`];
      return candidates.reduce((chain, src) => chain.catch(() => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => (globalCheck() ? resolve() : reject(new Error('no global')));
        s.onerror = () => { s.remove(); reject(new Error('404 ' + src)); };
        document.head.appendChild(s);
      })), Promise.reject(new Error('start')));
    }

    async function ensurePdfLib() {
      await loadScriptOnce(() => !!window.jspdf?.jsPDF, 'jspdf.umd.min.js');
      await loadScriptOnce(() => !!window.jspdf?.jsPDF?.API?.autoTable, 'jspdf.plugin.autotable.min.js');
    }

    async function downloadStudentsPdf() {
      const btn = byId('btnDownloadStudentsPdf');
      const original = btn.textContent;
      btn.disabled = true;
      btn.textContent = '⏳ Generando PDF…';
      try {
        await ensurePdfLib();
        const paper = getPaper();
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: paper === 'letter landscape' ? 'letter' : 'legal' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 7;
        const rows = state.filtered || [];
        const stamp = formatDateTimeEs(new Date().toISOString());
        const actor = state.profile?.full_name || '—';
        const modeText = state.viewMode === 'compact' ? 'Vista resumida (12 columnas clave)' : 'Base completa (56 columnas)';
        const NAVY = [54, 83, 124];

        const drawHeader = () => {
          doc.setFillColor(...NAVY);
          doc.rect(margin, margin, pageW - margin * 2, 10, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11);
          doc.text(`BASE DE DATOS DE ESTUDIANTES — MATRÍCULAS CLM ${window.CLMYear?.academicYear() || 2027} (56 COLUMNAS OFICIALES)`, pageW / 2, margin + 6.6, { align: 'center' });
          doc.setFillColor(238, 243, 249);
          doc.rect(margin, margin + 10, pageW - margin * 2, 6, 'F');
          doc.setTextColor(30, 58, 95);
          doc.setFontSize(7);
          doc.text(`${rows.length} registro(s) · ${modeText} · ${getFilterSummary()} · ${PAPER_LABELS[paper]}`, margin + 2, margin + 14);
        };
        const drawFooter = () => {
          const page = doc.internal.getCurrentPageInfo().pageNumber;
          doc.setDrawColor(148, 163, 184);
          doc.line(margin, pageH - margin - 4, pageW - margin, pageH - margin - 4);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(71, 85, 105);
          doc.text(`Emitido por: ${actor} · Generado: ${stamp} · Centro Cultural y Politécnico José Coronel Urtecho ¡No Volverá el Pasado!`, margin, pageH - margin);
          doc.text(`Página ${page}`, pageW - margin, pageH - margin, { align: 'right' });
        };

        let startY = margin + 19;
        getPrintBands(paper).forEach((band, idx) => {
          if (idx > 0) {
            doc.addPage();
            startY = margin + 19;
          }
          if (band.title) {
            doc.setFillColor(226, 232, 240);
            doc.rect(margin, startY, pageW - margin * 2, 5, 'F');
            doc.setTextColor(30, 58, 95);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            doc.text(band.title, margin + 2, startY + 3.5);
            startY += 6;
          }
          const body = rows.length
            ? rows.map(r => band.cols.map(c => String((c.isStatus ? getStatusText(r) : c.get(r)) || '')))
            : [[{ content: 'No hay matrículas que coincidan con los filtros seleccionados.', colSpan: band.cols.length, styles: { halign: 'center', textColor: [71, 85, 105] } }]];
          const columnStyles = {};
          band.cols.forEach((c, i) => {
            if (c.key === 'codigo_clm') columnStyles[i] = { cellWidth: 9, halign: 'center', fontStyle: 'bold' };
            if (c.key === 'estudiante_nombre') columnStyles[i] = { cellWidth: 34, fontStyle: 'bold' };
          });
          doc.autoTable({
            head: [band.cols.map(c => c.label)],
            body,
            startY,
            margin: { top: margin + 19, left: margin, right: margin, bottom: margin + 6 },
            tableWidth: 'auto',
            theme: 'grid',
            styles: { font: 'helvetica', fontSize: state.viewMode === 'compact' ? 7.5 : 6.5, cellPadding: 1.2, overflow: 'linebreak', halign: 'center', valign: 'middle', lineColor: [148, 163, 184], lineWidth: 0.1, textColor: [15, 23, 42] },
            headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle', fontSize: state.viewMode === 'compact' ? 7 : 6 },
            alternateRowStyles: { fillColor: [244, 247, 251] },
            columnStyles,
            didParseCell: data => {
              if (data.section === 'body' && rows[data.row.index]?.status === 'ANULADA') data.cell.styles.textColor = [185, 28, 28];
            },
            didDrawPage: () => { drawHeader(); drawFooter(); },
          });
        });

        const dateTag = new Date().toISOString().slice(0, 10);
        const sectorTag = sectorFilter.value ? '_' + normalizeText(sectorFilter.value).replace(/[^A-Z0-9]+/g, '_') : '';
        doc.save(`Base_Estudiantes_CLM_${window.CLMYear?.academicYear() || 2027}${sectorTag}_${state.viewMode === 'compact' ? 'Resumida' : 'Completa'}_${dateTag}.pdf`);
      } catch (err) {
        console.error(err);
        alert('No se pudo generar el PDF para descargar. Use "PDF / Imprimir" y elija "Guardar como PDF".');
      } finally {
        btn.disabled = false;
        btn.textContent = original;
      }
    }

    paperSelect?.addEventListener('change', applyPrintPageSize);
    window.addEventListener('beforeprint', buildPrintView); // también cubre Ctrl+P
    applyPrintPageSize();
    byId('btnPrintStudents')?.addEventListener('click', () => {
      buildPrintView();
      window.print();
    });
    byId('btnDownloadStudentsPdf')?.addEventListener('click', downloadStudentsPdf);

    byId('closeStudentDetailModal').addEventListener('click', closeDetailModal);
    byId('dismissStudentDetailModal').addEventListener('click', closeDetailModal);
    detailModal.addEventListener('click', e => { if (e.target === detailModal) closeDetailModal(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !detailModal.hidden) closeDetailModal();
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const liveChannel = new BroadcastChannel('clm2027_live_sync');
      liveChannel.addEventListener('message', () => { loadData(); });
    }
    window.addEventListener('storage', e => {
      if (state.mode === 'local' && (!e.key || e.key === LOCAL_ENROLLMENTS_KEY)) loadData();
    });
    window.addEventListener('focus', () => { loadData(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loadData();
    });

    byId('logoutButton')?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        if (state.profile?.id) {
          try {
            await state.supabase.from('active_sessions')
              .update({
                status: 'FINALIZADA',
                enrollment_code: null,
                last_activity_at: new Date().toISOString(),
                observation: 'Cierre de sesión',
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

    function applyProfile(profile) {
      state.profile = profile;
      const perms = window.CLMAuth.getPermissions(profile);
      state.perms = perms;

      nameEl.textContent = profile.full_name;
      roleEl.textContent = profile.role;
      avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });

      const adminTitle = byId('adminNavTitle');
      if (adminTitle) adminTitle.hidden = !(allowed.has('usuarios') || allowed.has('auditoria'));

      const newLink = byId('btnNewEnrollmentLink');
      if (newLink) newLink.hidden = !perms.registerEnrollments;
    }

    bootFn = async function bootStudents() {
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
        const perms = window.CLMAuth?.getPermissions(profile);
        if (error || !profile?.active || !perms?.consultEnrollments || !perms?.nav?.includes('estudiantes')) {
          window.location.replace('panel.html');
          return;
        }

        applyProfile(profile);
        attachSupabaseRealtime();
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

      const perms = window.CLMAuth.getPermissions(activeLocal);
      if (!perms?.consultEnrollments || !perms?.nav?.includes('estudiantes')) {
        window.location.replace('panel.html');
        return;
      }

      applyProfile(activeLocal);
      await loadData();
    };

    bootFn();
  }

  window.__CLM_BOOT_STUDENTS__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initStudentsPage, { once: true });
    } else {
      initStudentsPage();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitStudents = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initStudentsPage();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitStudents), { once: true });
  } else {
    queueMicrotask(fallbackInitStudents);
  }
})();
