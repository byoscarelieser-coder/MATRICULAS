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
  const CHAT_LAST_READ_KEY = 'clm2027_chat_last_read_v1';
  const LOCAL_CHAT_KEY = 'clm2027_local_team_messages_v1';
  const BELL_HISTORY_KEY = 'clm2027_bell_alerts_history_v1';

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
        '<div class="clm-dock-head is-ai">' +
          '<div><strong>🤖 Asistente Inteligente CLM</strong><small>Monitoreo en tiempo real</small></div>' +
          '<div class="clm-dock-head-actions">' +
            '<button type="button" id="clmAiRefreshBtn" title="Analizar ahora">↻</button>' +
            '<button type="button" id="clmAiCloseBtn" aria-label="Cerrar asistente">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="clm-dock-body" id="clmAiBody"><p class="clm-dock-muted">Analizando cursos y metas en vivo…</p></div>' +
      '</div>' +

      '<div class="clm-dock-panel" id="clmChatPanel" hidden>' +
        '<div class="clm-dock-head is-chat">' +
          '<div><strong>💬 Chat de Coordinación</strong><small id="clmChatStatus">Equipo en línea</small></div>' +
          '<div class="clm-dock-head-actions">' +
            '<button type="button" id="clmChatClearBtn" title="Limpiar chat (Superadministrador)" hidden>🧹</button>' +
            '<button type="button" id="clmChatCloseBtn" aria-label="Cerrar chat">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="clm-chat-messages" id="clmChatMessages"><p class="clm-dock-muted">Cargando mensajes…</p></div>' +
        '<form class="clm-chat-form" id="clmChatForm">' +
          '<input type="text" id="clmChatInput" maxlength="500" autocomplete="off" placeholder="Escribe un mensaje al equipo…" />' +
          '<button type="submit" id="clmChatSendBtn" aria-label="Enviar">➤</button>' +
        '</form>' +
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
    const chatInput = document.getElementById('clmChatInput');
    const chatForm = document.getElementById('clmChatForm');
    const chatClearBtn = document.getElementById('clmChatClearBtn');

    let ctx = null;
    let chatMessages = [];
    let unreadChat = 0;
    let realtimeBound = false;

    function togglePanel(which) {
      if (which === 'ai') {
        const next = aiPanel.hidden;
        chatPanel.hidden = true;
        aiPanel.hidden = !next;
        if (next) runAiAnalysis(false);
      } else {
        const next = chatPanel.hidden;
        aiPanel.hidden = true;
        chatPanel.hidden = !next;
        if (next) {
          unreadChat = 0;
          updateChatBadge();
          if (chatMessages.length) {
            writeJson(CHAT_LAST_READ_KEY, chatMessages[chatMessages.length - 1].created_at);
          }
          scrollChatBottom();
          chatInput?.focus();
        }
      }
    }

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
        const celebrated = readJson(CELEBRATED_KEY, {});
        let celChanged = false;
        for (const done of completedList) {
          if (!celebrated[done.id]) {
            celebrated[done.id] = new Date().toISOString();
            celChanged = true;
            if (celebrateNew) {
              showMissionToast(
                '🏆 ¡Misión cumplida!',
                `${done.course} (${done.shift}) alcanzó el 100% de su meta (${done.enr}/${done.meta}). ¡Excelente trabajo equipo!`
              );
              const hist = readJson(BELL_HISTORY_KEY, []);
              const bellId = `MISSION||${done.id}`;
              if (!hist.some(h => h.id === bellId)) {
                hist.unshift({
                  id: bellId,
                  kind: 'welcome',
                  title: `🏆 ¡Misión cumplida! · ${done.course}`,
                  message: `Turno ${done.shift} completó el 100% de su meta (${done.enr}/${done.meta}).`,
                  at: new Date().toISOString(),
                });
                writeJson(BELL_HISTORY_KEY, hist.slice(0, 30));
              }
            }
          }
        }
        if (celChanged) writeJson(CELEBRATED_KEY, celebrated);

        const globalPct = totalBecas > 0 ? Math.min(100, (totalEnrolled / totalBecas) * 100) : 0;
        const badgeNum = completedList.length || almostFullList.length;
        if (aiBadge) {
          aiBadge.textContent = String(badgeNum);
          aiBadge.hidden = badgeNum === 0;
        }

        if (aiBody) {
          const missionHtml = completedList.length
            ? completedList.slice(0, 6).map(d =>
                `<li class="clm-ai-item is-win"><strong>🏆 ${esc(d.course)}</strong><span>${esc(d.shift)} · ¡Misión cumplida! (${d.enr}/${d.meta})</span></li>`
              ).join('')
            : '<li class="clm-ai-empty">Aún ningún turno ha llegado al 100%. ¡Vamos con todo!</li>';

          const almostHtml = almostFullList.length
            ? almostFullList.slice(0, 5).map(a =>
                `<li class="clm-ai-item is-hot"><strong>🔥 ${esc(a.course)}</strong><span>${esc(a.shift)} · Faltan solo ${a.rem} cupo(s) (${a.enr}/${a.meta})</span></li>`
              ).join('')
            : '<li class="clm-ai-empty">Sin cursos en últimos 3 cupos por el momento.</li>';

          const zeroHtml = zeroCourses.length
            ? `<p class="clm-ai-tip">📢 Hay <strong>${zeroCourses.length}</strong> curso(s) con becas activas y <strong>0 matrículas</strong>. Prioriza ofrecer:</p>` +
              `<ul class="clm-ai-list">${zeroCourses.slice(0, 6).map(z =>
                `<li class="clm-ai-item is-zero"><strong>${esc(z.course)}</strong><span>${esc(z.sector)} · ${z.becas} becas disponibles</span></li>`
              ).join('')}</ul>`
            : '<p class="clm-ai-tip">✅ ¡Excelente! Todos los cursos con becas activas ya tienen al menos 1 matrícula.</p>';

          aiBody.innerHTML =
            `<div class="clm-ai-summary">` +
              `<div><span>Avance general</span><strong>${globalPct.toFixed(1).replace('.', ',')}%</strong></div>` +
              `<div><span>Metas cumplidas</span><strong>${completedList.length}</strong></div>` +
              `<div><span>En 0 matrículas</span><strong>${zeroCourses.length}</strong></div>` +
            `</div>` +
            `<h4 class="clm-ai-heading">🏆 Misión cumplida (100%)</h4><ul class="clm-ai-list">${missionHtml}</ul>` +
            `<h4 class="clm-ai-heading">🔥 A punto de completarse</h4><ul class="clm-ai-list">${almostHtml}</ul>` +
            `<h4 class="clm-ai-heading">📢 Atención: cursos sin matrículas</h4>${zeroHtml}`;
        }
      } catch {}
    }

    // ======================================================================
    // 2. CHAT DE COORDINACIÓN DEL EQUIPO (SUPABASE REALTIME)
    // ======================================================================
    function updateChatBadge() {
      if (!chatBadge) return;
      chatBadge.textContent = String(unreadChat);
      chatBadge.hidden = unreadChat <= 0;
    }

    function scrollChatBottom() {
      if (chatMessagesEl) chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    }

    function renderChat() {
      if (!chatMessagesEl) return;
      if (!chatMessages.length) {
        chatMessagesEl.innerHTML = '<p class="clm-dock-muted">Sin mensajes todavía. Escribe para coordinar con tus compañeros en tiempo real.</p>';
        return;
      }
      const myId = ctx?.user?.id || '';
      chatMessagesEl.innerHTML = chatMessages.map(m => {
        const mine = m.sender_id === myId;
        return (
          `<div class="clm-chat-msg ${mine ? 'is-mine' : ''}">` +
            `<div class="clm-chat-meta"><strong>${esc(m.sender_name)}</strong><span>${esc(m.sender_role)} · ${fmtTime(m.created_at)}</span></div>` +
            `<p>${esc(m.message)}</p>` +
          `</div>`
        );
      }).join('');
      scrollChatBottom();
    }

    async function loadChatMessages() {
      if (ctx?.mode === 'supabase' && ctx.sb) {
        const { data, error } = await ctx.sb
          .from('team_messages')
          .select('id,sender_id,sender_name,sender_role,message,created_at')
          .order('created_at', { ascending: false })
          .limit(60);
        if (!error && Array.isArray(data)) {
          chatMessages = data.reverse();
        }
      } else {
        chatMessages = readJson(LOCAL_CHAT_KEY, []);
      }

      const lastRead = readJson(CHAT_LAST_READ_KEY, '');
      const myId = ctx?.user?.id || '';
      if (chatPanel.hidden && lastRead) {
        unreadChat = chatMessages.filter(m => m.sender_id !== myId && m.created_at > lastRead).length;
      } else if (chatPanel.hidden && !lastRead) {
        unreadChat = 0;
        if (chatMessages.length) writeJson(CHAT_LAST_READ_KEY, chatMessages[chatMessages.length - 1].created_at);
      }
      updateChatBadge();
      renderChat();
    }

    chatForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ctx?.user) return;
      const text = (chatInput?.value || '').trim();
      if (!text) return;
      chatInput.value = '';

      if (ctx.mode === 'supabase' && ctx.sb) {
        const { error } = await ctx.sb.from('team_messages').insert({
          sender_id: ctx.user.id,
          sender_name: ctx.user.full_name,
          sender_role: ctx.user.role,
          message: text,
        });
        if (error) {
          chatInput.value = text;
          window.alert('No se pudo enviar el mensaje. Verifique su conexión.');
        }
      } else {
        const msg = {
          id: `loc-${Date.now()}`,
          sender_id: ctx.user.id,
          sender_name: ctx.user.full_name,
          sender_role: ctx.user.role,
          message: text,
          created_at: new Date().toISOString(),
        };
        chatMessages.push(msg);
        writeJson(LOCAL_CHAT_KEY, chatMessages.slice(-60));
        renderChat();
      }
    });

    chatClearBtn?.addEventListener('click', async () => {
      if (ctx?.user?.role !== 'SUPERADMINISTRADOR') return;
      if (!window.confirm('¿Limpiar todos los mensajes del Chat de Coordinación para todo el equipo?')) return;
      if (ctx.mode === 'supabase' && ctx.sb) {
        await ctx.sb.from('team_messages').delete().not('id', 'is', null);
      } else {
        writeJson(LOCAL_CHAT_KEY, []);
      }
      chatMessages = [];
      unreadChat = 0;
      updateChatBadge();
      renderChat();
    });

    async function boot() {
      ctx = await resolveCurrentUser();
      if (!ctx?.user) {
        dock.hidden = true;
        return;
      }
      dock.hidden = false;
      if (chatClearBtn) chatClearBtn.hidden = ctx.user.role !== 'SUPERADMINISTRADOR';

      await Promise.all([loadChatMessages(), runAiAnalysis(false)]);

      if (ctx.mode === 'supabase' && ctx.sb && !realtimeBound) {
        realtimeBound = true;
        try {
          ctx.sb
            .channel('clm2027-team-chat-and-ai')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_messages' }, (payload) => {
              const row = payload.new;
              if (!row || chatMessages.some(m => m.id === row.id)) return;
              chatMessages.push(row);
              chatMessages = chatMessages.slice(-60);
              renderChat();
              if (chatPanel.hidden && row.sender_id !== ctx.user.id) {
                unreadChat += 1;
                updateChatBadge();
              } else if (!chatPanel.hidden) {
                writeJson(CHAT_LAST_READ_KEY, row.created_at);
              }
            })
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'team_messages' }, () => {
              loadChatMessages();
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
