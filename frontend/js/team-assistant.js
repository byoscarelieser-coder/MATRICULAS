// ============================================================================
// MATRÍCULA CLM 2027 — ASISTENTE INTELIGENTE + CHAT DE COORDINACIÓN EN VIVO
// Módulo 100% independiente: NO modifica formularios, consecutivos ni lógica
// existente. Solo opera en páginas autenticadas (nunca en login ni portal).
// ============================================================================
(function () {
  if (window.__CLM_TEAM_ASSISTANT__) return;
  window.__CLM_TEAM_ASSISTANT__ = true;

  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const CELEBRATED_KEY = 'clm2027_ai_mission_celebrated_v1';
  const LOCAL_CHAT_KEY = 'clm2027_local_team_messages_v1';
  const getChatReadKey = (uid) => `clm2027_chat_last_read_v2_${String(uid || '').trim().toLowerCase()}`;
  const getChatClearedKey = (uid) => `clm2027_chat_cleared_v1_${String(uid || '').trim().toLowerCase()}`;
  const getUserBellKey = (uid) => `clm2027_bell_alerts_history_v2_${String(uid || '').trim().toLowerCase()}`;

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function fmtTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Ahora';
    return d.toLocaleTimeString('es-NI', { hour: '2-digit', minute: '2-digit' });
  }

  function normalizeShiftBucket(shiftName) {
    const u = String(shiftName || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .trim();
    if (!u) return '';
    if (u.includes('SAB')) return 'SABATINO';
    if (u.includes('DOM')) return 'DOMINICAL';
    if (u.includes('VESP')) return 'VESPERTINO';
    if (u.includes('MAT')) return 'MATUTINO';
    return u;
  }

  function showMissionToast(title, body, icon = '🏆') {
    let stack = document.getElementById('clmPhoneToastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'clmPhoneToastStack';
      stack.className = 'clm-phone-toast-stack no-print';
      document.body.append(stack);
    }
    const toast = document.createElement('article');
    toast.className = 'clm-phone-toast is-mission';
    toast.setAttribute('role', 'status');
    toast.innerHTML =
      `<div class="clm-pt-icon" aria-hidden="true">${icon}</div>` +
      '<div class="clm-pt-content">' +
        '<div class="clm-pt-top"><span class="clm-pt-app">ASISTENTE CLM 2027</span><span class="clm-pt-time">Ahora</span></div>' +
        '<strong class="clm-pt-title"></strong>' +
        '<p class="clm-pt-body"></p>' +
      '</div>' +
      '<button type="button" class="clm-pt-close" aria-label="Cerrar">×</button>';
    toast.querySelector('.clm-pt-title').textContent = title;
    toast.querySelector('.clm-pt-body').textContent = body;
    toast.querySelector('.clm-pt-close')?.addEventListener('click', () => toast.remove());
    stack.prepend(toast);
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 350);
    }, 10000);
  }

  async function resolveCurrentUser() {
    const sb = window.__CLM_SUPABASE_CLIENT__ || window.__CLM_SUPABASE_BRIDGE__?.supabase || null;
    if (sb) {
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (session?.user) {
          const { data: prof } = await sb
            .from('profiles')
            .select('id,email,full_name,role,active')
            .eq('id', session.user.id)
            .maybeSingle();
          if (prof?.active) {
            return { mode: 'supabase', sb, user: prof };
          }
        }
      } catch {}
    }
    const local = window.CLMAuth?.readLocalSession?.();
    if (local?.email) {
      return {
        mode: 'local',
        sb: null,
        user: {
          id: local.id || local.email,
          email: local.email,
          full_name: local.full_name || local.email,
          role: local.role || 'COLABORADOR',
        },
      };
    }
    return null;
  }

  function initDock() {
    // Solo en páginas autenticadas del sistema (tienen topbar/nav interno)
    const hasAppChrome = document.querySelector('header.topbar, nav.app-topbar, aside.sidebar');
    if (!hasAppChrome || document.getElementById('clmSmartDock')) return;

    const dock = document.createElement('div');
    dock.id = 'clmSmartDock';
    dock.className = 'clm-dock no-print';
    dock.innerHTML =
      '<div class="clm-dock-panel" id="clmAiPanel" hidden>' +
        '<div class="clm-dock-head is-ai" id="clmAiHead">' +
          '<div><strong>🤖 Alertas Inteligentes CLM</strong><small>Avisos operativos en tiempo real</small></div>' +
          '<div class="clm-dock-head-actions">' +
            '<button type="button" id="clmAiRefreshBtn" title="Actualizar alertas">↻</button>' +
            '<button type="button" id="clmAiMinBtn" title="Minimizar" aria-label="Minimizar alertas">—</button>' +
            '<button type="button" id="clmAiCloseBtn" aria-label="Cerrar alertas">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="clm-dock-body" id="clmAiBody"><p class="clm-dock-muted">Revisando alertas de cursos en vivo…</p></div>' +
      '</div>' +

      '<div class="clm-dock-panel" id="clmChatPanel" hidden>' +
        '<div class="clm-dock-head is-chat" id="clmChatHead">' +
          '<div><strong id="clmChatTitle">💬 Mensajería del Equipo</strong><small id="clmChatStatus">🔒 Privado · Solo entre ustedes dos</small></div>' +
          '<div class="clm-dock-head-actions">' +
            '<button type="button" id="clmChatClearBtn" title="Vaciar chat" hidden>🧹</button>' +
            '<button type="button" id="clmChatMinBtn" title="Minimizar" aria-label="Minimizar chat">—</button>' +
            '<button type="button" id="clmChatCloseBtn" aria-label="Cerrar chat">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="clm-chat-tabs" role="tablist">' +
          '<button type="button" class="clm-chat-tab is-active" id="clmTabPrivate" role="tab" aria-selected="true">🔒 Privado <span class="clm-tab-dot" id="clmTabPrivateBadge" hidden>0</span></button>' +
          '<button type="button" class="clm-chat-tab" id="clmTabBroadcast" role="tab" aria-selected="false">📢 Comunicados <span class="clm-tab-dot is-gold" id="clmTabBroadcastBadge" hidden>0</span></button>' +
        '</div>' +
        '<div class="clm-chat-peerbar" id="clmChatPeerBar">' +
          '<button type="button" class="clm-chat-back-btn" id="clmChatBackBtn" title="Volver a conversaciones" hidden>←</button>' +
          '<select id="clmChatPeerSelect" aria-label="Seleccionar compañero para chat privado">' +
            '<option value="">Seleccionar compañero…</option>' +
          '</select>' +
        '</div>' +
        '<div class="clm-chat-broadcast-note" id="clmChatBroadcastNote" hidden>📢 Aviso importante visible para todo el equipo. Para saludos o charlas personales usa <strong>🔒 Privado</strong>.</div>' +
        '<div class="clm-chat-messages" id="clmChatMessages"><p class="clm-dock-muted">Cargando mensajes…</p></div>' +
        '<form class="clm-chat-form" id="clmChatForm">' +
          '<input type="text" id="clmChatInput" maxlength="500" autocomplete="off" placeholder="Selecciona un compañero para chatear…" />' +
          '<button type="submit" id="clmChatSendBtn" aria-label="Enviar">➤</button>' +
        '</form>' +
        '<div class="clm-chat-readonly" id="clmChatReadOnly" hidden>Solo Administradores pueden publicar comunicados oficiales.</div>' +
      '</div>' +

      '<div class="clm-dock-fabs">' +
        '<button type="button" class="clm-fab is-ai" id="clmAiFab" title="Asistente Inteligente CLM 2027" aria-label="Abrir Asistente Inteligente">' +
          '<span aria-hidden="true">🤖</span>' +
          '<span class="clm-fab-badge is-gold" id="clmAiBadge" hidden>0</span>' +
        '</button>' +
        '<button type="button" class="clm-fab is-chat" id="clmChatFab" title="Chat de Coordinación del Equipo" aria-label="Abrir Chat del Equipo">' +
          '<span aria-hidden="true">💬</span>' +
          '<span class="clm-fab-badge" id="clmChatBadge" hidden>0</span>' +
        '</button>' +
      '</div>';

    document.body.append(dock);

    const aiPanel = document.getElementById('clmAiPanel');
    const chatPanel = document.getElementById('clmChatPanel');
    const aiBody = document.getElementById('clmAiBody');
    const aiBadge = document.getElementById('clmAiBadge');
    const chatMessagesEl = document.getElementById('clmChatMessages');
    const chatBadge = document.getElementById('clmChatBadge');
    const chatTitle = document.getElementById('clmChatTitle');
    const chatStatus = document.getElementById('clmChatStatus');
    const chatInput = document.getElementById('clmChatInput');
    const chatSendBtn = document.getElementById('clmChatSendBtn');
    const chatForm = document.getElementById('clmChatForm');
    const chatReadOnly = document.getElementById('clmChatReadOnly');
    const chatClearBtn = document.getElementById('clmChatClearBtn');
    const chatMinBtn = document.getElementById('clmChatMinBtn');
    const aiMinBtn = document.getElementById('clmAiMinBtn');
    const chatBackBtn = document.getElementById('clmChatBackBtn');
    const tabPrivateBtn = document.getElementById('clmTabPrivate');
    const tabBroadcastBtn = document.getElementById('clmTabBroadcast');
    const tabPrivateBadge = document.getElementById('clmTabPrivateBadge');
    const tabBroadcastBadge = document.getElementById('clmTabBroadcastBadge');
    const chatPeerBar = document.getElementById('clmChatPeerBar');
    const chatPeerSelect = document.getElementById('clmChatPeerSelect');
    const chatBroadcastNote = document.getElementById('clmChatBroadcastNote');

    let ctx = null;
    let contacts = [];
    let allMessages = [];
    let activeTab = 'private'; // 'private' | 'broadcast'
    let selectedPeerId = '';
    let unreadPrivate = 0;
    let unreadBroadcast = 0;
    let realtimeBound = false;

    const isAdminRole = () => {
      const r = String(ctx?.user?.role || '').toUpperCase();
      return r === 'SUPERADMINISTRADOR' || r === 'ADMINISTRADOR';
    };

    const isPeerOnline = (peerId) => {
      const list = Array.isArray(window.__CLM_ONLINE_USERS__) ? window.__CLM_ONLINE_USERS__ : [];
      return list.some(u => u.user_id === peerId);
    };

    const setPanelMinimized = (panel, minBtn, minimized) => {
      panel?.classList.toggle('is-minimized', minimized);
      if (minBtn) {
        minBtn.textContent = minimized ? '▢' : '—';
        minBtn.title = minimized ? 'Restaurar' : 'Minimizar';
      }
    };

    chatMinBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !chatPanel.classList.contains('is-minimized');
      setPanelMinimized(chatPanel, chatMinBtn, next);
      if (!next) {
        markActiveTabRead();
        scrollChatBottom();
      }
    });
    aiMinBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !aiPanel.classList.contains('is-minimized');
      setPanelMinimized(aiPanel, aiMinBtn, next);
    });
    document.getElementById('clmChatHead')?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (chatPanel.classList.contains('is-minimized')) {
        setPanelMinimized(chatPanel, chatMinBtn, false);
        markActiveTabRead();
        scrollChatBottom();
      }
    });
    document.getElementById('clmAiHead')?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (aiPanel.classList.contains('is-minimized')) {
        setPanelMinimized(aiPanel, aiMinBtn, false);
      }
    });
    chatBackBtn?.addEventListener('click', () => {
      selectedPeerId = '';
      if (chatPeerSelect) chatPeerSelect.value = '';
      switchChatTab('private');
    });

    function markActiveTabRead() {
      const rKey = getChatReadKey(ctx?.user?.id);
      const lastRead = readJson(rKey, { private: '', broadcast: '' });
      const nowIso = new Date().toISOString();
      if (activeTab === 'private') {
        unreadPrivate = 0;
        lastRead.private = nowIso;
      } else {
        unreadBroadcast = 0;
        lastRead.broadcast = nowIso;
      }
      writeJson(rKey, lastRead);
      updateChatBadges();
    }

    function togglePanel(which) {
      if (which === 'ai') {
        const wasHidden = aiPanel.hidden;
        const wasMin = aiPanel.classList.contains('is-minimized');
        chatPanel.hidden = true;
        if (wasHidden || wasMin) {
          aiPanel.hidden = false;
          setPanelMinimized(aiPanel, aiMinBtn, false);
          runAiAnalysis(false);
        } else {
          aiPanel.hidden = true;
        }
      } else {
        const wasHidden = chatPanel.hidden;
        const wasMin = chatPanel.classList.contains('is-minimized');
        aiPanel.hidden = true;
        if (wasHidden || wasMin) {
          chatPanel.hidden = false;
          setPanelMinimized(chatPanel, chatMinBtn, false);
          markActiveTabRead();
          renderChat();
          scrollChatBottom();
          if (!chatForm.hidden && !chatInput.disabled) chatInput.focus();
        } else {
          chatPanel.hidden = true;
        }
      }
    }

    function switchChatTab(tab) {
      activeTab = tab;
      tabPrivateBtn?.classList.toggle('is-active', tab === 'private');
      tabBroadcastBtn?.classList.toggle('is-active', tab === 'broadcast');
      tabPrivateBtn?.setAttribute('aria-selected', String(tab === 'private'));
      tabBroadcastBtn?.setAttribute('aria-selected', String(tab === 'broadcast'));
      if (chatPeerBar) chatPeerBar.hidden = tab !== 'private';
      if (chatBackBtn) chatBackBtn.hidden = !(tab === 'private' && selectedPeerId);
      if (chatBroadcastNote) chatBroadcastNote.hidden = !(tab === 'broadcast' && isAdminRole());

      const isSuperAdmin = String(ctx?.user?.role || '').toUpperCase() === 'SUPERADMINISTRADOR';
      if (chatClearBtn) {
        if (tab === 'private' && selectedPeerId) {
          chatClearBtn.hidden = false;
          chatClearBtn.title = 'Vaciar este chat para mí (como WhatsApp)';
        } else if (tab === 'broadcast' && isSuperAdmin) {
          chatClearBtn.hidden = false;
          chatClearBtn.title = 'Limpiar comunicados oficiales (Superadministrador)';
        } else {
          chatClearBtn.hidden = true;
        }
      }

      const peer = tab === 'private' ? contacts.find(c => c.id === selectedPeerId) : null;
      if (chatTitle) {
        chatTitle.textContent = peer ? `💬 ${peer.full_name}` : '💬 Mensajería del Equipo';
      }
      if (chatStatus) {
        if (tab === 'broadcast') {
          chatStatus.textContent = '📢 Comunicados Oficiales · Todo el equipo';
        } else if (peer) {
          chatStatus.textContent = isPeerOnline(peer.id)
            ? '🟢 En línea · 🔒 Privado'
            : `🔒 Privado · ${peer.role || 'Solo entre ustedes dos'}`;
        } else {
          chatStatus.textContent = '🔒 Privado · Solo entre ustedes dos';
        }
      }

      const canWrite = tab === 'private' ? Boolean(selectedPeerId) : isAdminRole();
      if (chatForm) chatForm.hidden = (tab === 'broadcast' && !isAdminRole());
      if (chatReadOnly) chatReadOnly.hidden = !(tab === 'broadcast' && !isAdminRole());
      if (chatInput) {
        chatInput.disabled = !canWrite;
        if (tab === 'broadcast') {
          chatInput.placeholder = 'Escribir comunicado importante para todo el equipo…';
        } else {
          const peer = contacts.find(c => c.id === selectedPeerId);
          chatInput.placeholder = peer ? `Mensaje privado para ${peer.full_name}…` : 'Selecciona un compañero arriba…';
        }
      }
      if (chatSendBtn) chatSendBtn.disabled = !canWrite;

      if (!chatPanel.hidden) markActiveTabRead();
      renderChat();
      scrollChatBottom();
    }

    tabPrivateBtn?.addEventListener('click', () => switchChatTab('private'));
    tabBroadcastBtn?.addEventListener('click', () => switchChatTab('broadcast'));
    chatPeerSelect?.addEventListener('change', () => {
      selectedPeerId = chatPeerSelect.value || '';
      switchChatTab('private');
      if (selectedPeerId) chatInput?.focus();
    });

    document.getElementById('clmAiFab')?.addEventListener('click', () => togglePanel('ai'));
    document.getElementById('clmChatFab')?.addEventListener('click', () => togglePanel('chat'));
    document.getElementById('clmAiCloseBtn')?.addEventListener('click', () => { aiPanel.hidden = true; });
    document.getElementById('clmChatCloseBtn')?.addEventListener('click', () => { chatPanel.hidden = true; });
    document.getElementById('clmAiRefreshBtn')?.addEventListener('click', () => runAiAnalysis(false));

    // ======================================================================
    // 1. ASISTENTE INTELIGENTE (0 MATRÍCULAS · ÚLTIMOS CUPOS · MISIÓN CUMPLIDA)
    // ======================================================================
    async function runAiAnalysis(celebrateNew = true) {
      try {
        let catalog = [];
        let enrollments = [];

        if (ctx?.mode === 'supabase' && ctx.sb) {
          const [catRes, enrRes] = await Promise.all([
            ctx.sb.from('clm_catalog_offerings').select('curso,sector,indicador,becas,meta_matutino,meta_vespertino,meta_sabatino,meta_dominical,active').eq('active', true),
            ctx.sb.from('enrollment_sheets_view').select('specialty_course,shift_name,status,is_extra_quota').eq('status', 'ACTIVA'),
          ]);
          catalog = catRes.data || [];
          enrollments = enrRes.data || [];
        } else {
          catalog = window.CLMCatalog?.readCatalog?.() || [];
          enrollments = readJson('clm2027_local_enrollments_v1', []).filter(e => String(e.status || 'ACTIVA').toUpperCase() === 'ACTIVA');
        }

        // Conteo por curso + turno
        const countByCourseShift = new Map();
        const countByCourse = new Map();
        for (const e of enrollments) {
          if (e.is_extra_quota) continue;
          const c = String(e.specialty_course || '').trim().toUpperCase();
          const s = normalizeShiftBucket(e.shift_name);
          if (!c) continue;
          countByCourse.set(c, (countByCourse.get(c) || 0) + 1);
          if (s) countByCourseShift.set(`${c}||${s}`, (countByCourseShift.get(`${c}||${s}`) || 0) + 1);
        }

        const completedList = [];
        const almostFullList = [];
        const zeroCourses = [];
        let totalBecas = 0;
        let totalEnrolled = 0;

        for (const item of catalog) {
          const courseName = String(item.curso || '').trim();
          const cKey = courseName.toUpperCase();
          const becas = Number(item.becas || 0);
          totalBecas += becas;
          const courseEnrolled = countByCourse.get(cKey) || 0;
          totalEnrolled += courseEnrolled;

          if (becas > 0 && courseEnrolled === 0) {
            zeroCourses.push({ course: courseName, sector: item.sector || item.indicador || '', becas });
          }

          const shifts = [
            { label: 'MATUTINO', meta: Number(item.meta_matutino || 0) },
            { label: 'VESPERTINO', meta: Number(item.meta_vespertino || 0) },
            { label: 'SABATINO', meta: Number(item.meta_sabatino || 0) },
            { label: 'DOMINICAL', meta: Number(item.meta_dominical || 0) },
          ];
          for (const sh of shifts) {
            if (sh.meta <= 0) continue;
            const enr = countByCourseShift.get(`${cKey}||${sh.label}`) || 0;
            const rem = sh.meta - enr;
            if (enr >= sh.meta) {
              completedList.push({ id: `${cKey}||${sh.label}||${sh.meta}`, course: courseName, shift: sh.label, enr, meta: sh.meta });
            } else if (rem > 0 && rem <= 3 && enr > 0) {
              almostFullList.push({ course: courseName, shift: sh.label, enr, meta: sh.meta, rem });
            }
          }
        }

        // Celebrar "¡Misión cumplida!" solo la primera vez que cada curso+turno llega al 100%
        const canSeeGlobal = isAdminRole();
        const celebrated = readJson(CELEBRATED_KEY, {});
        let celChanged = false;
        for (const done of completedList) {
          if (!celebrated[done.id]) {
            celebrated[done.id] = new Date().toISOString();
            celChanged = true;
            if (celebrateNew) {
              const detailText = canSeeGlobal ? ` (${done.enr}/${done.meta})` : '';
              showMissionToast(
                '🏆 ¡Misión cumplida!',
                `${done.course} (${done.shift}) completó su meta${detailText}. ¡Excelente trabajo equipo!`
              );
              const bKey = getUserBellKey(ctx?.user?.id);
              const hist = readJson(bKey, []);
              const bellId = `MISSION||${done.id}`;
              if (!hist.some(h => h.id === bellId)) {
                hist.unshift({
                  id: bellId,
                  kind: 'welcome',
                  title: `🏆 ¡Misión cumplida! · ${done.course}`,
                  message: `Turno ${done.shift} completó su meta${detailText}.`,
                  at: new Date().toISOString(),
                });
                writeJson(bKey, hist.slice(0, 30));
              }
            }
          }
        }
        if (celChanged) writeJson(CELEBRATED_KEY, celebrated);

        // Alerta flotante periódica (1 vez cada 20 min) recordando un curso sin matrículas
        if (zeroCourses.length) {
          try {
            const lastZeroAlert = Number(sessionStorage.getItem('clm2027_last_zero_alert_ts') || '0');
            if (Date.now() - lastZeroAlert > 20 * 60 * 1000) {
              sessionStorage.setItem('clm2027_last_zero_alert_ts', String(Date.now()));
              const pick = zeroCourses[Math.floor(Math.random() * zeroCourses.length)];
              showMissionToast(
                '📢 Alerta: Curso sin matrículas',
                `«${pick.course}» aún no registra matrículas. ¡Prioriza ofrecerlo a los próximos aspirantes!`,
                '📢'
              );
            }
          } catch {}
        }

        const globalPct = totalBecas > 0 ? Math.min(100, (totalEnrolled / totalBecas) * 100) : 0;
        const badgeNum = completedList.length + almostFullList.length + (zeroCourses.length ? 1 : 0);
        if (aiBadge) {
          aiBadge.textContent = String(badgeNum);
          aiBadge.hidden = badgeNum === 0;
        }

        if (aiBody) {
          // Resumen global EXCLUSIVO para Dirección (SUPERADMINISTRADOR / ADMINISTRADOR)
          const adminSummaryHtml = canSeeGlobal
            ? `<div class="clm-ai-dir-tag">📊 Resumen exclusivo de Dirección</div>` +
              `<div class="clm-ai-summary">` +
                `<div><span>Avance general</span><strong>${globalPct.toFixed(1).replace('.', ',')}%</strong></div>` +
                `<div><span>Metas cumplidas</span><strong>${completedList.length}</strong></div>` +
                `<div><span>En 0 matrículas</span><strong>${zeroCourses.length}</strong></div>` +
              `</div>`
            : '';

          const alerts = [];

          for (const d of completedList.slice(0, 5)) {
            const detail = canSeeGlobal ? ` (${d.enr}/${d.meta})` : '';
            alerts.push(
              `<div class="clm-ai-alert is-win">` +
                `<div class="clm-ai-alert-tag">🏆 MISIÓN CUMPLIDA</div>` +
                `<strong>${esc(d.course)}</strong>` +
                `<p>Turno ${esc(d.shift)} completó su meta${detail}. ¡Excelente trabajo equipo!</p>` +
              `</div>`
            );
          }

          for (const a of almostFullList.slice(0, 5)) {
            const detail = canSeeGlobal ? ` (${a.enr}/${a.meta})` : '';
            alerts.push(
              `<div class="clm-ai-alert is-hot">` +
                `<div class="clm-ai-alert-tag">🔥 ÚLTIMOS CUPOS</div>` +
                `<strong>${esc(a.course)}</strong>` +
                `<p>Turno ${esc(a.shift)} · Faltan solo ${a.rem} cupo(s)${detail}.</p>` +
              `</div>`
            );
          }

          for (const z of zeroCourses.slice(0, 8)) {
            alerts.push(
              `<div class="clm-ai-alert is-zero">` +
                `<div class="clm-ai-alert-tag">📢 ALERTA · SIN MATRÍCULAS</div>` +
                `<strong>${esc(z.course)}</strong>` +
                `<p>Este curso aún no tiene matrículas registradas. ¡Prioriza ofrecerlo!</p>` +
              `</div>`
            );
          }

          const alertsHtml = alerts.length
            ? `<div class="clm-ai-alerts-feed">${alerts.join('')}</div>`
            : '<p class="clm-dock-muted">✅ Sin alertas pendientes. ¡Todos los cursos están activos y avanzando!</p>';

          aiBody.innerHTML = adminSummaryHtml + alertsHtml;
        }
      } catch {}
    }

    // ======================================================================
    // 2. MENSAJERÍA PRIVADA 1-A-1 + COMUNICADOS OFICIALES (SUPABASE REALTIME)
    // ======================================================================
    function updateChatBadges() {
      const total = unreadPrivate + unreadBroadcast;
      if (chatBadge) {
        chatBadge.textContent = String(total);
        chatBadge.hidden = total <= 0;
      }
      if (tabPrivateBadge) {
        tabPrivateBadge.textContent = String(unreadPrivate);
        tabPrivateBadge.hidden = unreadPrivate <= 0;
      }
      if (tabBroadcastBadge) {
        tabBroadcastBadge.textContent = String(unreadBroadcast);
        tabBroadcastBadge.hidden = unreadBroadcast <= 0;
      }
    }

    function scrollChatBottom() {
      if (chatMessagesEl) chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    }

    function renderPeerOptions() {
      if (!chatPeerSelect) return;
      const myId = ctx?.user?.id || '';
      const lastRead = readJson(getChatReadKey(myId), { private: '', broadcast: '' });
      const prevVal = selectedPeerId;
      chatPeerSelect.innerHTML = '<option value="">Seleccionar compañero para chat privado…</option>' +
        contacts.map(c => {
          const unreadFromPeer = allMessages.filter(
            m => !m.is_broadcast && m.sender_id === c.id && m.recipient_id === myId && (!lastRead.private || m.created_at > lastRead.private)
          ).length;
          const suffix = unreadFromPeer > 0 ? ` (${unreadFromPeer} nuevo)` : '';
          return `<option value="${esc(c.id)}">${esc(c.full_name)} · ${esc(c.role)}${suffix}</option>`;
        }).join('');
      if (prevVal && contacts.some(c => c.id === prevVal)) {
        chatPeerSelect.value = prevVal;
      }
    }

    function renderChat() {
      if (!chatMessagesEl) return;
      const myId = ctx?.user?.id || '';

      if (activeTab === 'broadcast') {
        const broadcasts = allMessages.filter(m => m.is_broadcast);
        if (!broadcasts.length) {
          chatMessagesEl.innerHTML = '<p class="clm-dock-muted">No hay comunicados oficiales publicados todavía.</p>';
          return;
        }
        chatMessagesEl.innerHTML = broadcasts.map(m => (
          `<div class="clm-chat-msg is-broadcast">` +
            `<div class="clm-chat-broadcast-tag">📢 COMUNICADO OFICIAL</div>` +
            `<div class="clm-chat-meta"><strong>${esc(m.sender_name)}</strong><span>${esc(m.sender_role)} · ${fmtTime(m.created_at)}</span></div>` +
            `<p>${esc(m.message)}</p>` +
          `</div>`
        )).join('');
        scrollChatBottom();
        return;
      }

      // Pestaña Privado 1-a-1
      const clearedMap = readJson(getChatClearedKey(myId), {});

      if (!selectedPeerId) {
        const recentPeers = [];
        const seen = new Set();
        for (let i = allMessages.length - 1; i >= 0; i--) {
          const m = allMessages[i];
          if (m.is_broadcast) continue;
          const otherId = m.sender_id === myId ? m.recipient_id : m.sender_id;
          if (!otherId || seen.has(otherId)) continue;
          const clearedAt = clearedMap[otherId] || '';
          if (clearedAt && m.created_at <= clearedAt) continue;
          seen.add(otherId);
          const peer = contacts.find(c => c.id === otherId);
          recentPeers.push({
            id: otherId,
            name: peer?.full_name || (m.sender_id === myId ? m.recipient_name : m.sender_name) || 'Compañero',
            online: isPeerOnline(otherId),
            preview: m.message,
            at: m.created_at,
          });
        }
        if (!recentPeers.length) {
          chatMessagesEl.innerHTML = '<p class="clm-dock-muted">🔒 Selecciona un compañero arriba para iniciar una conversación privada (solo visible entre ustedes dos).</p>';
          return;
        }
        chatMessagesEl.innerHTML =
          '<p class="clm-chat-sublabel">Conversaciones privadas recientes:</p>' +
          recentPeers.map(p => (
            `<button type="button" class="clm-chat-recent" data-peer-id="${esc(p.id)}">` +
              `<div><strong>${p.online ? '🟢 ' : ''}${esc(p.name)}</strong><span>${fmtTime(p.at)}</span></div>` +
              `<p>${esc(p.preview)}</p>` +
            `</button>`
          )).join('');
        chatMessagesEl.querySelectorAll('.clm-chat-recent').forEach(btn => {
          btn.addEventListener('click', () => {
            selectedPeerId = btn.dataset.peerId || '';
            if (chatPeerSelect) chatPeerSelect.value = selectedPeerId;
            switchChatTab('private');
            chatInput?.focus();
          });
        });
        return;
      }

      const clearedAt = clearedMap[selectedPeerId] || '';
      const thread = allMessages.filter(
        m => !m.is_broadcast &&
          (!clearedAt || m.created_at > clearedAt) && (
          (m.sender_id === myId && m.recipient_id === selectedPeerId) ||
          (m.sender_id === selectedPeerId && m.recipient_id === myId)
        )
      );
      if (!thread.length) {
        const peer = contacts.find(c => c.id === selectedPeerId);
        chatMessagesEl.innerHTML = `<p class="clm-dock-muted">🔒 Conversación privada con <strong>${esc(peer?.full_name || 'tu compañero')}</strong>. Nadie más puede leer estos mensajes.</p>`;
        return;
      }
      chatMessagesEl.innerHTML = thread.map(m => {
        const mine = m.sender_id === myId;
        return (
          `<div class="clm-chat-msg ${mine ? 'is-mine' : ''}">` +
            `<div class="clm-chat-meta">` +
              `<strong>${mine ? 'Tú' : esc(m.sender_name)}</strong>` +
              `<span class="clm-chat-meta-right">${fmtTime(m.created_at)}${mine ? ' <em class="clm-chat-ticks">✓✓</em>' : ''}` +
                (mine ? ` <button type="button" class="clm-msg-del" data-del-id="${esc(m.id)}" title="Eliminar mensaje">🗑</button>` : '') +
              `</span>` +
            `</div>` +
            `<p>${esc(m.message)}</p>` +
          `</div>`
        );
      }).join('');
      chatMessagesEl.querySelectorAll('.clm-msg-del').forEach(btn => {
        btn.addEventListener('click', async () => {
          const msgId = btn.dataset.delId;
          if (!msgId || !window.confirm('¿Eliminar este mensaje para ambos?')) return;
          if (ctx?.mode === 'supabase' && ctx.sb) {
            await ctx.sb.from('team_messages').delete().eq('id', msgId);
          }
          allMessages = allMessages.filter(x => String(x.id) !== String(msgId));
          if (ctx?.mode !== 'supabase') writeJson(LOCAL_CHAT_KEY, allMessages);
          renderChat();
        });
      });
      scrollChatBottom();
    }

    async function loadContactsAndMessages() {
      if (ctx?.mode === 'supabase' && ctx.sb) {
        const [contactsRes, msgsRes] = await Promise.all([
          ctx.sb.rpc('get_team_chat_contacts'),
          ctx.sb
            .from('team_messages')
            .select('id,sender_id,sender_name,sender_role,recipient_id,recipient_name,is_broadcast,message,created_at')
            .order('created_at', { ascending: false })
            .limit(120),
        ]);
        if (!contactsRes.error && Array.isArray(contactsRes.data)) {
          contacts = contactsRes.data;
        }
        if (!msgsRes.error && Array.isArray(msgsRes.data)) {
          allMessages = msgsRes.data.reverse();
        }
      } else {
        contacts = [];
        allMessages = readJson(LOCAL_CHAT_KEY, []);
      }

      const myId = ctx?.user?.id || '';
      const rKey = getChatReadKey(myId);
      const lastRead = readJson(rKey, { private: '', broadcast: '' });
      if (chatPanel.hidden) {
        unreadPrivate = lastRead.private
          ? allMessages.filter(m => !m.is_broadcast && m.recipient_id === myId && m.created_at > lastRead.private).length
          : 0;
        unreadBroadcast = lastRead.broadcast
          ? allMessages.filter(m => m.is_broadcast && m.sender_id !== myId && m.created_at > lastRead.broadcast).length
          : 0;
        if (!lastRead.private && !lastRead.broadcast) {
          const nowIso = new Date().toISOString();
          writeJson(rKey, { private: nowIso, broadcast: nowIso });
        }
      }
      renderPeerOptions();
      updateChatBadges();
      switchChatTab(activeTab);
    }

    chatForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ctx?.user) return;
      const text = (chatInput?.value || '').trim();
      if (!text) return;

      const isBroadcast = activeTab === 'broadcast';
      if (isBroadcast && !isAdminRole()) return;
      if (!isBroadcast && !selectedPeerId) {
        window.alert('Selecciona primero a un compañero para enviarle un mensaje privado.');
        return;
      }

      const peer = isBroadcast ? null : contacts.find(c => c.id === selectedPeerId);
      chatInput.value = '';

      if (ctx.mode === 'supabase' && ctx.sb) {
        const payload = {
          sender_id: ctx.user.id,
          sender_name: ctx.user.full_name,
          sender_role: ctx.user.role,
          recipient_id: isBroadcast ? null : selectedPeerId,
          recipient_name: isBroadcast ? null : (peer?.full_name || 'Compañero'),
          is_broadcast: isBroadcast,
          message: text,
        };
        const { error } = await ctx.sb.from('team_messages').insert(payload);
        if (error) {
          chatInput.value = text;
          window.alert('No se pudo enviar el mensaje. Verifique su conexión o permisos.');
        }
      } else {
        const msg = {
          id: `loc-${Date.now()}`,
          sender_id: ctx.user.id,
          sender_name: ctx.user.full_name,
          sender_role: ctx.user.role,
          recipient_id: isBroadcast ? null : selectedPeerId,
          recipient_name: isBroadcast ? null : (peer?.full_name || 'Compañero'),
          is_broadcast: isBroadcast,
          message: text,
          created_at: new Date().toISOString(),
        };
        allMessages.push(msg);
        writeJson(LOCAL_CHAT_KEY, allMessages.slice(-120));
        renderChat();
      }
    });

    chatClearBtn?.addEventListener('click', async () => {
      if (activeTab === 'private' && selectedPeerId) {
        const peer = contacts.find(c => c.id === selectedPeerId);
        if (!window.confirm(`¿Vaciar esta conversación privada con ${peer?.full_name || 'este compañero'} en tu pantalla? (Al otro compañero no se le borrará nada.)`)) return;
        const cKey = getChatClearedKey(ctx?.user?.id);
        const map = readJson(cKey, {});
        map[selectedPeerId] = new Date().toISOString();
        writeJson(cKey, map);
        renderChat();
        return;
      }

      if (String(ctx?.user?.role || '').toUpperCase() !== 'SUPERADMINISTRADOR') return;
      if (!window.confirm('¿Limpiar únicamente los Comunicados Oficiales? Los chats privados no se verán afectados.')) return;
      if (ctx.mode === 'supabase' && ctx.sb) {
        await ctx.sb.from('team_messages').delete().eq('is_broadcast', true);
      } else {
        allMessages = allMessages.filter(m => !m.is_broadcast);
        writeJson(LOCAL_CHAT_KEY, allMessages);
      }
      allMessages = allMessages.filter(m => !m.is_broadcast);
      unreadBroadcast = 0;
      updateChatBadges();
      renderChat();
    });

    window.addEventListener('clm-presence-sync', () => {
      if (!chatPanel.hidden && activeTab === 'private') {
        switchChatTab('private');
      }
    });

    async function boot() {
      ctx = await resolveCurrentUser();
      if (!ctx?.user) {
        dock.hidden = true;
        return;
      }
      dock.hidden = false;

      await Promise.all([loadContactsAndMessages(), runAiAnalysis(false)]);

      if (ctx.mode === 'supabase' && ctx.sb && !realtimeBound) {
        realtimeBound = true;
        try {
          ctx.sb
            .channel('clm2027-team-chat-and-ai')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_messages' }, (payload) => {
              const row = payload.new;
              const myId = ctx.user.id;
              if (!row || allMessages.some(m => m.id === row.id)) return;
              // Filtro estricto de privacidad: solo mostrar comunicados o mensajes donde participo
              const isMineOrForMe = row.is_broadcast || row.sender_id === myId || row.recipient_id === myId;
              if (!isMineOrForMe) return;

              allMessages.push(row);
              allMessages = allMessages.slice(-120);
              renderPeerOptions();
              renderChat();

              if (row.sender_id !== myId) {
                if (row.is_broadcast) {
                  // Comunicado Oficial de Admin/Superadmin → alerta flotante + campanita
                  if (chatPanel.hidden || activeTab !== 'broadcast') {
                    unreadBroadcast += 1;
                    updateChatBadges();
                  } else {
                    markActiveTabRead();
                  }
                  showMissionToast(`📢 Comunicado de ${row.sender_name}`, row.message, '📢');
                  const bKey = getUserBellKey(myId);
                  const hist = readJson(bKey, []);
                  const bellId = `BCAST||${row.id}`;
                  if (!hist.some(h => h.id === bellId)) {
                    hist.unshift({
                      id: bellId,
                      kind: 'welcome',
                      title: `📢 Comunicado · ${row.sender_name}`,
                      message: row.message,
                      at: row.created_at || new Date().toISOString(),
                    });
                    writeJson(bKey, hist.slice(0, 30));
                  }
                } else if (row.recipient_id === myId) {
                  // Mensaje privado 1-a-1 → solo para el destinatario
                  if (chatPanel.hidden || activeTab !== 'private' || selectedPeerId !== row.sender_id) {
                    unreadPrivate += 1;
                    updateChatBadges();
                    showMissionToast(`🔒 Mensaje privado de ${row.sender_name}`, row.message, '💬');
                  } else {
                    markActiveTabRead();
                  }
                }
              }
            })
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'team_messages' }, () => {
              loadContactsAndMessages();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, () => {
              runAiAnalysis(true);
            })
            .subscribe();
        } catch {}
      }

      setInterval(() => {
        if (!document.hidden) runAiAnalysis(true);
      }, 30000);
    }

    setTimeout(boot, 800);
    setTimeout(() => { if (!ctx) boot(); }, 2400);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDock, { once: true });
  } else {
    initDock();
  }
})();
