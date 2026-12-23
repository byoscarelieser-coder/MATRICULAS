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

  function fmtDateLabel(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'HOY';
    const now = new Date();
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (sameDay(d, now)) return 'HOY';
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (sameDay(d, yest)) return 'AYER';
    return d.toLocaleDateString('es-NI', { day: '2-digit', month: 'short' }).toUpperCase();
  }

  function getInitials(name) {
    const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'CL').slice(0, 2).toUpperCase();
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

      '<div class="clm-dock-panel is-wa" id="clmChatPanel" hidden>' +
        '<div class="clm-dock-head is-wa-head" id="clmChatHead">' +
          '<div class="clm-wa-head-left">' +
            '<button type="button" class="clm-wa-back" id="clmChatBackBtn" title="Volver a chats" aria-label="Volver a chats" hidden>←</button>' +
            '<div class="clm-wa-avatar" id="clmChatAvatar">💬</div>' +
            '<div class="clm-wa-head-info">' +
              '<strong id="clmChatTitle">Chat CLM</strong>' +
              '<small id="clmChatStatus">Mensajería privada en tiempo real</small>' +
            '</div>' +
          '</div>' +
          '<div class="clm-dock-head-actions">' +
            '<button type="button" id="clmChatClearBtn" title="Vaciar chat" hidden>🧹</button>' +
            '<button type="button" id="clmChatMinBtn" title="Minimizar" aria-label="Minimizar chat">—</button>' +
            '<button type="button" id="clmChatCloseBtn" aria-label="Cerrar chat">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="clm-wa-tabs" id="clmChatTabs" role="tablist">' +
          '<button type="button" class="clm-wa-tab is-active" id="clmTabPrivate" role="tab" aria-selected="true">💬 Chats <span class="clm-tab-dot" id="clmTabPrivateBadge" hidden>0</span></button>' +
          '<button type="button" class="clm-wa-tab" id="clmTabBroadcast" role="tab" aria-selected="false">📢 Comunicados <span class="clm-tab-dot is-gold" id="clmTabBroadcastBadge" hidden>0</span></button>' +
        '</div>' +
        '<div class="clm-wa-searchbar" id="clmChatPeerBar">' +
          '<input type="search" id="clmChatSearchInput" autocomplete="off" placeholder="🔍 Buscar compañero…" aria-label="Buscar compañero" />' +
        '</div>' +
        '<div class="clm-chat-broadcast-note" id="clmChatBroadcastNote" hidden>📢 Aviso oficial visible para todo el equipo. Para saludos o charlas personales usa <strong>💬 Chats</strong>.</div>' +
        '<div class="clm-chat-messages" id="clmChatMessages"><p class="clm-dock-muted">Cargando chats…</p></div>' +
        '<form class="clm-wa-form" id="clmChatForm" hidden>' +
          '<input type="text" id="clmChatInput" maxlength="500" autocomplete="off" placeholder="Escribe un mensaje…" />' +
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
    const chatAvatar = document.getElementById('clmChatAvatar');
    const chatTabs = document.getElementById('clmChatTabs');
    const chatInput = document.getElementById('clmChatInput');
    const chatSendBtn = document.getElementById('clmChatSendBtn');
    const chatForm = document.getElementById('clmChatForm');
    const chatReadOnly = document.getElementById('clmChatReadOnly');
    const chatClearBtn = document.getElementById('clmChatClearBtn');
    const chatMinBtn = document.getElementById('clmChatMinBtn');
    const aiMinBtn = document.getElementById('clmAiMinBtn');
    const aiRefreshBtn = document.getElementById('clmAiRefreshBtn');
    const chatBackBtn = document.getElementById('clmChatBackBtn');
    const tabPrivateBtn = document.getElementById('clmTabPrivate');
    const tabBroadcastBtn = document.getElementById('clmTabBroadcast');
    const tabPrivateBadge = document.getElementById('clmTabPrivateBadge');
    const tabBroadcastBadge = document.getElementById('clmTabBroadcastBadge');
    const chatPeerBar = document.getElementById('clmChatPeerBar');
    const chatSearchInput = document.getElementById('clmChatSearchInput');
    const chatBroadcastNote = document.getElementById('clmChatBroadcastNote');

    let ctx = null;
    let contacts = [];
    let allMessages = [];
    let activeTab = 'private'; // 'private' | 'broadcast'
    let selectedPeerId = '';
    let searchTerm = '';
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
    chatBackBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedPeerId = '';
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
      const inPrivateThread = tab === 'private' && Boolean(selectedPeerId);
      tabPrivateBtn?.classList.toggle('is-active', tab === 'private');
      tabBroadcastBtn?.classList.toggle('is-active', tab === 'broadcast');
      tabPrivateBtn?.setAttribute('aria-selected', String(tab === 'private'));
      tabBroadcastBtn?.setAttribute('aria-selected', String(tab === 'broadcast'));

      if (chatTabs) chatTabs.hidden = inPrivateThread;
      if (chatPeerBar) chatPeerBar.hidden = !(tab === 'private' && !inPrivateThread);
      if (chatBackBtn) chatBackBtn.hidden = !inPrivateThread;
      if (chatBroadcastNote) chatBroadcastNote.hidden = !(tab === 'broadcast' && isAdminRole());
      chatMessagesEl?.classList.toggle('is-wa-room', inPrivateThread);

      const isSuperAdmin = String(ctx?.user?.role || '').toUpperCase() === 'SUPERADMINISTRADOR';
      if (chatClearBtn) {
        if (inPrivateThread) {
          chatClearBtn.hidden = false;
          chatClearBtn.title = 'Vaciar este chat para mí (como WhatsApp)';
        } else if (tab === 'broadcast' && isSuperAdmin) {
          chatClearBtn.hidden = false;
          chatClearBtn.title = 'Limpiar comunicados oficiales (Superadministrador)';
        } else {
          chatClearBtn.hidden = true;
        }
      }

      const peer = inPrivateThread ? contacts.find(c => c.id === selectedPeerId) : null;
      if (chatAvatar) {
        chatAvatar.textContent = peer ? getInitials(peer.full_name) : (tab === 'broadcast' ? '📢' : '💬');
        chatAvatar.classList.toggle('is-online', Boolean(peer && isPeerOnline(peer.id)));
      }
      if (chatTitle) {
        chatTitle.textContent = peer ? peer.full_name : (tab === 'broadcast' ? 'Comunicados Oficiales' : 'Chat CLM');
      }
      if (chatStatus) {
        if (tab === 'broadcast') {
          chatStatus.textContent = 'Avisos importantes · Todo el equipo';
        } else if (peer) {
          chatStatus.textContent = isPeerOnline(peer.id)
            ? 'en línea'
            : `${peer.role || 'Colaborador'} · 🔒 Privado`;
        } else {
          chatStatus.textContent = '🔒 Conversaciones privadas 1 a 1';
        }
      }

      const showForm = inPrivateThread || (tab === 'broadcast' && isAdminRole());
      if (chatForm) chatForm.hidden = !showForm;
      if (chatReadOnly) chatReadOnly.hidden = !(tab === 'broadcast' && !isAdminRole());
      if (chatInput) {
        chatInput.disabled = !showForm;
        chatInput.placeholder = tab === 'broadcast'
          ? 'Escribir comunicado oficial para todos…'
          : 'Escribe un mensaje…';
      }
      if (chatSendBtn) chatSendBtn.disabled = !showForm;

      if (!chatPanel.hidden && !chatPanel.classList.contains('is-minimized')) markActiveTabRead();
      renderChat();
      scrollChatBottom();
    }

    tabPrivateBtn?.addEventListener('click', () => {
      selectedPeerId = '';
      switchChatTab('private');
    });
    tabBroadcastBtn?.addEventListener('click', () => switchChatTab('broadcast'));
    chatSearchInput?.addEventListener('input', () => {
      searchTerm = (chatSearchInput.value || '').trim().toLowerCase();
      renderChat();
    });

    document.getElementById('clmAiFab')?.addEventListener('click', () => togglePanel('ai'));
    document.getElementById('clmChatFab')?.addEventListener('click', () => togglePanel('chat'));
    document.getElementById('clmAiCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setPanelMinimized(aiPanel, aiMinBtn, false);
      aiPanel.hidden = true;
    });
    document.getElementById('clmChatCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setPanelMinimized(chatPanel, chatMinBtn, false);
      chatPanel.hidden = true;
    });
    aiRefreshBtn?.addEventListener('click', async (e) => {
      e.stopPropagation();
      aiRefreshBtn.classList.add('is-spinning');
      await runAiAnalysis(false);
      setTimeout(() => {
        aiRefreshBtn.classList.remove('is-spinning');
        const prev = aiRefreshBtn.textContent;
        aiRefreshBtn.textContent = '✓';
        setTimeout(() => { aiRefreshBtn.textContent = prev || '↻'; }, 900);
      }, 350);
    });

    let lastAiAdminHtml = '';
    let lastAiAlertsHtml = '';
    let lastAiBaseBadge = 0;

    function renderFormAlertsInAi() {
      const formAlerts = Object.values(window.__CLM_FORM_ALERTS__ || {});
      const totalBadge = lastAiBaseBadge + formAlerts.length;
      if (aiBadge) {
        aiBadge.textContent = String(totalBadge);
        aiBadge.hidden = totalBadge === 0;
      }
      if (!aiBody) return;

      const formAlertsHtml = formAlerts.map(a => {
        const cls = a.level === 'danger' ? 'is-full' : a.level === 'ok' ? 'is-win' : a.level === 'warning' ? 'is-hot' : 'is-zero';
        return (
          `<div class="clm-ai-alert ${cls}">` +
            `<div class="clm-ai-alert-tag">${esc(a.tag || 'ℹ️ AVISO DE FICHA')}</div>` +
            `<strong>${esc(a.title || 'Aviso')}</strong>` +
            `<p>${esc(a.message || '')}</p>` +
          `</div>`
        );
      }).join('');

      const formSection = formAlertsHtml
        ? `<div class="clm-ai-dir-tag">📋 Avisos de la ficha actual</div><div class="clm-ai-alerts-feed">${formAlertsHtml}</div>`
        : '';

      const combinedAlerts = formSection + (lastAiAlertsHtml || '');
      aiBody.innerHTML = lastAiAdminHtml + (combinedAlerts || '<p class="clm-dock-muted">✅ Sin alertas pendientes. ¡Todos los cursos están activos y avanzando!</p>');
    }

    window.addEventListener('clm-form-alerts-changed', renderFormAlertsInAi);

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

        // Conteo por curso + turno (regulares y adicionales por separado)
        const countByCourseShift = new Map();
        const extraByCourseShift = new Map();
        const countByCourse = new Map();
        let totalExtraEnrolled = 0;
        for (const e of enrollments) {
          const c = String(e.specialty_course || '').trim().toUpperCase();
          const s = normalizeShiftBucket(e.shift_name);
          if (!c) continue;
          if (e.is_extra_quota) {
            totalExtraEnrolled += 1;
            if (s) extraByCourseShift.set(`${c}||${s}`, (extraByCourseShift.get(`${c}||${s}`) || 0) + 1);
            continue;
          }
          countByCourse.set(c, (countByCourse.get(c) || 0) + 1);
          if (s) countByCourseShift.set(`${c}||${s}`, (countByCourseShift.get(`${c}||${s}`) || 0) + 1);
        }

        const completedList = [];
        const extraActiveList = [];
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

          const extraLimit = window.CLMAuth?.getExtraQuotaLimit?.(item.sector || item.indicador || '') ?? 10;
          const shifts = [
            { label: 'MATUTINO', meta: Number(item.meta_matutino || 0) },
            { label: 'VESPERTINO', meta: Number(item.meta_vespertino || 0) },
            { label: 'SABATINO', meta: Number(item.meta_sabatino || 0) },
            { label: 'DOMINICAL', meta: Number(item.meta_dominical || 0) },
          ];
          for (const sh of shifts) {
            if (sh.meta <= 0) continue;
            const enr = countByCourseShift.get(`${cKey}||${sh.label}`) || 0;
            const extraEnr = extraByCourseShift.get(`${cKey}||${sh.label}`) || 0;
            const rem = sh.meta - enr;
            if (enr >= sh.meta) {
              completedList.push({ id: `${cKey}||${sh.label}||${sh.meta}`, course: courseName, shift: sh.label, enr, meta: sh.meta, extraEnr, extraLimit });
              if (extraEnr > 0) {
                extraActiveList.push({
                  course: courseName,
                  shift: sh.label,
                  enr,
                  meta: sh.meta,
                  extraEnr,
                  extraLimit,
                  exhausted: extraEnr >= extraLimit,
                });
              }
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

        // Revisión periódica de la IA (cada 5 minutos): cupos regulares, adicionales y cursos en 0
        const REVIEW_INTERVAL_MS = 5 * 60 * 1000;
        try {
          const lastReviewAlert = Number(sessionStorage.getItem('clm2027_last_zero_alert_ts') || '0');
          if (Date.now() - lastReviewAlert > REVIEW_INTERVAL_MS) {
            if (extraActiveList.length) {
              sessionStorage.setItem('clm2027_last_zero_alert_ts', String(Date.now()));
              const pickExtra = extraActiveList[Math.floor(Math.random() * extraActiveList.length)];
              const extraDetail = canSeeGlobal
                ? ` · Regulares ${pickExtra.enr}/${pickExtra.meta} · Adicionales ${pickExtra.extraEnr}/${pickExtra.extraLimit}`
                : '';
              const extraTitle = pickExtra.exhausted
                ? '⛔ Revisión IA: Cupo adicional agotado'
                : '⚠️ Revisión IA: Cupos adicionales en uso';
              const extraMsg = `${pickExtra.course} (${pickExtra.shift})${extraDetail}`;
              if (window.CLMNotif?.push) {
                window.CLMNotif.push({
                  id: `AI_REVIEW_EXTRA||${pickExtra.course}||${pickExtra.shift}`,
                  tag: pickExtra.exhausted ? '⛔ CUPO AGOTADO' : '⚠️ REVISIÓN IA · ADICIONALES',
                  title: extraTitle,
                  message: extraMsg,
                  level: pickExtra.exhausted ? 'danger' : 'warning',
                  icon: pickExtra.exhausted ? '⛔' : '⚠️',
                  showToast: true,
                });
              } else {
                showMissionToast(extraTitle, extraMsg, pickExtra.exhausted ? '⛔' : '⚠️');
              }
            } else if (almostFullList.length) {
              sessionStorage.setItem('clm2027_last_zero_alert_ts', String(Date.now()));
              const pickHot = almostFullList[Math.floor(Math.random() * almostFullList.length)];
              const hotDetail = canSeeGlobal ? ` (${pickHot.enr}/${pickHot.meta})` : '';
              const hotMsg = `${pickHot.course} (${pickHot.shift}) · Faltan solo ${pickHot.rem} cupo(s)${hotDetail}.`;
              if (window.CLMNotif?.push) {
                window.CLMNotif.push({
                  id: `AI_REVIEW_HOT||${pickHot.course}||${pickHot.shift}`,
                  tag: '🔥 REVISIÓN IA · ÚLTIMOS CUPOS',
                  title: 'Últimos cupos disponibles',
                  message: hotMsg,
                  level: 'warning',
                  icon: '🔥',
                  showToast: true,
                });
              } else {
                showMissionToast('🔥 Últimos cupos disponibles', hotMsg, '🔥');
              }
            } else if (zeroCourses.length) {
              sessionStorage.setItem('clm2027_last_zero_alert_ts', String(Date.now()));
              const pick = zeroCourses[Math.floor(Math.random() * zeroCourses.length)];
              const zeroMsg = `«${pick.course}» aún no registra matrículas. ¡Prioriza ofrecerlo a los próximos aspirantes!`;
              if (window.CLMNotif?.push) {
                window.CLMNotif.push({
                  id: `AI_REVIEW_ZERO||${pick.course}`,
                  tag: '📢 REVISIÓN IA · SIN MATRÍCULAS',
                  title: 'Curso sin matrículas',
                  message: zeroMsg,
                  level: 'info',
                  icon: '📢',
                  showToast: true,
                });
              } else {
                showMissionToast('📢 Alerta: Curso sin matrículas', zeroMsg, '📢');
              }
            }
          }
        } catch {}

        const globalPct = totalBecas > 0 ? Math.min(100, (totalEnrolled / totalBecas) * 100) : 0;
        lastAiBaseBadge = completedList.length + extraActiveList.length + almostFullList.length + (zeroCourses.length ? 1 : 0);

        if (aiBody) {
          // Resumen global EXCLUSIVO para Dirección (SUPERADMINISTRADOR / ADMINISTRADOR)
          lastAiAdminHtml = canSeeGlobal
            ? `<div class="clm-ai-dir-tag">📊 Resumen exclusivo de Dirección</div>` +
              `<div class="clm-ai-summary">` +
                `<div><span>Avance general</span><strong>${globalPct.toFixed(1).replace('.', ',')}%</strong></div>` +
                `<div><span>Metas / Adic.</span><strong>${completedList.length} / ${totalExtraEnrolled}</strong></div>` +
                `<div><span>En 0 matrículas</span><strong>${zeroCourses.length}</strong></div>` +
              `</div>`
            : '';

          const alerts = [];

          for (const ex of extraActiveList.slice(0, 5)) {
            const detail = canSeeGlobal
              ? ` · Meta ${ex.enr}/${ex.meta} · Adicionales ${ex.extraEnr}/${ex.extraLimit}`
              : '';
            alerts.push(
              `<div class="clm-ai-alert ${ex.exhausted ? 'is-full' : 'is-hot'}">` +
                `<div class="clm-ai-alert-tag">${ex.exhausted ? '⛔ ADICIONALES AGOTADOS' : '⚠️ CUPOS ADICIONALES EN USO'}</div>` +
                `<strong>${esc(ex.course)}</strong>` +
                `<p>Turno ${esc(ex.shift)}${detail}.</p>` +
              `</div>`
            );
          }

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

          lastAiAlertsHtml = alerts.length
            ? `<div class="clm-ai-alerts-feed">${alerts.join('')}</div>`
            : '';
          renderFormAlertsInAi();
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
      // Mantenido como hook compatible: la lista de contactos se dibuja directamente estilo WhatsApp en renderChat()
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

      // Pestaña Chats Privados (estilo WhatsApp)
      const clearedMap = readJson(getChatClearedKey(myId), {});
      const lastRead = readJson(getChatReadKey(myId), { private: '', broadcast: '' });

      if (!selectedPeerId) {
        const filtered = contacts.filter(c => {
          if (!searchTerm) return true;
          return `${c.full_name} ${c.role}`.toLowerCase().includes(searchTerm);
        });

        // Enriquecer cada contacto con último mensaje y conteo de no leídos
        const rows = filtered.map(c => {
          const clearedAt = clearedMap[c.id] || '';
          let lastMsg = null;
          let unread = 0;
          for (let i = 0; i < allMessages.length; i++) {
            const m = allMessages[i];
            if (m.is_broadcast) continue;
            if (clearedAt && m.created_at <= clearedAt) continue;
            const belongs = (m.sender_id === myId && m.recipient_id === c.id) || (m.sender_id === c.id && m.recipient_id === myId);
            if (!belongs) continue;
            lastMsg = m;
            if (m.sender_id === c.id && m.recipient_id === myId && (!lastRead.private || m.created_at > lastRead.private)) {
              unread += 1;
            }
          }
          return {
            id: c.id,
            name: c.full_name,
            role: c.role,
            online: isPeerOnline(c.id),
            lastMsg,
            unread,
          };
        });

        // Ordenar: chats con mensajes recientes primero, luego en línea, luego alfabético
        rows.sort((a, b) => {
          const ta = a.lastMsg?.created_at || '';
          const tb = b.lastMsg?.created_at || '';
          if (ta !== tb) return tb.localeCompare(ta);
          if (a.online !== b.online) return a.online ? -1 : 1;
          return a.name.localeCompare(b.name);
        });

        if (!rows.length) {
          chatMessagesEl.innerHTML = '<p class="clm-dock-muted">No se encontraron compañeros con ese nombre.</p>';
          return;
        }

        chatMessagesEl.innerHTML =
          '<div class="clm-wa-list">' +
          rows.map(p => {
            const preview = p.lastMsg
              ? `${p.lastMsg.sender_id === myId ? '✓✓ ' : ''}${p.lastMsg.message}`
              : `${p.role || 'Colaborador'} · Toca para chatear`;
            const timeStr = p.lastMsg ? fmtTime(p.lastMsg.created_at) : (p.online ? 'en línea' : '');
            return (
              `<button type="button" class="clm-wa-contact" data-peer-id="${esc(p.id)}">` +
                `<div class="clm-wa-contact-avatar ${p.online ? 'is-online' : ''}">${esc(getInitials(p.name))}</div>` +
                `<div class="clm-wa-contact-body">` +
                  `<div class="clm-wa-contact-top">` +
                    `<strong>${esc(p.name)}</strong>` +
                    `<span class="${p.unread ? 'is-unread-time' : ''}">${esc(timeStr)}</span>` +
                  `</div>` +
                  `<div class="clm-wa-contact-bottom">` +
                    `<p>${esc(preview)}</p>` +
                    (p.unread ? `<span class="clm-wa-unread">${p.unread}</span>` : '') +
                  `</div>` +
                `</div>` +
              `</button>`
            );
          }).join('') +
          '</div>';

        chatMessagesEl.querySelectorAll('.clm-wa-contact').forEach(btn => {
          btn.addEventListener('click', () => {
            selectedPeerId = btn.dataset.peerId || '';
            switchChatTab('private');
            chatInput?.focus();
          });
        });
        return;
      }

      // Sala de conversación 1-a-1 estilo WhatsApp
      const clearedAt = clearedMap[selectedPeerId] || '';
      const thread = allMessages.filter(
        m => !m.is_broadcast &&
          (!clearedAt || m.created_at > clearedAt) && (
          (m.sender_id === myId && m.recipient_id === selectedPeerId) ||
          (m.sender_id === selectedPeerId && m.recipient_id === myId)
        )
      );

      let html = '<div class="clm-wa-privacy-pill">🔒 Los mensajes son privados entre ustedes dos. Nadie más puede leerlos.</div>';
      if (!thread.length) {
        const peer = contacts.find(c => c.id === selectedPeerId);
        html += `<p class="clm-wa-empty-room">Envía el primer mensaje a <strong>${esc(peer?.full_name || 'tu compañero')}</strong>.</p>`;
        chatMessagesEl.innerHTML = html;
        return;
      }

      let lastDay = '';
      for (const m of thread) {
        const day = fmtDateLabel(m.created_at);
        if (day !== lastDay) {
          html += `<div class="clm-wa-date-pill">${esc(day)}</div>`;
          lastDay = day;
        }
        const mine = m.sender_id === myId;
        html +=
          `<div class="clm-wa-bubble ${mine ? 'is-mine' : 'is-theirs'}">` +
            `<p>${esc(m.message)}</p>` +
            `<div class="clm-wa-bubble-foot">` +
              `<span>${fmtTime(m.created_at)}</span>` +
              (mine ? '<em class="clm-wa-ticks">✓✓</em>' : '') +
              (mine ? `<button type="button" class="clm-msg-del" data-del-id="${esc(m.id)}" title="Eliminar mensaje">🗑</button>` : '') +
            `</div>` +
          `</div>`;
      }
      chatMessagesEl.innerHTML = html;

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
