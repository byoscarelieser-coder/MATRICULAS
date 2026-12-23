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

  function normCourseKey(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeShiftBucket(shiftName) {
    const u = normCourseKey(shiftName);
    if (!u) return '';
    if (u.includes('SAB')) return 'SABATINO';
    if (u.includes('DOM')) return 'DOMINICAL';
    if (u.includes('VESP')) return 'VESPERTINO';
    if (u.includes('MAT') || u.includes('DIURN')) return 'MATUTINO';
    return u;
  }

  function getExtraQuotaLimitSafe(sectorOrIndicator) {
    if (typeof window.CLMAuth?.getExtraQuotaLimit === 'function') {
      return window.CLMAuth.getExtraQuotaLimit(sectorOrIndicator);
    }
    const norm = normCourseKey(sectorOrIndicator);
    if (norm.includes('ARTE') || norm.includes('CULTUR')) return 3;
    return 5;
  }

  async function fetchAllActiveEnrollments(sb) {
    const buildQuery = () =>
      sb
        .from('enrollment_sheets_view')
        .select('enrollment_id,specialty_course,shift_name,status,is_extra_quota')
        .eq('status', 'ACTIVA')
        .order('enrollment_id', { ascending: true });
    if (typeof window.CLMAuth?.fetchAllRows === 'function') {
      return window.CLMAuth.fetchAllRows(buildQuery, { pageSize: 1000, maxRows: 100000 });
    }
    const PAGE_SIZE = 1000;
    const rows = [];
    let from = 0;
    while (from < 100000) {
      const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
      if (error) return { data: null, error };
      if (!Array.isArray(data) || !data.length) break;
      rows.push(...data);
      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    return { data: rows, error: null };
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
          '<div><strong>🤖 Alertas Inteligentes CLM</strong><small id="clmAiSubtitle">Revisión automática cada 5 min</small></div>' +
          '<div class="clm-dock-head-actions">' +
            '<button type="button" id="clmAiRefreshBtn" title="Actualizar alertas">↻</button>' +
            '<button type="button" id="clmAiMinBtn" title="Minimizar" aria-label="Minimizar alertas">—</button>' +
            '<button type="button" id="clmAiCloseBtn" aria-label="Cerrar alertas">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="clm-ai-toolbar" id="clmAiToolbar">' +
          '<div class="clm-ai-tabs" id="clmAiTabs" role="tablist">' +
            '<button type="button" class="clm-ai-tab is-active" data-ai-filter="all" role="tab" aria-selected="true">Todos <span class="clm-ai-tab-cnt" id="clmAiCntAll">0</span></button>' +
            '<button type="button" class="clm-ai-tab" data-ai-filter="empty" role="tab" aria-selected="false">Vacíos <span class="clm-ai-tab-cnt" id="clmAiCntEmpty">0</span></button>' +
            '<button type="button" class="clm-ai-tab" data-ai-filter="open" role="tab" aria-selected="false">Cupos <span class="clm-ai-tab-cnt" id="clmAiCntOpen">0</span></button>' +
            '<button type="button" class="clm-ai-tab" data-ai-filter="extra" role="tab" aria-selected="false">Adic. <span class="clm-ai-tab-cnt" id="clmAiCntExtra">0</span></button>' +
            '<button type="button" class="clm-ai-tab" data-ai-filter="done" role="tab" aria-selected="false">Llenos <span class="clm-ai-tab-cnt" id="clmAiCntDone">0</span></button>' +
          '</div>' +
          '<input type="search" class="clm-ai-search" id="clmAiSearchInput" autocomplete="off" placeholder="🔍 Buscar curso o turno…" aria-label="Buscar curso o turno" />' +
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
    const aiSubtitle = document.getElementById('clmAiSubtitle');
    const aiTabsEl = document.getElementById('clmAiTabs');
    const aiSearchInput = document.getElementById('clmAiSearchInput');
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
    let lastAiBaseBadge = 0;
    let aiFilter = 'all'; // 'all' | 'empty' | 'open' | 'extra' | 'done'
    let aiSearchTerm = '';
    let aiShowAllCards = false;
    let lastAiState = {
      completedList: [],
      extraActiveList: [],
      almostFullList: [],
      emptyShiftsList: [],
      inProgressList: [],
      zeroCourses: [],
    };
    let aiLoadedOnce = false;

    const buildProgressBar = (current, total) => {
      const pct = total > 0 ? Math.max(0, Math.min(100, (current / total) * 100)) : 0;
      return `<div class="clm-ai-bar" aria-hidden="true"><span style="width:${pct.toFixed(1)}%"></span></div>`;
    };

    const matchesAiSearch = (item) => {
      if (!aiSearchTerm) return true;
      const hay = normCourseKey(`${item.course || ''} ${item.shift || ''} ${item.sector || ''}`);
      return hay.includes(aiSearchTerm);
    };

    aiTabsEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ai-filter]');
      if (!btn) return;
      aiFilter = btn.dataset.aiFilter || 'all';
      aiShowAllCards = false;
      aiTabsEl.querySelectorAll('[data-ai-filter]').forEach(el => {
        const active = el === btn;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-selected', String(active));
      });
      renderAiCards();
    });

    aiSearchInput?.addEventListener('input', () => {
      aiSearchTerm = normCourseKey(aiSearchInput.value || '');
      aiShowAllCards = false;
      renderAiCards();
    });

    function buildAiCardList() {
      const { extraActiveList, completedList, almostFullList, emptyShiftsList, zeroCourses, inProgressList } = lastAiState;
      const cards = [];

      const wantExtra = aiFilter === 'all' || aiFilter === 'extra';
      const wantDone = aiFilter === 'all' || aiFilter === 'done';
      const wantEmpty = aiFilter === 'all' || aiFilter === 'empty';
      const wantOpen = aiFilter === 'all' || aiFilter === 'open';

      if (wantExtra) {
        for (const ex of extraActiveList.filter(matchesAiSearch)) {
          const msg = ex.exhausted
            ? `Turno ${esc(ex.shift)} · Hay ${ex.enr}/${ex.meta} regulares y ${ex.extraEnr}/${ex.extraLimit} adicionales. No quedan cupos.`
            : `Turno ${esc(ex.shift)} · Hay ${ex.enr}/${ex.meta} regulares · Adicionales: hay ${ex.extraEnr} de ${ex.extraLimit}, faltan ${ex.extraRem}.`;
          cards.push(
            `<div class="clm-ai-alert ${ex.exhausted ? 'is-full' : 'is-hot'}">` +
              `<div class="clm-ai-alert-tag">${ex.exhausted ? '⛔ ADICIONALES AGOTADOS' : '⚠️ CUPOS ADICIONALES EN USO'}</div>` +
              `<strong>${esc(ex.course)}</strong>` +
              `<p>${msg}</p>` +
              buildProgressBar(ex.extraEnr, ex.extraLimit) +
            `</div>`
          );
        }
      }

      if (wantDone) {
        for (const d of completedList.filter(matchesAiSearch)) {
          const extraInfo = d.extraRem > 0
            ? ` Quedan ${d.extraRem} de ${d.extraLimit} adicional(es) disponibles.`
            : ' Adicionales agotados.';
          cards.push(
            `<div class="clm-ai-alert is-win">` +
              `<div class="clm-ai-alert-tag">🏆 MISIÓN CUMPLIDA</div>` +
              `<strong>${esc(d.course)}</strong>` +
              `<p>Turno ${esc(d.shift)} · Hay ${d.enr} de ${d.meta} · Faltan 0.${extraInfo}</p>` +
              buildProgressBar(d.enr, d.meta) +
            `</div>`
          );
        }
      }

      if (wantOpen) {
        for (const a of almostFullList.filter(matchesAiSearch)) {
          cards.push(
            `<div class="clm-ai-alert is-hot">` +
              `<div class="clm-ai-alert-tag">🔥 ÚLTIMOS CUPOS</div>` +
              `<strong>${esc(a.course)}</strong>` +
              `<p>Turno ${esc(a.shift)} · Hay ${a.enr} de ${a.meta} · Faltan solo ${a.rem} cupo(s).</p>` +
              buildProgressBar(a.enr, a.meta) +
            `</div>`
          );
        }
      }

      if (wantEmpty) {
        for (const z of zeroCourses.filter(matchesAiSearch)) {
          cards.push(
            `<div class="clm-ai-alert is-zero">` +
              `<div class="clm-ai-alert-tag">📢 CURSO VACÍO · SIN MATRÍCULAS</div>` +
              `<strong>${esc(z.course)}</strong>` +
              `<p>Hay 0 de ${z.meta} · Faltan ${z.meta} cupo(s). ¡Prioriza ofrecerlo!</p>` +
              buildProgressBar(0, z.meta) +
            `</div>`
          );
        }

        for (const es of emptyShiftsList.filter(matchesAiSearch)) {
          cards.push(
            `<div class="clm-ai-alert is-zero">` +
              `<div class="clm-ai-alert-tag">📍 TURNO VACÍO · PRIORIZAR</div>` +
              `<strong>${esc(es.course)}</strong>` +
              `<p>Turno ${esc(es.shift)} · Hay 0 de ${es.meta} · Faltan ${es.rem} cupo(s). ¡Prioriza matricular aquí!</p>` +
              buildProgressBar(0, es.meta) +
            `</div>`
          );
        }
      }

      if (wantOpen) {
        for (const p of inProgressList.filter(matchesAiSearch)) {
          cards.push(
            `<div class="clm-ai-alert">` +
              `<div class="clm-ai-alert-tag">📊 DÓNDE MATRICULAR</div>` +
              `<strong>${esc(p.course)}</strong>` +
              `<p>Turno ${esc(p.shift)} · Hay ${p.enr} de ${p.meta} · Faltan ${p.rem} cupo(s).</p>` +
              buildProgressBar(p.enr, p.meta) +
            `</div>`
          );
        }
      }

      return cards;
    }

    function updateAiTabCounts() {
      const { extraActiveList, completedList, almostFullList, emptyShiftsList, zeroCourses, inProgressList } = lastAiState;
      const cExtra = extraActiveList.length;
      const cDone = completedList.length;
      const cEmpty = zeroCourses.length + emptyShiftsList.length;
      const cOpen = almostFullList.length + inProgressList.length;
      const cAll = cExtra + cDone + cEmpty + cOpen;
      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setTxt('clmAiCntAll', cAll);
      setTxt('clmAiCntEmpty', cEmpty);
      setTxt('clmAiCntOpen', cOpen);
      setTxt('clmAiCntExtra', cExtra);
      setTxt('clmAiCntDone', cDone);
    }

    function renderAiCards() {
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

      const allCards = buildAiCardList();
      const shouldLimit = aiFilter === 'all' && !aiSearchTerm && !aiShowAllCards;
      const visibleCards = shouldLimit ? allCards.slice(0, 18) : allCards;
      const hiddenCount = allCards.length - visibleCards.length;

      const cardsSection = visibleCards.length
        ? `<div class="clm-ai-alerts-feed">${visibleCards.join('')}</div>` +
          (hiddenCount > 0
            ? `<button type="button" class="clm-ai-more-btn" id="clmAiShowMoreBtn">Ver ${hiddenCount} curso(s) / turno(s) más</button>`
            : (aiShowAllCards && allCards.length > 18
                ? `<button type="button" class="clm-ai-more-btn" id="clmAiShowLessBtn">Mostrar menos</button>`
                : ''))
        : (aiLoadedOnce
            ? `<p class="clm-dock-muted">${aiSearchTerm ? 'Sin resultados para esa búsqueda.' : 'No hay elementos en esta categoría.'}</p>`
            : '');

      const combined = formSection + cardsSection;
      aiBody.innerHTML = lastAiAdminHtml + (combined || '<p class="clm-dock-muted">✅ Sin alertas pendientes. ¡Todos los cursos están activos y avanzando!</p>');

      document.getElementById('clmAiShowMoreBtn')?.addEventListener('click', () => {
        aiShowAllCards = true;
        renderAiCards();
      });
      document.getElementById('clmAiShowLessBtn')?.addEventListener('click', () => {
        aiShowAllCards = false;
        renderAiCards();
        aiBody.scrollTop = 0;
      });
    }

    function renderFormAlertsInAi() {
      renderAiCards();
    }

    window.addEventListener('clm-form-alerts-changed', renderFormAlertsInAi);
    window.addEventListener('clm-alerts-reset', () => {
      lastAiBaseBadge = 0;
      lastAiAdminHtml = '';
      lastAiState = {
        completedList: [],
        extraActiveList: [],
        almostFullList: [],
        emptyShiftsList: [],
        inProgressList: [],
        zeroCourses: [],
      };
      aiShowAllCards = false;
      updateAiTabCounts();
      renderAiCards();
      runAiAnalysis(false);
    });

    // ======================================================================
    // 1. ASISTENTE INTELIGENTE (VACÍOS · DÓNDE MATRICULAR · ADICIONALES · METAS)
    //    Usa RPC agregada get_enrollment_quota_counts (~2 KB) + caché de catálogo
    // ======================================================================
    let cachedAiCatalog = null;
    let cachedAiCatalogAt = 0;
    const AI_CATALOG_TTL_MS = 5 * 60 * 1000;

    async function runAiAnalysis(celebrateNew = true) {
      try {
        let catalog = [];
        let enrollments = [];

        if (ctx?.mode === 'supabase' && ctx.sb) {
          const needCat = !cachedAiCatalog || (Date.now() - cachedAiCatalogAt > AI_CATALOG_TTL_MS);
          const enrPromise = ctx.sb.rpc('get_enrollment_quota_counts').then(res => {
            if (!res.error && Array.isArray(res.data)) return res;
            return fetchAllActiveEnrollments(ctx.sb);
          });
          const [catRes, enrRes] = await Promise.all([
            needCat
              ? ctx.sb.from('clm_catalog_offerings').select('curso,sector,indicador,becas,meta_matutino,meta_vespertino,meta_sabatino,meta_dominical,active').eq('active', true)
              : Promise.resolve({ data: cachedAiCatalog, error: null }),
            enrPromise,
          ]);
          if (catRes.error || enrRes.error) {
            if (!aiLoadedOnce && aiBody) {
              aiBody.innerHTML = '<p class="clm-dock-muted">⚠️ No se pudo consultar la oferta en este momento. Pulsa ↻ para reintentar.</p>';
            }
            return;
          }
          if (needCat && Array.isArray(catRes.data)) {
            cachedAiCatalog = catRes.data;
            cachedAiCatalogAt = Date.now();
          }
          catalog = catRes.data || [];
          enrollments = enrRes.data || [];
        } else {
          catalog = (window.CLMCatalog?.readCatalog?.() || []).filter(c => c.active !== false);
          enrollments = readJson('clm2027_local_enrollments_v1', []).filter(e => String(e.status || 'ACTIVA').toUpperCase() === 'ACTIVA');
        }

        // Conteo por curso + turno (soporta tanto filas agrupadas RPC como filas individuales)
        const countByCourseShift = new Map();
        const extraByCourseShift = new Map();
        const countByCourse = new Map();
        const extraByCourse = new Map();
        let totalExtraEnrolled = 0;
        for (const e of enrollments) {
          const c = normCourseKey(e.specialty_course);
          const s = normalizeShiftBucket(e.shift_name);
          if (!c) continue;
          const hasAgg = e.regular_count !== undefined || e.extra_count !== undefined;
          const addReg = hasAgg ? (Number(e.regular_count) || 0) : (e.is_extra_quota ? 0 : 1);
          const addExtra = hasAgg ? (Number(e.extra_count) || 0) : (e.is_extra_quota ? 1 : 0);

          if (addExtra > 0) {
            totalExtraEnrolled += addExtra;
            extraByCourse.set(c, (extraByCourse.get(c) || 0) + addExtra);
            if (s) extraByCourseShift.set(`${c}||${s}`, (extraByCourseShift.get(`${c}||${s}`) || 0) + addExtra);
          }
          if (addReg > 0) {
            countByCourse.set(c, (countByCourse.get(c) || 0) + addReg);
            if (s) countByCourseShift.set(`${c}||${s}`, (countByCourseShift.get(`${c}||${s}`) || 0) + addReg);
          }
        }

        // Agrupar catálogo por curso normalizado (evita duplicados si hay varias filas)
        const courseMap = new Map();
        for (const item of catalog) {
          const courseName = String(item.curso || '').trim();
          const cKey = normCourseKey(courseName);
          if (!cKey) continue;
          if (!courseMap.has(cKey)) {
            courseMap.set(cKey, {
              cKey,
              course: courseName,
              sector: item.sector || item.indicador || '',
              becas: 0,
              meta_matutino: 0,
              meta_vespertino: 0,
              meta_sabatino: 0,
              meta_dominical: 0,
            });
          }
          const agg = courseMap.get(cKey);
          agg.becas += Number(item.becas || 0);
          agg.meta_matutino += Number(item.meta_matutino || 0);
          agg.meta_vespertino += Number(item.meta_vespertino || 0);
          agg.meta_sabatino += Number(item.meta_sabatino || 0);
          agg.meta_dominical += Number(item.meta_dominical || 0);
        }

        const completedList = [];
        const extraActiveList = [];
        const almostFullList = [];
        const emptyShiftsList = [];
        const inProgressList = [];
        const zeroCourses = [];
        let totalBecas = 0;
        let totalEnrolled = 0;

        for (const agg of courseMap.values()) {
          const totalShiftMeta =
            agg.meta_matutino + agg.meta_vespertino + agg.meta_sabatino + agg.meta_dominical;
          const courseMeta = totalShiftMeta > 0 ? totalShiftMeta : agg.becas;
          if (courseMeta <= 0) continue;

          totalBecas += courseMeta;
          const courseEnrolled = countByCourse.get(agg.cKey) || 0;
          totalEnrolled += courseEnrolled;
          const isCourseZero = courseEnrolled === 0;

          if (isCourseZero) {
            zeroCourses.push({
              course: agg.course,
              sector: agg.sector,
              becas: agg.becas,
              meta: courseMeta,
            });
          }

          const extraLimit = getExtraQuotaLimitSafe(agg.sector);
          const shifts = totalShiftMeta > 0
            ? [
                { label: 'MATUTINO', meta: agg.meta_matutino },
                { label: 'VESPERTINO', meta: agg.meta_vespertino },
                { label: 'SABATINO', meta: agg.meta_sabatino },
                { label: 'DOMINICAL', meta: agg.meta_dominical },
              ]
            : [{ label: 'GENERAL', meta: courseMeta }];

          for (const sh of shifts) {
            if (sh.meta <= 0) continue;
            const enr = sh.label === 'GENERAL'
              ? courseEnrolled
              : (countByCourseShift.get(`${agg.cKey}||${sh.label}`) || 0);
            const extraEnr = sh.label === 'GENERAL'
              ? (extraByCourse.get(agg.cKey) || 0)
              : (extraByCourseShift.get(`${agg.cKey}||${sh.label}`) || 0);
            const rem = sh.meta - enr;
            if (enr >= sh.meta) {
              completedList.push({
                id: `${agg.cKey}||${sh.label}||${sh.meta}`,
                course: agg.course,
                shift: sh.label,
                sector: agg.sector,
                enr,
                meta: sh.meta,
                extraEnr,
                extraLimit,
                extraRem: Math.max(0, extraLimit - extraEnr),
              });
              if (extraEnr > 0) {
                extraActiveList.push({
                  course: agg.course,
                  shift: sh.label,
                  sector: agg.sector,
                  enr,
                  meta: sh.meta,
                  extraEnr,
                  extraLimit,
                  extraRem: Math.max(0, extraLimit - extraEnr),
                  exhausted: extraEnr >= extraLimit,
                });
              }
            } else if (enr === 0) {
              // Turno vacío dentro de un curso que SÍ tiene matrículas en otros turnos
              if (!isCourseZero) {
                emptyShiftsList.push({
                  course: agg.course,
                  shift: sh.label,
                  sector: agg.sector,
                  enr: 0,
                  meta: sh.meta,
                  rem: sh.meta,
                });
              }
            } else if (rem > 0 && rem <= 3) {
              almostFullList.push({ course: agg.course, shift: sh.label, sector: agg.sector, enr, meta: sh.meta, rem });
            } else if (rem > 3) {
              inProgressList.push({ course: agg.course, shift: sh.label, sector: agg.sector, enr, meta: sh.meta, rem });
            }
          }
        }
        inProgressList.sort((a, b) => b.rem - a.rem);
        emptyShiftsList.sort((a, b) => b.rem - a.rem);
        zeroCourses.sort((a, b) => b.meta - a.meta);
        almostFullList.sort((a, b) => a.rem - b.rem);
        extraActiveList.sort((a, b) => Number(b.exhausted) - Number(a.exhausted) || a.extraRem - b.extraRem);

        // Celebrar "¡Misión cumplida!" solo la primera vez que cada curso+turno llega al 100%
        const canSeeGlobal = isAdminRole();
        const celebrated = readJson(CELEBRATED_KEY, {});
        let celChanged = false;
        for (const done of completedList) {
          if (!celebrated[done.id]) {
            celebrated[done.id] = new Date().toISOString();
            celChanged = true;
            if (celebrateNew) {
              const detailText = ` Hay ${done.enr} de ${done.meta} · Faltan 0.`;
              showMissionToast(
                '🏆 ¡Misión cumplida!',
                `${done.course} (${done.shift}) completó su meta.${detailText} ¡Excelente trabajo equipo!`
              );
              const bKey = getUserBellKey(ctx?.user?.id);
              const hist = readJson(bKey, []);
              const bellId = `MISSION||${done.id}`;
              if (!hist.some(h => h.id === bellId)) {
                hist.unshift({
                  id: bellId,
                  kind: 'welcome',
                  title: `🏆 ¡Misión cumplida! · ${done.course}`,
                  message: `Turno ${done.shift} completó su meta.${detailText}`,
                  at: new Date().toISOString(),
                });
                writeJson(bKey, hist.slice(0, 30));
              }
            }
          }
        }
        if (celChanged) writeJson(CELEBRATED_KEY, celebrated);

        // Revisión periódica rotativa de la IA (cada 5 minutos): recorre todos los estados sin quedarse pegada
        const REVIEW_INTERVAL_MS = 5 * 60 * 1000;
        try {
          const lastReviewAlert = Number(sessionStorage.getItem('clm2027_last_zero_alert_ts') || '0');
          if (Date.now() - lastReviewAlert > REVIEW_INTERVAL_MS) {
            const reviewQueue = [];
            for (const ex of extraActiveList) {
              reviewQueue.push({
                id: `AI_REVIEW_EXTRA||${ex.course}||${ex.shift}`,
                tag: ex.exhausted ? '⛔ CUPO AGOTADO' : '⚠️ REVISIÓN IA · ADICIONALES',
                title: ex.exhausted ? '⛔ Revisión IA: Cupo adicional agotado' : '⚠️ Revisión IA: Cupos adicionales en uso',
                message: ex.exhausted
                  ? `${ex.course} (${ex.shift}) · Hay ${ex.enr}/${ex.meta} regulares y ${ex.extraEnr}/${ex.extraLimit} adicionales. No quedan cupos.`
                  : `${ex.course} (${ex.shift}) · Hay ${ex.extraEnr} de ${ex.extraLimit} adicionales · Faltan ${ex.extraRem} adicional(es).`,
                level: ex.exhausted ? 'danger' : 'warning',
                icon: ex.exhausted ? '⛔' : '⚠️',
              });
            }
            for (const hot of almostFullList) {
              reviewQueue.push({
                id: `AI_REVIEW_HOT||${hot.course}||${hot.shift}`,
                tag: '🔥 REVISIÓN IA · ÚLTIMOS CUPOS',
                title: 'Últimos cupos disponibles',
                message: `${hot.course} (${hot.shift}) · Hay ${hot.enr} de ${hot.meta} · Faltan solo ${hot.rem} cupo(s).`,
                level: 'warning',
                icon: '🔥',
              });
            }
            for (const z of zeroCourses) {
              reviewQueue.push({
                id: `AI_REVIEW_ZERO||${z.course}`,
                tag: '📢 REVISIÓN IA · CURSO VACÍO',
                title: 'Curso sin matrículas',
                message: `«${z.course}» · Hay 0 de ${z.meta} · Faltan ${z.meta} cupo(s). ¡Prioriza ofrecerlo!`,
                level: 'info',
                icon: '📢',
              });
            }
            for (const es of emptyShiftsList) {
              reviewQueue.push({
                id: `AI_REVIEW_EMPTY_SHIFT||${es.course}||${es.shift}`,
                tag: '📍 REVISIÓN IA · TURNO VACÍO',
                title: 'Turno sin matrículas',
                message: `${es.course} (${es.shift}) · Hay 0 de ${es.meta} · Faltan ${es.rem} cupo(s). ¡Prioriza matricular en este turno!`,
                level: 'info',
                icon: '📍',
              });
            }
            for (const p of inProgressList) {
              reviewQueue.push({
                id: `AI_REVIEW_PROG||${p.course}||${p.shift}`,
                tag: '📊 REVISIÓN IA · DÓNDE MATRICULAR',
                title: 'Avance de matrícula',
                message: `${p.course} (${p.shift}) · Hay ${p.enr} de ${p.meta} · Faltan ${p.rem} cupo(s).`,
                level: 'ok',
                icon: '📊',
              });
            }

            if (reviewQueue.length) {
              const prevCursor = Number(sessionStorage.getItem('clm2027_ai_review_cursor_v1') || '0');
              const idx = prevCursor % reviewQueue.length;
              const nextAlert = reviewQueue[idx];
              sessionStorage.setItem('clm2027_ai_review_cursor_v1', String((idx + 1) % reviewQueue.length));
              sessionStorage.setItem('clm2027_last_zero_alert_ts', String(Date.now()));
              if (window.CLMNotif?.push) {
                window.CLMNotif.push({ ...nextAlert, showToast: true });
              } else {
                showMissionToast(nextAlert.title, nextAlert.message, nextAlert.icon);
              }
            }
          }
        } catch {}

        const globalPct = totalBecas > 0 ? Math.min(100, (totalEnrolled / totalBecas) * 100) : 0;
        lastAiBaseBadge =
          completedList.length +
          extraActiveList.length +
          almostFullList.length +
          emptyShiftsList.length +
          zeroCourses.length;

        lastAiState = {
          completedList,
          extraActiveList,
          almostFullList,
          emptyShiftsList,
          inProgressList,
          zeroCourses,
        };
        aiLoadedOnce = true;

        if (aiSubtitle) {
          aiSubtitle.textContent = `Revisado ${fmtTime(new Date().toISOString())} · cada 5 min`;
        }

        // Resumen global EXCLUSIVO para Dirección (SUPERADMINISTRADOR / ADMINISTRADOR)
        lastAiAdminHtml = canSeeGlobal
          ? `<div class="clm-ai-dir-tag">📊 Resumen exclusivo de Dirección</div>` +
            `<div class="clm-ai-summary">` +
              `<div><span>Avance general</span><strong>${globalPct.toFixed(1).replace('.', ',')}%</strong></div>` +
              `<div><span>Metas / Adic.</span><strong>${completedList.length} / ${totalExtraEnrolled}</strong></div>` +
              `<div><span>Vacíos (C / T)</span><strong>${zeroCourses.length} / ${emptyShiftsList.length}</strong></div>` +
            `</div>`
          : '';

        updateAiTabCounts();
        renderAiCards();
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
              clearTimeout(window.__CLM_AI_DEBOUNCE_TIMER__);
              window.__CLM_AI_DEBOUNCE_TIMER__ = setTimeout(() => {
                if (!document.hidden) runAiAnalysis(true);
              }, 5000);
            })
            .subscribe();
        } catch {}
      }

      // Revisión automática cada 5 minutos (Realtime ya refresca cuando hay nuevas matrículas)
      setInterval(() => {
        if (!document.hidden) runAiAnalysis(true);
      }, 300000);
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
