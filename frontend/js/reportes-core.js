// ============================================================================
// MATRÍCULAS CLM 2027 — REPORTES DE DIRECCIÓN (RESUMEN CLM 2027 — DIRECCIÓN)
// Conectado en tiempo real con Matrículas (Supabase o almacenamiento local).
// Exportación a Excel (.xls con formato oficial) y PDF / Impresión filtrada.
// ============================================================================
(function () {
  if (window.__CLM_REPORTS_CORE_LOADED__) return;
  window.__CLM_REPORTS_CORE_LOADED__ = true;

  const LOCAL_ENROLLMENTS_KEY = 'clm2027_local_enrollments_v1';
  const LOCAL_METAS_KEY = 'clm2027_course_metas_v1';
  const DEFAULT_META_BASE = 40;

  // Catálogo base inicial (se complementa automáticamente con Oferta CLM en Supabase
  // y con cualquier curso que tenga matrículas registradas en la ficha).
  const SEED_COURSES = [
    { sector: 'ARTE Y CULTURA', course: 'COMPOSICION MUSICAL', meta_base: 40 },
    { sector: 'ARTE Y CULTURA', course: 'TECNICA BASICA DE CANTO', meta_base: 40 },
    { sector: 'ARTE Y CULTURA', course: 'COMPOSICION COREOGRAFICA', meta_base: 40 },
    { sector: 'ARTE Y CULTURA', course: 'APRECIACION DE LA MUSICA NICARAGUENSE', meta_base: 40 },
    { sector: 'ARTE Y CULTURA', course: 'CREACION DE PODCAST', meta_base: 40 },
    { sector: 'ARTE Y CULTURA', course: 'PRODUCCION DE EVENTOS CULTURALES', meta_base: 40 },
  ];

  function normalizeText(text) {
    return String(text || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
  }

  function normalizeOfficialSectorKey(rawSector) {
    const norm = normalizeText(rawSector);
    if (!norm) return 'SIN SECTOR';
    if (norm.includes('ARTE') || norm.includes('CULTUR')) return 'ARTE Y CULTURA';
    if (norm.includes('COMERCIO') || norm.includes('SERVICIO')) return 'COMERCIO Y SERVICIO';
    if (norm.includes('INDUSTRIA') || norm.includes('CONSTRUCCION')) return 'INDUSTRIA Y CONSTRUCCIÓN';
    return String(rawSector || '').trim().toUpperCase();
  }

  function formatSectorLabel(sectorKey) {
    switch (sectorKey) {
      case 'ARTE Y CULTURA': return 'Arte y Cultura';
      case 'COMERCIO Y SERVICIO': return 'Comercio y Servicio';
      case 'INDUSTRIA Y CONSTRUCCIÓN': return 'Industria y Construcción';
      case 'SIN SECTOR': return 'Sin sector asignado';
      default: return sectorKey;
    }
  }

  function formatIntEs(num) {
    const n = Math.round(Number(num) || 0);
    return n.toLocaleString('es-ES');
  }

  function formatPercentEs(numerator, denominator) {
    if (!denominator || denominator <= 0) return '0,0%';
    const pct = (numerator / denominator) * 100;
    return `${pct.toFixed(1).replace('.', ',')}%`;
  }

  function formatDateEs(isoDate) {
    if (!isoDate) return '';
    const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(isoDate);
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function formatDateTimeEs(dateObj = new Date()) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    if (Number.isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const h24 = d.getHours();
    const period = h24 >= 12 ? 'p. m.' : 'a. m.';
    const h12 = String(h24 % 12 || 12).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const sec = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${h12}:${min}:${sec} ${period}`;
  }

  function formatEnrollmentNumber(num) {
    if (num === null || num === undefined || num === '') return '';
    const str = String(num).trim();
    return /^\d+$/.test(str) ? str.padStart(2, '0') : str;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readCustomMetas() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_METAS_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeCustomMetas(map) {
    try {
      localStorage.setItem(LOCAL_METAS_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
  }

  function readLocalEnrollments() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  function initReportsPage() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);
    const tbody = byId('reportTableBody');
    if (!tbody) return;

    const statusBadge = byId('reportsConnectionStatus');
    const userAvatar = byId('reportUserAvatar');
    const userNameEl = byId('reportUserName');
    const userRoleEl = byId('reportUserRole');

    const sectorFilter = byId('reportSectorFilter');
    const shiftFilter = byId('reportShiftFilter');
    const courseSearch = byId('reportCourseSearch');
    const occupancyFilter = byId('reportOccupancyFilter');
    const sortOrderSelect = byId('reportSortOrder');
    const dateFromInput = byId('reportDateFrom');
    const dateToInput = byId('reportDateTo');
    const toggleDetail = byId('toggleStudentDetail');
    const activeFilterSummary = byId('activeFilterSummary');

    const bannerTitle = byId('reportBannerTitle');
    const subbanner = byId('reportSubbanner');
    const kpiTotalEnrollments = byId('kpiTotalEnrollments');
    const kpiTotalMetaBase = byId('kpiTotalMetaBase');
    const kpiTotalAvailable = byId('kpiTotalAvailable');
    const kpiOverallProgress = byId('kpiOverallProgress');
    const reportProgressAlert = byId('reportProgressAlert');

    const totalsLabel = byId('totalsLabel');
    const footMetaBase = byId('footMetaBase');
    const footEnrollments = byId('footEnrollments');
    const footAvailable = byId('footAvailable');
    const footProgress = byId('footProgress');

    const detailSection = byId('detailSection');
    const detailTableBody = byId('detailTableBody');
    const auditFooter = byId('reportAuditFooter');
    const districtLeaderName = byId('districtLeaderName');
    const districtLeaderMeta = byId('districtLeaderMeta');
    const districtTotalIdentified = byId('districtTotalIdentified');
    const districtRankingList = byId('districtRankingList');

    const btnRefresh = byId('btnRefreshReport');
    const btnExportExcel = byId('btnExportExcel');
    const btnExportPdf = byId('btnExportPdf');
    const logoutBtn = byId('logoutButton');

    const state = {
      mode: 'local', // 'supabase' | 'local'
      supabase: null,
      profile: null,
      canEditMeta: false,
      rawCatalog: [],
      catalogCourses: [], // [{ sector, course, meta_base }]
      enrollments: [], // all enrollments from Supabase or localStorage
      lastRenderedRows: [],
      lastFilteredEnrollments: [],
      lastTotals: { metaBase: 0, enrolled: 0, available: 0 },
    };

    function getFilterDescriptor() {
      const parts = [];
      if (sectorFilter.value) parts.push(`Indicador: ${sectorFilter.value}`);
      if (shiftFilter.value) parts.push(`Turno: ${shiftFilter.value}`);
      if (courseSearch.value.trim()) parts.push(`Curso: "${courseSearch.value.trim()}"`);
      if (occupancyFilter.value === 'with') parts.push('Solo con matrículas');
      if (occupancyFilter.value === 'without') parts.push('Sin matrículas');
      if (dateFromInput.value || dateToInput.value) {
        parts.push(`Fechas: ${formatDateEs(dateFromInput.value) || 'Inicio'} al ${formatDateEs(dateToInput.value) || 'Hoy'}`);
      }
      return parts.length ? parts.join(' · ') : 'Todos los indicadores y cursos';
    }

    function resolveEnrollmentIndicator(item, baseCatalog) {
      if (item.indicador) {
        return window.CLMCatalog?.normalizeIndicator
          ? window.CLMCatalog.normalizeIndicator(item.indicador, item.sector_name)
          : String(item.indicador).trim().toUpperCase();
      }
      const courseNorm = normalizeText(item.specialty_course);
      const found = baseCatalog.find(c => normalizeText(c.course) === courseNorm);
      if (found?.indicador) return String(found.indicador).trim().toUpperCase();
      const itemSector = normalizeOfficialSectorKey(item.sector_name);
      return window.CLMCatalog?.normalizeIndicator
        ? window.CLMCatalog.normalizeIndicator('', itemSector)
        : (itemSector === 'ARTE Y CULTURA' ? 'AYC' : 'CLM');
    }

    function buildSummaryData() {
      const selectedIndicator = normalizeText(sectorFilter.value);
      const selectedShift = shiftFilter.value;
      const searchNorm = normalizeText(courseSearch.value);
      const occupancy = occupancyFilter.value;
      const dateFrom = dateFromInput.value;
      const dateTo = dateToInput.value;

      const customMetas = {};
      const shiftMetas = {};
      const selectedShiftNorm = normalizeText(selectedShift);
      const baseCatalog = state.catalogCourses.length ? state.catalogCourses : SEED_COURSES;

      // 1. Filtrar matrículas ACTIVAS según los criterios seleccionados
      // Nota: Las matrículas de CUPO ADICIONAL (is_extra_quota) NO se cuentan dentro de las metas reales.
      const activeEnrollments = state.enrollments.filter(item => {
        if ((item.status || 'ACTIVA') !== 'ACTIVA') return false;
        if (item.is_extra_quota) return false;
        const itemSector = normalizeOfficialSectorKey(item.sector_name);
        const itemIndicator = resolveEnrollmentIndicator(item, baseCatalog);
        if (selectedIndicator && normalizeText(itemIndicator) !== selectedIndicator) return false;
        if (selectedShift) {
          const itemShiftNorm = normalizeText(item.shift_name);
          const itemShiftBucket = window.CLMCatalog?.resolveShiftBucket(item.shift_name) || itemShiftNorm;
          if (selectedShiftNorm === 'SABATINO') {
            if (!itemShiftBucket.startsWith('SABADO')) return false;
          } else if (selectedShiftNorm === 'DOMINICAL') {
            if (!itemShiftBucket.startsWith('DOMINGO')) return false;
          } else if (itemShiftBucket !== (window.CLMCatalog?.resolveShiftBucket(selectedShift) || selectedShiftNorm)) {
            return false;
          }
        }
        if (dateFrom && item.enrollment_date && item.enrollment_date < dateFrom) return false;
        if (dateTo && item.enrollment_date && item.enrollment_date > dateTo) return false;
        const courseNorm = normalizeText(item.specialty_course);
        if (searchNorm && !courseNorm.includes(searchNorm) && !normalizeText(itemSector).includes(searchNorm) && !normalizeText(itemIndicator).includes(searchNorm)) {
          return false;
        }
        return true;
      });

      // 2. Construir mapa unificado de cursos (Catálogo + Cursos con matrícula real)
      const courseMap = new Map();
      const upsertCourse = (sectorKey, courseName, defaultMeta, indicatorRaw = '') => {
        const cleanCourse = String(courseName || '').trim().toUpperCase();
        if (!cleanCourse) return null;
        const cleanSector = normalizeOfficialSectorKey(sectorKey);
        const indicador = window.CLMCatalog?.normalizeIndicator
          ? window.CLMCatalog.normalizeIndicator(indicatorRaw, cleanSector)
          : (indicatorRaw ? String(indicatorRaw).trim().toUpperCase() : (cleanSector === 'ARTE Y CULTURA' ? 'AYC' : 'CLM'));
        const key = `${cleanSector}||${normalizeText(cleanCourse)}`;
        const shiftMetaKey = selectedShiftNorm ? `${normalizeText(cleanCourse)}||${selectedShiftNorm}` : '';
        if (!courseMap.has(key)) {
          const explicitShiftMeta = shiftMetaKey && shiftMetas[shiftMetaKey] !== undefined
            ? Number(shiftMetas[shiftMetaKey])
            : NaN;
          const customMeta = customMetas[key];
          const metaBase = Number.isFinite(explicitShiftMeta) && explicitShiftMeta >= 0
            ? explicitShiftMeta
            : (Number.isFinite(Number(customMeta)) && Number(customMeta) >= 0
                ? Number(customMeta)
                : (defaultMeta !== undefined && defaultMeta !== null && Number.isFinite(Number(defaultMeta)) && Number(defaultMeta) >= 0
                    ? Number(defaultMeta)
                    : DEFAULT_META_BASE));
          courseMap.set(key, {
            key,
            shiftMetaKey,
            indicador,
            sectorKey: cleanSector,
            sectorLabel: formatSectorLabel(cleanSector),
            course: cleanCourse,
            metaBase,
            enrolled: 0,
          });
        } else if (indicatorRaw) {
          courseMap.get(key).indicador = indicador;
        }
        return courseMap.get(key);
      };

      for (const item of baseCatalog) {
        upsertCourse(item.sector, item.course, item.meta_base, item.indicador || '');
      }

      // Contar matrículas activas por curso (si un curso no estaba en catálogo, se agrega automático)
      for (const enr of activeEnrollments) {
        const sectorKey = normalizeOfficialSectorKey(enr.sector_name);
        const courseName = (enr.specialty_course || '').trim() || 'SIN CURSO ESPECIFICADO';
        const courseNorm = normalizeText(courseName);

        // Si el curso ya existe en el catálogo (incluso si en la matrícula no se eligió sector), asociarlo
        let entry = courseMap.get(`${sectorKey}||${courseNorm}`);
        if (!entry && sectorKey === 'SIN SECTOR') {
          for (const candidate of courseMap.values()) {
            if (normalizeText(candidate.course) === courseNorm) {
              entry = candidate;
              break;
            }
          }
        }
        if (!entry) {
          entry = upsertCourse(sectorKey, courseName, DEFAULT_META_BASE);
        }
        if (entry) entry.enrolled += 1;
      }

      // 3. Aplicar filtros de visualización sobre filas de cursos
      const INDICATOR_ORDER = {
        TIC: 1,
        CLM: 2,
        EC: 3,
        ING: 4,
        AYC: 5,
      };

      const rows = [...courseMap.values()]
        .filter(row => {
          // Ocultar cursos activos que aún no tienen meta asignada en turnos
          if (Number(row.metaBase || 0) <= 0) return false;
          if (selectedIndicator && normalizeText(row.indicador) !== selectedIndicator) return false;
          if (searchNorm && !normalizeText(row.course).includes(searchNorm) && !normalizeText(row.sectorLabel).includes(searchNorm) && !normalizeText(row.indicador).includes(searchNorm)) {
            return false;
          }
          if (occupancy === 'with' && row.enrolled <= 0) return false;
          if (occupancy === 'without' && row.enrolled > 0) return false;
          return true;
        })
        .map(row => {
          const available = Math.max(0, row.metaBase - row.enrolled);
          const pct = row.metaBase > 0 ? (row.enrolled / row.metaBase) * 100 : 0;
          return { ...row, available, pct };
        })
        .sort((a, b) => {
          const ordA = INDICATOR_ORDER[normalizeText(a.indicador)] || 99;
          const ordB = INDICATOR_ORDER[normalizeText(b.indicador)] || 99;
          if (ordA !== ordB) return ordA - ordB;
          return a.course.localeCompare(b.course, 'es', { sensitivity: 'base' });
        });

      const totals = rows.reduce(
        (acc, r) => {
          acc.metaBase += r.metaBase;
          acc.enrolled += r.enrolled;
          acc.available += r.available;
          return acc;
        },
        { metaBase: 0, enrolled: 0, available: 0 }
      );

      return { rows, totals, activeEnrollments };
    }

    function getReportShiftLabel(item) {
      const raw = normalizeText(item?.shift_name);
      if (raw.includes('SABADO') && raw.includes('DOMINGO')) return 'SÁBADO (TODO EL DÍA)';
      return item?.shift_name || '—';
    }

    function updateAuditFooter() {
      const actorName = state.profile?.full_name || 'Usuario autorizado';
      const actorRole = state.profile?.role || '';
      auditFooter.replaceChildren();

      const addItem = (label, value) => {
        const span = document.createElement('span');
        const strong = document.createElement('strong');
        strong.textContent = `${label}: `;
        span.append(strong, document.createTextNode(value));
        auditFooter.append(span);
      };

      addItem('Generado por', actorRole ? `${actorName} (${actorRole})` : actorName);
      addItem('Fecha y hora', formatDateTimeEs(new Date()));
      addItem('Filtro aplicado', getFilterDescriptor());
    }

    function computeDistrictReach(activeEnrollments) {
      const counts = new Map();
      let identifiedTotal = 0;
      for (const item of activeEnrollments) {
        const raw = String(item.district || '').trim();
        const norm = normalizeText(raw);
        if (!norm || norm === 'NO APLICA' || norm === 'N/A' || norm === '-') continue;
        const label = raw.toUpperCase();
        counts.set(label, (counts.get(label) || 0) + 1);
        identifiedTotal += 1;
      }
      const list = [...counts.entries()]
        .map(([district, count]) => ({
          district,
          count,
          pct: identifiedTotal > 0 ? (count / identifiedTotal) * 100 : 0,
        }))
        .sort((a, b) => b.count - a.count || a.district.localeCompare(b.district, 'es'));
      return { list, identifiedTotal };
    }

    function renderDistrictReachPanel(activeEnrollments) {
      if (!districtRankingList) return;
      const { list, identifiedTotal } = computeDistrictReach(activeEnrollments);
      if (districtTotalIdentified) {
        districtTotalIdentified.textContent = `${formatIntEs(identifiedTotal)} con distrito registrado`;
      }
      if (!list.length) {
        if (districtLeaderName) districtLeaderName.textContent = 'Sin registros';
        if (districtLeaderMeta) districtLeaderMeta.textContent = '0 matrículas (0,0% del alcance)';
        districtRankingList.innerHTML = '<div class="district-empty">Aún no hay matrículas con distrito registrado.</div>';
        return;
      }
      const leader = list[0];
      const topCount = leader.count;
      const leaders = list.filter(entry => entry.count === topCount);
      const eyebrowEl = byId('districtLeaderEyebrow');
      if (eyebrowEl) {
        eyebrowEl.textContent = leaders.length > 1
          ? '📍 DISTRITOS DE MAYOR ALCANCE (EMPATE)'
          : '📍 DISTRITO DE MAYOR ALCANCE';
      }
      if (districtLeaderName) {
        districtLeaderName.textContent = leaders.map(d => d.district).join(' · ');
      }
      if (districtLeaderMeta) {
        districtLeaderMeta.textContent = leaders.length > 1
          ? `${formatIntEs(topCount)} matrícula${topCount === 1 ? '' : 's'} cada uno (${formatPercentEs(topCount, identifiedTotal)} c/u)`
          : `${formatIntEs(topCount)} matrícula${topCount === 1 ? '' : 's'} (${formatPercentEs(topCount, identifiedTotal)} del alcance)`;
      }
      const maxCount = topCount || 1;
      districtRankingList.replaceChildren();
      list.forEach((entry, idx) => {
        const item = document.createElement('div');
        item.className = `district-rank-item${entry.count === topCount ? ' is-top' : ''}`;
        const row = document.createElement('div');
        row.className = 'district-rank-row';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = `${idx + 1}. ${entry.district}`;
        const valSmall = document.createElement('small');
        valSmall.textContent = `${formatIntEs(entry.count)} (${formatPercentEs(entry.count, identifiedTotal)})`;
        row.append(nameSpan, valSmall);

        const track = document.createElement('div');
        track.className = 'district-bar-track';
        const fill = document.createElement('div');
        fill.className = 'district-bar-fill';
        fill.style.width = `${Math.max(4, Math.round((entry.count / maxCount) * 100))}%`;
        track.append(fill);

        item.append(row, track);
        districtRankingList.append(item);
      });
    }

    function sortRowsBySelectedOrder(rows) {
      const mode = sortOrderSelect?.value || 'desc';
      if (mode === 'default') return [...rows];
      const dir = mode === 'asc' ? 1 : -1;
      return [...rows].sort((a, b) => {
        if (a.pct !== b.pct) return (a.pct - b.pct) * dir;
        if (a.enrolled !== b.enrolled) return (a.enrolled - b.enrolled) * dir;
        return a.course.localeCompare(b.course, 'es', { sensitivity: 'base' });
      });
    }

    function renderSummaryTableRows(rows) {
      tbody.replaceChildren();
      if (!rows.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.className = 'empty-cell';
        td.textContent = 'No hay cursos que coincidan con el filtro seleccionado.';
        tr.append(td);
        tbody.append(tr);
        return;
      }
      for (const row of rows) {
        const tr = document.createElement('tr');
        if (row.enrolled > 0) tr.classList.add('has-enrollments');

        const tdSector = document.createElement('td');
        tdSector.textContent = row.indicador || row.sectorLabel;
        tr.append(tdSector);

        const tdCourse = document.createElement('td');
        tdCourse.textContent = row.course;
        tr.append(tdCourse);

        const tdMeta = document.createElement('td');
        tdMeta.className = 'num-col';
        if (state.canEditMeta) {
          const metaInput = document.createElement('input');
          metaInput.type = 'number';
          metaInput.min = '0';
          metaInput.max = '9999';
          metaInput.className = 'meta-inline-input';
          metaInput.value = String(row.metaBase);
          metaInput.title = row.shiftMetaKey
            ? `Editar meta del turno ${shiftFilter.value} para ${row.course}`
            : 'Editar meta base general del curso';
          metaInput.setAttribute('aria-label', `Meta base para ${row.course}`);
          metaInput.addEventListener('change', () => {
            const val = Math.max(0, Math.round(Number(metaInput.value) || 0));
            if (row.shiftMetaKey && window.CLMAuth?.readShiftMetas && window.CLMAuth?.writeShiftMetas) {
              const sMap = window.CLMAuth.readShiftMetas();
              sMap[row.shiftMetaKey] = val;
              window.CLMAuth.writeShiftMetas(sMap);
            } else {
              const map = readCustomMetas();
              map[row.key] = val;
              writeCustomMetas(map);
            }
            window.CLMAuth?.renderGlobalQuotaAlert({ enrollments: state.enrollments });
            try {
              const ch = new BroadcastChannel('clm2027_live_sync');
              ch.postMessage({ type: 'META_UPDATED', at: Date.now() });
              ch.close();
            } catch {}
            renderReport();
          });
          tdMeta.append(metaInput);
        } else {
          tdMeta.textContent = formatIntEs(row.metaBase);
        }
        tr.append(tdMeta);

        const tdEnrolled = document.createElement('td');
        tdEnrolled.className = 'num-col';
        tdEnrolled.textContent = formatIntEs(row.enrolled);
        tr.append(tdEnrolled);

        const tdAvail = document.createElement('td');
        tdAvail.className = 'num-col';
        tdAvail.textContent = formatIntEs(row.available);
        tr.append(tdAvail);

        const tdPct = document.createElement('td');
        tdPct.className = 'num-col';
        const pctSpan = document.createElement('span');
        const isMetaFull = row.metaBase > 0 && row.enrolled >= row.metaBase;
        pctSpan.className = `progress-pill${isMetaFull ? ' is-full' : (row.pct >= 80 ? ' is-high' : '')}`;
        pctSpan.textContent = isMetaFull
          ? `META CUMPLIDA (${formatPercentEs(row.enrolled, row.metaBase)})`
          : formatPercentEs(row.enrolled, row.metaBase);
        tdPct.append(pctSpan);
        tr.append(tdPct);

        tbody.append(tr);
      }
    }

    function renderReport() {
      const { rows, totals, activeEnrollments } = buildSummaryData();
      state.lastRenderedRows = rows;
      state.lastFilteredEnrollments = activeEnrollments;
      state.lastTotals = totals;

      const filterText = getFilterDescriptor();
      activeFilterSummary.textContent = `Mostrando: ${filterText} (${rows.length} cursos)`;

      if (sectorFilter.value) {
        bannerTitle.textContent = `RESUMEN CLM ${window.CLMYear?.academicYear() || 2027} — DIRECCIÓN · ${sectorFilter.value}`;
        totalsLabel.textContent = `TOTAL ${sectorFilter.value}`;
      } else {
        bannerTitle.textContent = `RESUMEN CLM ${window.CLMYear?.academicYear() || 2027} — DIRECCIÓN`;
        totalsLabel.textContent = 'TOTAL GENERAL';
      }

      const hasExtraFilter = Boolean(
        shiftFilter.value || courseSearch.value.trim() || occupancyFilter.value !== 'all' || dateFromInput.value || dateToInput.value
      );
      if (hasExtraFilter) {
        subbanner.textContent = filterText;
        subbanner.hidden = false;
      } else {
        subbanner.hidden = true;
      }

      // KPIs superiores
      kpiTotalEnrollments.textContent = formatIntEs(totals.enrolled);
      kpiTotalMetaBase.textContent = formatIntEs(totals.metaBase);
      kpiTotalAvailable.textContent = formatIntEs(totals.available);
      kpiOverallProgress.textContent = formatPercentEs(totals.enrolled, totals.metaBase);
      if (reportProgressAlert) {
        reportProgressAlert.hidden = true;
        reportProgressAlert.textContent = '';
        reportProgressAlert.className = 'report-progress-alert';

        const roleUpper = String(state.profile?.role || '').toUpperCase();
        const isDirectorRole = roleUpper === 'SUPERADMINISTRADOR' || roleUpper === 'ADMINISTRADOR';
        if (isDirectorRole) {
          const pct = totals.metaBase > 0 ? (totals.enrolled / totals.metaBase) * 100 : 0;
          const complete = totals.metaBase > 0 && totals.enrolled >= totals.metaBase;
          const msg = complete
            ? `Meta de matrícula cumplida: ${formatIntEs(totals.enrolled)} de ${formatIntEs(totals.metaBase)} (${formatPercentEs(totals.enrolled, totals.metaBase)}).`
            : totals.enrolled > 0
              ? `Matrícula en proceso: ${formatIntEs(totals.enrolled)} de ${formatIntEs(totals.metaBase)} (${formatPercentEs(totals.enrolled, totals.metaBase)}).`
              : `Sin avances de matrícula: ${formatPercentEs(pct, 100)} registrado.`;
          const level = complete ? 'ok' : totals.enrolled > 0 ? 'warning' : 'info';
          const tag = complete ? '🏆 META CUMPLIDA' : totals.enrolled > 0 ? '📊 AVANCE DE MATRÍCULA' : 'ℹ️ SIN AVANCES';
          const title = complete ? 'Meta de matrícula cumplida' : totals.enrolled > 0 ? 'Matrícula en proceso' : 'Sin avances de matrícula';
          const icon = complete ? '🏆' : totals.enrolled > 0 ? '📊' : 'ℹ️';

          const payloadAlert = {
            id: 'REPORT||PROGRESS',
            tag,
            title,
            message: msg,
            level,
            icon,
            showToast: true,
          };
          const dispatchProgressAlert = () => {
            window.CLMNotif?.setFormAlert?.('reportProgress', {
              id: 'REPORT||PROGRESS',
              tag,
              title,
              message: msg,
              level,
            });
            const progressKey = `${level}||${msg}`;
            if (window.__CLM_LAST_REPORT_PROGRESS_KEY__ !== progressKey) {
              window.__CLM_LAST_REPORT_PROGRESS_KEY__ = progressKey;
              window.CLMNotif?.push?.(payloadAlert);
            }
          };
          if (window.CLMNotif?.push) {
            dispatchProgressAlert();
          } else {
            window.__CLM_PENDING_REPORT_PROGRESS__ = dispatchProgressAlert;
            if (!window.__CLM_REPORT_NOTIF_LISTENER__) {
              window.__CLM_REPORT_NOTIF_LISTENER__ = true;
              window.addEventListener('clm-notif-ready', () => {
                const fn = window.__CLM_PENDING_REPORT_PROGRESS__;
                window.__CLM_PENDING_REPORT_PROGRESS__ = null;
                if (typeof fn === 'function') fn();
              }, { once: true });
            }
          }
        } else {
          window.CLMNotif?.clearFormAlert?.('reportProgress');
        }
      }

      renderDistrictReachPanel(activeEnrollments);

      // Totales en pie de tabla
      footMetaBase.textContent = formatIntEs(totals.metaBase);
      footEnrollments.textContent = formatIntEs(totals.enrolled);
      footAvailable.textContent = formatIntEs(totals.available);
      footProgress.textContent = formatPercentEs(totals.enrolled, totals.metaBase);

      // Cuerpo de tabla 6 columnas
      renderSummaryTableRows(sortRowsBySelectedOrder(rows));

      // Tabla de detalle opcional
      const showDetail = Boolean(toggleDetail.checked);
      detailSection.hidden = !showDetail;
      if (showDetail) {
        detailTableBody.replaceChildren();
        if (!activeEnrollments.length) {
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = 8;
          td.className = 'empty-cell';
          td.textContent = 'No hay matrículas activas registradas bajo este filtro.';
          tr.append(td);
          detailTableBody.append(tr);
        } else {
          const sorted = [...activeEnrollments].sort(
            (a, b) => (Number(a.enrollment_number) || 0) - (Number(b.enrollment_number) || 0)
          );
          for (const item of sorted) {
            const tr = document.createElement('tr');
            const fullName = [item.first_name, item.second_name, item.last_name, item.second_last_name]
              .filter(Boolean).join(' ');
            const cells = [
              formatEnrollmentNumber(item.enrollment_number),
              formatDateEs(item.enrollment_date),
              fullName,
              item.identity_number || '—',
              formatSectorLabel(normalizeOfficialSectorKey(item.sector_name)),
              (item.specialty_course || '—').toUpperCase(),
              getReportShiftLabel(item),
              item.attending_staff_name || item.registered_by_email || '—',
            ];
            for (const text of cells) {
              const td = document.createElement('td');
              td.textContent = text;
              tr.append(td);
            }
            detailTableBody.append(tr);
          }
        }
      }

      // Productividad por colaborador (Hoy vs Acumulado)
      const prodBody = byId('staffProductivityBody');
      if (prodBody) {
        const todayIso = new Date().toISOString().slice(0, 10);
        const allActive = state.enrollments.filter(item => (item.status || 'ACTIVA') === 'ACTIVA');
        const map = new Map();
        for (const item of allActive) {
          const staff = String(item.attending_staff_name || item.registered_by_email || 'Sin asignar').trim();
          const cur = map.get(staff) || { staff, today: 0, total: 0 };
          cur.total += 1;
          const d = String(item.enrollment_date || item.registered_at || '').slice(0, 10);
          if (d === todayIso) cur.today += 1;
          map.set(staff, cur);
        }
        const list = [...map.values()].sort((a, b) => b.total - a.total || b.today - a.today);
        prodBody.replaceChildren();
        if (!list.length) {
          prodBody.innerHTML = '<tr><td colspan="4" class="empty-cell">Sin matrículas activas registradas todavía.</td></tr>';
        } else {
          for (const row of list) {
            const tr = document.createElement('tr');
            const td1 = document.createElement('td'); td1.textContent = row.staff;
            const td2 = document.createElement('td'); td2.className = 'num-col'; td2.textContent = formatIntEs(row.today);
            const td3 = document.createElement('td'); td3.className = 'num-col'; td3.textContent = formatIntEs(row.total);
            const td4 = document.createElement('td'); td4.className = 'num-col'; td4.textContent = formatPercentEs(row.total, allActive.length);
            tr.append(td1, td2, td3, td4);
            prodBody.append(tr);
          }
        }
      }

      updateAuditFooter();
      window.CLMAuth?.renderGlobalQuotaAlert({ enrollments: state.enrollments });
    }

    // ========================================================================
    // EXPORTACIÓN A EXCEL (.XLS OFICIAL CON FORMATO IDÉNTICO A LA PLANTILLA)
    // ========================================================================
    function buildReportSlug() {
      const today = new Date().toISOString().slice(0, 10);
      const sec = sectorFilter.value
        ? normalizeText(sectorFilter.value).replace(/\s+/g, '_')
        : 'GENERAL';
      return `Resumen_CLM_${window.CLMYear?.academicYear() || 2027}_${sec}_${today}`;
    }

    function exportToExcel() {
      renderReport();
      const rows = sortRowsBySelectedOrder(state.lastRenderedRows);
      const totals = state.lastTotals;
      const detail = state.lastFilteredEnrollments;
      const districtData = computeDistrictReach(detail);
      const title = bannerTitle.textContent;
      const filterDesc = getFilterDescriptor();
      const generatedBy = state.profile?.full_name || 'Usuario autorizado';
      const generatedAt = formatDateTimeEs(new Date());

      const districtSummaryHtml = districtData.list.length
        ? `
          <tr><td colspan="6"></td></tr>
          <tr><td colspan="6" style="background:#1b365d;color:#ffffff;font-weight:bold;padding:6px 8px;text-align:center;">ALCANCE POR DISTRITO (MAYOR ALCANCE: ${escapeHtml(districtData.list[0].district)} — ${districtData.list[0].count} matrículas)</td></tr>
          <tr>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">POSICIÓN</th>
            <th colspan="2" style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">DISTRITO</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">MATRÍCULAS</th>
            <th colspan="2" style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">% ALCANCE</th>
          </tr>
          ${districtData.list.map((d, idx) => `
            <tr>
              <td style="border:1px solid #b8c4d4;padding:4px 8px;text-align:center;">${idx + 1}</td>
              <td colspan="2" style="border:1px solid #b8c4d4;padding:4px 8px;text-align:center;font-weight:${idx === 0 ? 'bold' : 'normal'};">${escapeHtml(d.district)}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 8px;text-align:center;">${d.count}</td>
              <td colspan="2" style="border:1px solid #b8c4d4;padding:4px 8px;text-align:center;">${escapeHtml(formatPercentEs(d.count, districtData.identifiedTotal))}</td>
            </tr>
          `).join('')}
        `
        : '';

      const bodyRowsHtml = rows.map(r => `
        <tr>
          <td style="border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">${escapeHtml(r.indicador || r.sectorLabel)}</td>
          <td style="border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">${escapeHtml(r.course)}</td>
          <td style="border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">${r.metaBase}</td>
          <td style="border:1px solid #b8c4d4;padding:5px 8px;text-align:center;font-weight:${r.enrolled > 0 ? 'bold' : 'normal'};">${r.enrolled}</td>
          <td style="border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">${r.available}</td>
          <td style="border:1px solid #b8c4d4;padding:5px 8px;text-align:center;">${escapeHtml(formatPercentEs(r.enrolled, r.metaBase))}</td>
        </tr>
      `).join('');

      let detailHtml = '';
      if (toggleDetail.checked) {
        const detailRows = detail.map(item => {
          const fullName = [item.first_name, item.second_name, item.last_name, item.second_last_name].filter(Boolean).join(' ');
          return `
            <tr>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;mso-number-format:'\\@';">${escapeHtml(formatEnrollmentNumber(item.enrollment_number))}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;">${escapeHtml(formatDateEs(item.enrollment_date))}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;">${escapeHtml(fullName)}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;mso-number-format:'\\@';">${escapeHtml(item.identity_number || '')}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;">${escapeHtml(formatSectorLabel(normalizeOfficialSectorKey(item.sector_name)))}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;">${escapeHtml((item.specialty_course || '').toUpperCase())}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;">${escapeHtml(getReportShiftLabel(item))}</td>
              <td style="border:1px solid #b8c4d4;padding:4px 6px;text-align:center;">${escapeHtml(item.attending_staff_name || item.registered_by_email || '')}</td>
            </tr>
          `;
        }).join('');

        detailHtml = `
          <tr><td colspan="6"></td></tr>
          <tr><td colspan="8" style="background:#223b5e;color:#ffffff;font-weight:bold;padding:6px 8px;text-align:center;">DETALLE DE MATRÍCULAS ACTIVAS</td></tr>
          <tr>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">N.° MATRÍCULA</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">FECHA</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">PROTAGONISTA</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">IDENTIFICACIÓN</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">SECTOR</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">CURSO</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">TURNO</th>
            <th style="background:#eef2f8;border:1px solid #b8c4d4;padding:5px 6px;text-align:center;">MATRICULADOR</th>
          </tr>
          ${detailRows}
        `;
      }

      const workbookHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:x="urn:schemas-microsoft-com:office:excel"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8">
          <!--[if gte mso 9]><xml>
            <x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
              <x:Name>Resumen CLM ${window.CLMYear?.academicYear() || 2027}</x:Name>
              <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
            </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>
          </xml><![endif]-->
        </head>
        <body style="font-family:Arial,sans-serif;font-size:11pt;text-align:center;">
          <table cellspacing="0" cellpadding="0" style="border-collapse:collapse;width:100%;">
            <tr>
              <td colspan="6" style="background:#36537c;color:#ffffff;font-size:15pt;font-weight:bold;text-align:center;padding:10px;">
                ${escapeHtml(title)}
              </td>
            </tr>
            <tr>
              <td colspan="6" style="background:#e9eff7;color:#1e3a5f;font-size:10pt;font-weight:bold;text-align:center;padding:5px;">
                Centro Cultural y Politécnico José Coronel Urtecho ¡No Volverá el Pasado! · ${escapeHtml(filterDesc)}
              </td>
            </tr>
            <tr><td colspan="6"></td></tr>
            <tr>
              <th style="background:#f5f7fb;border:1px solid #b8c4d4;padding:6px;text-align:center;">TOTAL MATRÍCULAS</th>
              <th style="background:#f5f7fb;border:1px solid #b8c4d4;padding:6px;text-align:center;">META BASE</th>
              <th style="background:#f5f7fb;border:1px solid #b8c4d4;padding:6px;text-align:center;">DISPONIBLES</th>
              <th style="background:#f5f7fb;border:1px solid #b8c4d4;padding:6px;text-align:center;">% AVANCE GENERAL</th>
              <td colspan="2"></td>
            </tr>
            <tr>
              <td style="border:1px solid #b8c4d4;padding:8px;text-align:center;font-size:14pt;font-weight:bold;color:#2b4c7e;">${totals.enrolled}</td>
              <td style="border:1px solid #b8c4d4;padding:8px;text-align:center;font-size:14pt;font-weight:bold;color:#2b4c7e;">${totals.metaBase}</td>
              <td style="border:1px solid #b8c4d4;padding:8px;text-align:center;font-size:14pt;font-weight:bold;color:#2b4c7e;">${totals.available}</td>
              <td style="border:1px solid #b8c4d4;padding:8px;text-align:center;font-size:14pt;font-weight:bold;color:#2b4c7e;">${escapeHtml(formatPercentEs(totals.enrolled, totals.metaBase))}</td>
              <td colspan="2"></td>
            </tr>
            <tr><td colspan="6"></td></tr>
            <tr>
              <th style="background:#36537c;color:#ffffff;border:1px solid #2b466b;padding:7px 8px;text-align:center;">INDICADOR</th>
              <th style="background:#36537c;color:#ffffff;border:1px solid #2b466b;padding:7px 8px;text-align:center;">CURSO</th>
              <th style="background:#36537c;color:#ffffff;border:1px solid #2b466b;padding:7px 8px;text-align:center;">META BASE</th>
              <th style="background:#36537c;color:#ffffff;border:1px solid #2b466b;padding:7px 8px;text-align:center;">MATRÍCULAS</th>
              <th style="background:#36537c;color:#ffffff;border:1px solid #2b466b;padding:7px 8px;text-align:center;">DISPONIBLES</th>
              <th style="background:#36537c;color:#ffffff;border:1px solid #2b466b;padding:7px 8px;text-align:center;">% AVANCE</th>
            </tr>
            ${bodyRowsHtml}
            <tr>
              <td colspan="2" style="background:#e9eff7;border:1px solid #9eb1c8;padding:7px 8px;text-align:center;font-weight:bold;">${escapeHtml(totalsLabel.textContent)}</td>
              <td style="background:#e9eff7;border:1px solid #9eb1c8;padding:7px 8px;text-align:center;font-weight:bold;">${totals.metaBase}</td>
              <td style="background:#e9eff7;border:1px solid #9eb1c8;padding:7px 8px;text-align:center;font-weight:bold;">${totals.enrolled}</td>
              <td style="background:#e9eff7;border:1px solid #9eb1c8;padding:7px 8px;text-align:center;font-weight:bold;">${totals.available}</td>
              <td style="background:#e9eff7;border:1px solid #9eb1c8;padding:7px 8px;text-align:center;font-weight:bold;">${escapeHtml(formatPercentEs(totals.enrolled, totals.metaBase))}</td>
            </tr>
            ${districtSummaryHtml}
            ${detailHtml}
            <tr><td colspan="6"></td></tr>
            <tr>
              <td colspan="6" style="font-size:9pt;color:#475569;padding:4px 0;text-align:center;">
                Generado por: ${escapeHtml(generatedBy)} · Fecha y hora: ${escapeHtml(generatedAt)}
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\uFEFF', workbookHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${buildReportSlug()}.xls`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function exportToPdfOrPrint() {
      renderReport();
      renderSummaryTableRows(sortRowsBySelectedOrder(state.lastRenderedRows));
      updateAuditFooter();
      const prevTitle = document.title;
      document.title = buildReportSlug();
      const restoreOrder = () => {
        document.title = prevTitle;
        renderSummaryTableRows(sortRowsBySelectedOrder(state.lastRenderedRows));
      };
      window.addEventListener('afterprint', restoreOrder, { once: true });
      window.print();
      setTimeout(restoreOrder, 600);
    }

    // ========================================================================
    // CARGA DE DATOS (SUPABASE O ALMACENAMIENTO LOCAL)
    // ========================================================================
    function readCatalogCoursesFromShared() {
      if (!window.CLMCatalog?.readCatalog) return SEED_COURSES;
      const list = window.CLMCatalog.readCatalog().filter(i => i.active !== false);
      if (!list.length) return SEED_COURSES;
      const selectedShift = shiftFilter?.value || '';
      const grouped = new Map();
      for (const item of list) {
        const courseName = String(item.curso || '').trim().toUpperCase();
        if (!courseName) continue;
        const sectorKey = window.CLMCatalog.resolveOfficialSector(item.indicador, item.sector);
        const key = `${sectorKey}||${normalizeText(courseName)}`;
        const becas = selectedShift
          ? window.CLMCatalog.getShiftMetaForItem(item, selectedShift)
          : (Number(item.becas) >= 0 ? Number(item.becas) : DEFAULT_META_BASE);
        if (!grouped.has(key)) {
          grouped.set(key, { sector: sectorKey, indicador: item.indicador || '', course: courseName, meta_base: becas });
        } else {
          grouped.get(key).meta_base += becas;
        }
      }
      return [...grouped.values()];
    }

    async function loadData() {
      if (state.mode !== 'supabase' || !state.supabase) {
        state.catalogCourses = readCatalogCoursesFromShared();
        state.enrollments = readLocalEnrollments();
        statusBadge.textContent = navigator.onLine
          ? 'Datos locales (Matrículas)'
          : 'Sin internet · datos locales';
        renderReport();
        return;
      }

      if (!statusBadge.textContent.includes('En tiempo real')) statusBadge.textContent = 'Sincronizando matrículas…';

      const buildEnrQuery = () =>
        state.supabase
          .from('enrollment_sheets_view')
          .select('*')
          .order('enrollment_number', { ascending: false });
      const [offeringsRes, enrollmentsRes, clmOfferingsRes] = await Promise.all([
        state.supabase
          .from('academic_offerings')
          .select('capacity, courses(name, areas(sectors(name)))')
          .eq('active', true),
        window.CLMAuth?.fetchAllRows ? window.CLMAuth.fetchAllRows(buildEnrQuery) : buildEnrQuery(),
        state.supabase.from('clm_catalog_offerings').select('*').eq('active', true),
      ]);

      if (!clmOfferingsRes.error && Array.isArray(clmOfferingsRes.data) && clmOfferingsRes.data.length && window.CLMCatalog?.sanitizeItem) {
        const catalog = clmOfferingsRes.data.map((row, index) => window.CLMCatalog.sanitizeItem({
          id: row.external_id || row.id, indicador: row.indicador, sector: row.sector, curso: row.curso,
          meta_matutino: row.meta_matutino, meta_vespertino: row.meta_vespertino,
          meta_sabatino: row.meta_sabatino, meta_dominical: row.meta_dominical,
          meta_sab_matutino: row.meta_sab_matutino, meta_sab_vespertino: row.meta_sab_vespertino, meta_sab_todo: row.meta_sab_todo,
          meta_dom_matutino: row.meta_dom_matutino, meta_dom_vespertino: row.meta_dom_vespertino, meta_dom_todo: row.meta_dom_todo,
          turno: row.turno, dias: row.dias, fecha_inicio: row.fecha_inicio, horario: row.horario, active: row.active,
        }, index));
        state.rawCatalog = catalog;
        window.CLMCatalog.writeCatalog(catalog, false);
        const selectedShift = shiftFilter?.value || '';
        const grouped = new Map();
        for (const item of catalog) {
          const sector = window.CLMCatalog.resolveOfficialSector(item.indicador, item.sector);
          const key = `${sector}||${normalizeText(item.curso)}`;
          const meta = selectedShift ? window.CLMCatalog.getShiftMetaForItem(item, selectedShift) : item.becas;
          const existing = grouped.get(key);
          if (existing) existing.meta_base += meta;
          else grouped.set(key, { sector, indicador: item.indicador || '', course: item.curso, meta_base: meta });
        }
        state.catalogCourses = [...grouped.values()];
      } else if (!offeringsRes.error && Array.isArray(offeringsRes.data) && offeringsRes.data.length) {
        const grouped = new Map();
        for (const off of offeringsRes.data) {
          const courseName = (off.courses?.name || '').trim().toUpperCase();
          if (!courseName) continue;
          const sectorKey = normalizeOfficialSectorKey(off.courses?.areas?.sectors?.name);
          const mapKey = `${sectorKey}||${normalizeText(courseName)}`;
          const cap = Number(off.capacity) > 0 ? Number(off.capacity) : DEFAULT_META_BASE;
          if (!grouped.has(mapKey)) {
            grouped.set(mapKey, { sector: sectorKey, course: courseName, meta_base: cap });
          } else {
            grouped.get(mapKey).meta_base += cap;
          }
        }
        state.catalogCourses = [...grouped.values()];
      } else {
        state.catalogCourses = readCatalogCoursesFromShared();
      }

      if (!enrollmentsRes.error && Array.isArray(enrollmentsRes.data)) {
        state.enrollments = enrollmentsRes.data;
        statusBadge.textContent = 'En tiempo real';
      } else {
        state.enrollments = [];
        statusBadge.textContent = 'Sin datos de matrícula';
      }

      renderReport();
    }

    let realtimeChannel = null;
    let realtimeDebounce = null;
    function scheduleLiveReload() {
      clearTimeout(realtimeDebounce);
      realtimeDebounce = setTimeout(() => { loadData(); }, 180);
    }

    function attachSupabaseRealtime() {
      if (!state.supabase || realtimeChannel) return;
      try {
        realtimeChannel = state.supabase
          .channel('clm2027-reports-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, scheduleLiveReload)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'clm_catalog_offerings' }, scheduleLiveReload)
          .subscribe();
      } catch {
        // Realtime opcional si aún no está habilitado en la publicación
      }
    }

    // Eventos de filtros y exportación
    [sectorFilter, occupancyFilter, sortOrderSelect, dateFromInput, dateToInput, toggleDetail].forEach(el => {
      el?.addEventListener('change', renderReport);
    });
    shiftFilter?.addEventListener('change', () => {
      if (state.rawCatalog.length && window.CLMCatalog?.resolveOfficialSector) {
        const selectedShift = shiftFilter?.value || '';
        const grouped = new Map();
        for (const item of state.rawCatalog) {
          const sector = window.CLMCatalog.resolveOfficialSector(item.indicador, item.sector);
          const key = `${sector}||${normalizeText(item.curso)}`;
          const meta = selectedShift ? window.CLMCatalog.getShiftMetaForItem(item, selectedShift) : item.becas;
          const existing = grouped.get(key);
          if (existing) existing.meta_base += meta;
          else grouped.set(key, { sector, indicador: item.indicador || '', course: item.curso, meta_base: meta });
        }
        state.catalogCourses = [...grouped.values()];
      } else {
        state.catalogCourses = readCatalogCoursesFromShared();
      }
      renderReport();
    });
    courseSearch?.addEventListener('input', renderReport);
    btnRefresh?.addEventListener('click', loadData);
    btnExportExcel?.addEventListener('click', exportToExcel);
    btnExportPdf?.addEventListener('click', exportToPdfOrPrint);

    // Sincronización en tiempo real entre pestañas y al volver al foco
    if (typeof BroadcastChannel !== 'undefined') {
      const liveChannel = new BroadcastChannel('clm2027_live_sync');
      liveChannel.addEventListener('message', scheduleLiveReload);
    }

    window.addEventListener('storage', e => {
      if (state.mode === 'local' && (!e.key || [LOCAL_ENROLLMENTS_KEY, LOCAL_METAS_KEY, 'clm2027_offerings_catalog_v1'].includes(e.key))) {
        scheduleLiveReload();
      }
    });

    window.addEventListener('focus', scheduleLiveReload);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleLiveReload();
    });

    logoutBtn?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('index.html');
    });

    function applyUserPermissions(profile) {
      state.profile = profile;
      const perms = window.CLMAuth.getPermissions(profile);
      state.canEditMeta = false;

      userNameEl.textContent = profile.full_name;
      userRoleEl.textContent = profile.role;
      userAvatar.textContent = window.CLMAuth.getInitials(profile.full_name);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });
      const adminTitle = byId('adminNavTitle');
      if (adminTitle) adminTitle.hidden = !perms.manageUsers;
    }

    // ========================================================================
    // INICIALIZACIÓN DE SESIÓN (DESDE LOGIN.HTML)
    // ========================================================================
    bootFn = async function bootReports() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;

      if (navigator.onLine && bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (bootedMode === 'supabase') return;
        bootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;

        const session = await bridge.requireSession();
        if (!session) return;

        const { data: profile, error: profileError } = await state.supabase
          .from('profiles')
          .select('id,email,full_name,role,active')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profile?.active) {
          await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, profile);
        }
        const perms = window.CLMAuth?.getPermissions(profile);
        if (profileError || !profile?.active || !perms?.generateReports || !perms?.nav?.includes('reportes')) {
          window.location.replace('panel.html');
          return;
        }

        applyUserPermissions(profile);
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
      if (!perms.generateReports || !perms.nav?.includes('reportes')) {
        window.location.replace('panel.html');
        return;
      }

      applyUserPermissions(activeLocal);
      await loadData();
    };

    bootFn();
  }

  window.__CLM_BOOT_REPORTS__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initReportsPage, { once: true });
    } else {
      initReportsPage();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitReports = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initReportsPage();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitReports), { once: true });
  } else {
    queueMicrotask(fallbackInitReports);
  }
})();


