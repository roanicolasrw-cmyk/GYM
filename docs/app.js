import { GYM_CONFIG } from './firebase-config.js';
import {
  formatLocalDate,
  generateRecurringDates,
  getHoursForDate,
  getTodayLocalStr,
  initDataService,
  makeSlotId,
  parseLocalDate,
} from './data-service.js';

// ============================================================================
// Estado de la aplicación
// ============================================================================

const state = {
  service: null,
  user: null,
  authMode: 'login', // 'login' | 'register'
  activeTab: 'slots', // 'slots' | 'my-bookings' | 'admin'
  selectedDate: getInitialSelectedDate(),
  selectedPeriod: 'all', // 'all' | 'morning' | 'afternoon' | 'evening'
  daySlots: {}, // { [hour]: slotObj }
  prevDayCounts: null,
  justFreedHours: {},
  myRecentCancels: {},
  watchedSlots: new Set(),
  myBookings: [],
  allUsers: {},
  busySlots: new Set(),
  adminModalHour: null,
  recurringHour: null,
  recurringWeekdays: new Set([1, 3, 5]),
  recurringDaysCount: 7,
  todayReminderNotifiedKey: null,
  pendingConfirmAction: null,
  deferredInstallPrompt: null,
};

let unsubDaySlots = null;
let unsubMyBookings = null;
let unsubUsers = null;

// ============================================================================
// Helpers UI & formato
// ============================================================================

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitialSelectedDate() {
  const now = new Date();
  const todayStr = formatLocalDate(now);
  const todayHours = getHoursForDate(todayStr);
  const hasFutureSlotToday = todayHours.some((h) => h + 1 > now.getHours());
  if (todayHours.length > 0 && hasFutureSlotToday) {
    return todayStr;
  }
  for (let i = 1; i < GYM_CONFIG.maxDaysAhead; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const str = formatLocalDate(d);
    if (getHoursForDate(str).length > 0) return str;
  }
  return todayStr;
}

function formatLongDate(dateStr) {
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function formatShortDate(dateStr) {
  const today = getTodayLocalStr();
  if (dateStr === today) return 'Hoy';
  const d = parseLocalDate(dateStr);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (dateStr === formatLocalDate(tomorrow)) return 'Mañana';
  return d.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function formatHourRange(hour) {
  const start = `${String(hour).padStart(2, '0')}:00`;
  const end = `${String(hour + 1).padStart(2, '0')}:00`;
  return { start, end };
}

function formatScheduleSummary() {
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const entries = Object.entries(GYM_CONFIG.schedule || {}).map(
    ([d, s]) => `${dayNames[Number(d)]} ${s.start}–${s.end} hs`
  );
  return entries.length ? entries.join(' · ') : 'Consultá los días disponibles.';
}

function getHourPeriod(hour) {
  if (hour < 13) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function getSlotTimePhase(dateStr, hour) {
  const now = new Date();
  const todayStr = formatLocalDate(now);
  if (dateStr < todayStr) return 'past';
  if (dateStr > todayStr) return 'future';
  const currentHour = now.getHours();
  if (currentHour >= hour + 1) return 'past';
  if (currentHour === hour) return 'ongoing';
  return 'future';
}

function playFreeSpotChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore audio restrictions
  }
}

function showToast(message, { type = 'info', duration = 3800, actionLabel, onAction } = {}) {
  const stack = $('toast-stack');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;

  const span = document.createElement('span');
  span.textContent = message;
  el.appendChild(span);

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.className = 'toast-action';
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.onclick = () => {
      el.remove();
      onAction();
    };
    el.appendChild(btn);
  }

  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duration);
}

function applyBranding() {
  document.title = `${GYM_CONFIG.tagline} · ${GYM_CONFIG.brandName}`;
  $('auth-brand-name').textContent = GYM_CONFIG.brandName;
  $('auth-brand-subtitle').textContent = GYM_CONFIG.subtitle;
  $('topbar-brand-name').textContent = GYM_CONFIG.brandName;
  $('topbar-role-tag').textContent = GYM_CONFIG.adminRoleLabel || 'ADMIN';
  $('capacity-meta').textContent = `Cupo máx. ${GYM_CONFIG.defaultCapacity}`;
  const adminLabel = GYM_CONFIG.adminTabLabel || 'Panel';
  $('nav-admin-label').textContent = adminLabel;
  $('admin-panel-title').textContent = `${adminLabel} de gestión`;
  if (GYM_CONFIG.logoUrl) {
    $('auth-logo-img').src = GYM_CONFIG.logoUrl;
    $('topbar-logo-img').src = GYM_CONFIG.logoUrl;
  }
}

// ============================================================================
// Autenticación
// ============================================================================

function activateAdminLoginPrompt() {
  setAuthMode('login');
  $('input-phone').value = 'admin';
  $('input-pin').value = '';
  $('auth-submit-btn').textContent = 'Ingresar al Panel Admin';
  $('auth-error').classList.add('hidden');
  setTimeout(() => $('input-pin').focus(), 40);
}

function setAuthMode(mode) {
  state.authMode = mode;
  const isRegister = mode === 'register';
  $('tab-login').classList.toggle('active', !isRegister);
  $('tab-register').classList.toggle('active', isRegister);
  $('tab-login').setAttribute('aria-selected', String(!isRegister));
  $('tab-register').setAttribute('aria-selected', String(isRegister));
  $('field-name').classList.toggle('hidden', !isRegister);
  $('auth-submit-btn').textContent = isRegister ? 'Crear cuenta y reservar' : 'Ingresar a reservar';
  $('auth-error').classList.add('hidden');
}

function showAuthError(msg) {
  const el = $('auth-error');
  el.textContent = msg;
  el.classList.remove('hidden');
}

async function handleAuthSubmit(ev) {
  ev.preventDefault();
  $('auth-error').classList.add('hidden');

  const btn = $('auth-submit-btn');
  const name = $('input-name').value;
  const phone = $('input-phone').value;
  const pin = $('input-pin').value;

  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = 'Ingresando...';

  try {
    if (state.authMode === 'register') {
      await state.service.register({ name, phone, pin });
      showToast('¡Cuenta creada! Elegí tu horario.', { type: 'success' });
    } else {
      await state.service.login({ phone, pin });
      showToast('¡Bienvenido!', { type: 'success' });
    }
    $('input-pin').value = '';
  } catch (err) {
    showAuthError(err.message || 'No se pudo iniciar sesión.');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// ============================================================================
// Suscripciones en tiempo real
// ============================================================================

function clearUserSubscriptions() {
  if (unsubDaySlots) unsubDaySlots();
  if (unsubMyBookings) unsubMyBookings();
  if (unsubUsers) unsubUsers();
  unsubDaySlots = null;
  unsubMyBookings = null;
  unsubUsers = null;
}

function subscribeSelectedDate() {
  if (unsubDaySlots) unsubDaySlots();
  state.prevDayCounts = null;
  state.daySlots = {};

  const targetDate = state.selectedDate;
  unsubDaySlots = state.service.subscribeDaySlots(
    targetDate,
    (slotsMap) => {
      if (targetDate !== state.selectedDate) return;

      const newCounts = {};
      const hours = getHoursForDate(targetDate);
      hours.forEach((h) => {
        const s = slotsMap[h];
        newCounts[h] = s ? Object.keys(s.attendees || {}).length : 0;
      });

      // Detectar bajas en tiempo real y avisar al instante
      if (state.prevDayCounts) {
        hours.forEach((h) => {
          const prev = state.prevDayCounts[h] ?? 0;
          const curr = newCounts[h] ?? 0;
          const slot = slotsMap[h];
          const isMeBooked = Boolean(slot?.attendees?.[state.user?.uid]);
          const slotId = makeSlotId(targetDate, h);

          const cancelledByMe = (state.myRecentCancels[slotId] || 0) > Date.now();
          if (curr < prev && !isMeBooked && !cancelledByMe) {
            state.justFreedHours[h] = Date.now() + 12000;
            const cap = slot?.capacity || GYM_CONFIG.defaultCapacity;
            const free = Math.max(0, cap - curr);
            const { start } = formatHourRange(h);

            if (state.watchedSlots.has(slotId)) {
              state.watchedSlots.delete(slotId);
              playFreeSpotChime();
              if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(`¡Se liberó un lugar en ${GYM_CONFIG.brandName}!`, {
                  body: `Turno ${start} (${formatShortDate(targetDate)}) ahora tiene ${free} lugar(es) libre(s).`,
                  icon: GYM_CONFIG.logoUrl || 'nina-logo.png',
                });
              }
              showToast(`🔔 ¡Se liberó lugar a las ${start}! (${curr}/${cap})`, {
                type: 'freed',
                duration: 8000,
                actionLabel: 'Reservar',
                onAction: () => handleBookSlot(targetDate, h),
              });
            } else {
              showToast(`⚡ ¡Se liberó 1 lugar a las ${start}! (${free} disp.)`, {
                type: 'freed',
                duration: 5000,
              });
            }
          }
        });
      }

      state.prevDayCounts = newCounts;
      state.daySlots = slotsMap;
      renderSlots();
      if (state.user?.role === 'admin') {
        renderAdminView();
        if (state.adminModalHour !== null) {
          renderAdminSlotModal(state.adminModalHour);
        }
      }
    },
    (err) => {
      showToast(`Error de sincronización: ${err.message}`, { type: 'error' });
    }
  );
}

function handleUserAuthenticated(user) {
  const prevUid = state.user?.uid || null;
  state.user = user;
  clearUserSubscriptions();

  if (!user) {
    $('app-shell').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
    $('demo-auth-box').classList.toggle('hidden', state.service.mode !== 'demo');
    return;
  }

  $('auth-screen').classList.add('hidden');
  $('app-shell').classList.remove('hidden');

  const firstName = String(user.name || 'Socio').trim().split(/\s+/)[0];
  $('topbar-user-name').textContent = firstName;
  const isAdmin = user.role === 'admin';
  $('topbar-role-tag').classList.toggle('hidden', !isAdmin);
  $('nav-admin').classList.toggle('hidden', !isAdmin);

  if (!isAdmin && state.activeTab === 'admin') {
    switchTab('slots');
  } else if (isAdmin && prevUid !== user.uid) {
    // Al iniciar sesión como admin, ir directo al Panel de gestión
    switchTab('admin');
  }

  unsubMyBookings = state.service.subscribeMyBookings(user.uid, (list) => {
    state.myBookings = list;
    renderMyBookings();
    renderDateNavs();
  });

  if (isAdmin) {
    unsubUsers = state.service.subscribeAllUsers((usersMap) => {
      state.allUsers = usersMap;
      if (state.adminModalHour !== null) {
        renderAdminSlotModal(state.adminModalHour);
      }
    });
  }

  renderDateNavs();
  subscribeSelectedDate();
}

// ============================================================================
// Navegación de pestañas, fechas y filtro de franja horaria
// ============================================================================

function switchTab(tab) {
  state.activeTab = tab;
  $('view-slots').classList.toggle('hidden', tab !== 'slots');
  $('view-my-bookings').classList.toggle('hidden', tab !== 'my-bookings');
  $('view-admin').classList.toggle('hidden', tab !== 'admin');

  $('nav-slots').classList.toggle('active', tab === 'slots');
  $('nav-my-bookings').classList.toggle('active', tab === 'my-bookings');
  $('nav-admin').classList.toggle('active', tab === 'admin');

  updateNextBookingBar();

  if (tab === 'admin') {
    renderDateNavs();
    renderAdminView();
  }
}

function selectDate(dateStr) {
  if (state.selectedDate === dateStr) return;
  state.selectedDate = dateStr;
  state.justFreedHours = {};
  state.selectedPeriod = 'all';
  updatePeriodTabsUI();
  renderDateNavs();
  subscribeSelectedDate();
}

function setPeriod(period) {
  state.selectedPeriod = period;
  updatePeriodTabsUI();
  renderSlots();
}

function updatePeriodTabsUI() {
  const hours = getHoursForDate(state.selectedDate);
  const hasMorning = hours.some((h) => getHourPeriod(h) === 'morning');
  const hasAfternoon = hours.some((h) => getHourPeriod(h) === 'afternoon');
  const hasEvening = hours.some((h) => getHourPeriod(h) === 'evening');

  const tabsEl = $('period-tabs');
  tabsEl.classList.toggle('hidden', hours.length <= 5);

  tabsEl.querySelectorAll('.period-chip').forEach((chip) => {
    const p = chip.dataset.period;
    const available =
      p === 'all' ||
      (p === 'morning' && hasMorning) ||
      (p === 'afternoon' && hasAfternoon) ||
      (p === 'evening' && hasEvening);
    chip.classList.toggle('hidden', !available);
    chip.classList.toggle('active', p === state.selectedPeriod);
  });
}

function renderDateNavs() {
  const bookedDates = new Set(state.myBookings.map((b) => b.date));
  const label = formatLongDate(state.selectedDate);
  $('selected-date-label').textContent = label;
  $('admin-date-label').textContent = label;

  const containers = [$('date-nav'), $('admin-date-nav')];
  const now = new Date();

  containers.forEach((container) => {
    container.innerHTML = '';
    for (let i = 0; i < GYM_CONFIG.maxDaysAhead; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dateStr = formatLocalDate(d);
      const isOpen = getHoursForDate(dateStr).length > 0;
      const isActive = dateStr === state.selectedDate;
      const hasMyBooking = bookedDates.has(dateStr);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `date-pill${isActive ? ' active' : ''}${!isOpen ? ' closed-day' : ''}`;
      btn.setAttribute('aria-selected', String(isActive));

      const dayLabel =
        i === 0 ? 'HOY' : d.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '');
      btn.innerHTML = `
        <div class="day-name">${escapeHtml(dayLabel)}</div>
        <div class="day-num">${d.getDate()}</div>
        ${hasMyBooking ? '<div class="day-dot" title="Tenés un turno"></div>' : '<div style="height: 8px;"></div>'}
      `;
      btn.onclick = () => selectDate(dateStr);
      container.appendChild(btn);
    }
  });

  updatePeriodTabsUI();
}

// ============================================================================
// Render: Grilla de Turnos (Mobile-First)
// ============================================================================

function renderSlots() {
  const container = $('slots-grid');
  const allHours = getHoursForDate(state.selectedDate);

  if (allHours.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Sin turnos programados este día</h3>
        <p>Horarios habituales: ${escapeHtml(formatScheduleSummary())}.</p>
        <button id="btn-jump-next-open" class="btn-ghost" type="button">Ir al próximo día disponible</button>
      </div>
    `;
    const jumpBtn = $('btn-jump-next-open');
    if (jumpBtn) {
      jumpBtn.onclick = () => {
        const now = new Date();
        for (let i = 0; i < GYM_CONFIG.maxDaysAhead; i++) {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
          const str = formatLocalDate(d);
          if (str > state.selectedDate && getHoursForDate(str).length > 0) {
            selectDate(str);
            return;
          }
        }
      };
    }
    return;
  }

  // Ocultar turnos pasados de hoy automáticamente (salvo si el usuario tiene reserva o todos pasaron)
  const filteredByPeriod = allHours.filter(
    (h) => state.selectedPeriod === 'all' || getHourPeriod(h) === state.selectedPeriod
  );

  const upcomingOrBooked = filteredByPeriod.filter((h) => {
    const phase = getSlotTimePhase(state.selectedDate, h);
    const slot = state.daySlots[h];
    const isBooked = Boolean(slot?.attendees?.[state.user?.uid]);
    return phase !== 'past' || isBooked;
  });

  const hoursToRender = upcomingOrBooked.length > 0 ? upcomingOrBooked : filteredByPeriod;
  const nowTs = Date.now();
  container.innerHTML = '';

  if (hoursToRender.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No hay horarios en esta franja</h3>
        <p>Probá tocando "Todos" para ver todos los turnos del día.</p>
      </div>
    `;
    return;
  }

  hoursToRender.forEach((hour) => {
    const slot = state.daySlots[hour] || {
      slotId: makeSlotId(state.selectedDate, hour),
      date: state.selectedDate,
      hour,
      capacity: GYM_CONFIG.defaultCapacity,
      closed: false,
      attendees: {},
      attendeeIds: [],
    };

    const count = Object.keys(slot.attendees || {}).length;
    const capacity = Number(slot.capacity || GYM_CONFIG.defaultCapacity);
    const remaining = Math.max(0, capacity - count);
    const perc = Math.min(100, Math.round((count / capacity) * 100));

    const isBooked = Boolean(slot.attendees?.[state.user?.uid]);
    const phase = getSlotTimePhase(state.selectedDate, hour);
    const isPast = phase === 'past';
    const isClosed = Boolean(slot.closed);
    const isFull = count >= capacity;
    const isJustFreed =
      !isBooked && !isFull && !isClosed && !isPast && (state.justFreedHours[hour] || 0) > nowTs;
    const isBusy = state.busySlots.has(slot.slotId);
    const isWatching = state.watchedSlots.has(slot.slotId);

    const { start, end } = formatHourRange(hour);

    let barColor = 'var(--success)';
    if (isBooked) barColor = 'var(--cyan)';
    else if (isFull) barColor = 'var(--danger)';
    else if (perc >= 75) barColor = 'var(--warning)';

    let badgeHtml = `<span class="status-badge badge-open">${remaining} ${remaining === 1 ? 'lugar' : 'lugares'}</span>`;
    if (isClosed) {
      badgeHtml = `<span class="status-badge badge-muted">Cerrado</span>`;
    } else if (isPast) {
      badgeHtml = `<span class="status-badge badge-muted">Finalizado</span>`;
    } else if (isBooked) {
      badgeHtml = `<span class="status-badge badge-booked">✓ Tu turno</span>`;
    } else if (isJustFreed) {
      badgeHtml = `<span class="status-badge badge-freed">⚡ ¡Se liberó!</span>`;
    } else if (isFull) {
      badgeHtml = `<span class="status-badge badge-full">Completo</span>`;
    } else if (remaining <= 3) {
      badgeHtml = `<span class="status-badge badge-low">¡Últimos ${remaining}!</span>`;
    }

    const card = document.createElement('article');
    card.className = [
      'slot-card',
      isBooked ? 'is-booked' : '',
      isJustFreed ? 'just-freed' : '',
      isPast ? 'is-past' : '',
      isClosed ? 'is-closed' : '',
    ]
      .filter(Boolean)
      .join(' ');

    card.innerHTML = `
      <div class="slot-head">
        <div class="slot-time-block">
          <span class="slot-time">${start}</span>
          <span class="slot-range">${phase === 'ongoing' ? 'En curso' : `a ${end} hs`}</span>
        </div>
        <div class="slot-right-meta">
          <span class="slot-fraction">${count}/${capacity}</span>
          ${badgeHtml}
        </div>
      </div>

      <div class="progress-track">
        <div class="progress-fill" style="width: ${perc}%; background: ${barColor};"></div>
      </div>

      <div class="slot-actions"></div>
    `;

    const actionsEl = card.querySelector('.slot-actions');

    if (isClosed || isPast) {
      const disabledBtn = document.createElement('button');
      disabledBtn.type = 'button';
      disabledBtn.className = 'btn-ghost';
      disabledBtn.style.width = '100%';
      disabledBtn.disabled = true;
      disabledBtn.textContent = isClosed ? 'Turno suspendido' : 'Turno finalizado';
      actionsEl.appendChild(disabledBtn);
    } else if (isBooked) {
      const row = document.createElement('div');
      row.className = 'booked-row';
      row.innerHTML = `<span class="booked-confirm-text">✓ Lugar confirmado</span>`;
      const rightBtns = document.createElement('div');
      rightBtns.style.display = 'flex';
      rightBtns.style.gap = '6px';

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'btn-pin-compact';
      pinBtn.textContent = '📌 Fijar';
      pinBtn.title = 'Fijar este horario para la semana o el mes';
      pinBtn.onclick = () => openRecurringModal(hour);

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn-cancel-compact';
      cancelBtn.disabled = isBusy;
      cancelBtn.textContent = isBusy ? 'Liberando...' : 'Bajarme';
      cancelBtn.onclick = () => askCancelConfirmation(state.selectedDate, hour);

      rightBtns.appendChild(pinBtn);
      rightBtns.appendChild(cancelBtn);
      row.appendChild(rightBtns);
      actionsEl.appendChild(row);
    } else if (isFull) {
      const watchBtn = document.createElement('button');
      watchBtn.type = 'button';
      watchBtn.className = `btn-watch${isWatching ? ' watching' : ''}`;
      watchBtn.textContent = isWatching
        ? '🔔 Alerta activa · Te avisamos si alguien se baja'
        : '🔔 Avisarme si se libera un lugar';
      watchBtn.onclick = () => toggleWatchSlot(slot.slotId, start);
      actionsEl.appendChild(watchBtn);
    } else {
      const split = document.createElement('div');
      split.className = 'slot-actions-split';

      const bookBtn = document.createElement('button');
      bookBtn.type = 'button';
      bookBtn.className = `btn-primary${isJustFreed ? ' btn-cyan' : ''}`;
      bookBtn.disabled = isBusy;
      bookBtn.textContent = isBusy
        ? 'Reservando...'
        : isJustFreed
        ? '¡Reservar lugar liberado!'
        : 'Reservar lugar';
      bookBtn.onclick = () => handleBookSlot(state.selectedDate, hour);

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'btn-pin-slot';
      pinBtn.disabled = isBusy;
      pinBtn.textContent = '📌 Fijar';
      pinBtn.title = 'Fijar este turno por semana o mes';
      pinBtn.onclick = () => openRecurringModal(hour);

      split.appendChild(bookBtn);
      split.appendChild(pinBtn);
      actionsEl.appendChild(split);
    }

    container.appendChild(card);
  });
}

// ============================================================================
// Acciones de Reserva, Baja y Alerta de Cupo Liberado
// ============================================================================

async function handleBookSlot(date, hour) {
  if (!state.user) return;
  const slotId = makeSlotId(date, hour);
  if (state.busySlots.has(slotId)) return;

  state.busySlots.add(slotId);
  renderSlots();

  try {
    await state.service.bookSlot({ date, hour, user: state.user });
    const { start } = formatHourRange(hour);
    showToast(`✓ ¡Reservado! ${formatShortDate(date)} a las ${start} hs`, {
      type: 'success',
    });
  } catch (err) {
    showToast(err.message || 'No se pudo completar la reserva.', { type: 'error' });
  } finally {
    state.busySlots.delete(slotId);
    renderSlots();
  }
}

function askCancelConfirmation(date, hour) {
  const { start } = formatHourRange(hour);
  const isToday = date === getTodayLocalStr();
  const hasMoreBookings = getUpcomingBookings().length > 1;
  $('confirm-title').textContent = isToday
    ? `¿Liberar solo tu turno de hoy (${start})?`
    : `¿Bajarte solo del ${formatShortDate(date)} (${start})?`;
  $('confirm-text').textContent = hasMoreBookings
    ? `Solo se cancela el turno del ${formatLongDate(date)}. Tus demás días reservados o fijos siguen intactos y este lugar se libera al instante.`
    : `${formatLongDate(date)}. Apenas confirmes, tu lugar quedará libre en el momento para que otra persona pueda entrenar.`;
  $('confirm-ok-btn').textContent = isToday ? 'Sí, liberar hoy' : 'Sí, bajarme';
  state.pendingConfirmAction = async () => {
    const slotId = makeSlotId(date, hour);
    state.myRecentCancels[slotId] = Date.now() + 5000;
    state.busySlots.add(slotId);
    renderSlots();
    try {
      await state.service.cancelSlot({ date, hour, uid: state.user.uid });
      showToast(
        isToday
          ? `Liberaste tu lugar de hoy (${start}). ¡Gracias por avisar!`
          : `Te bajaste de las ${start}. ¡Cupo liberado en el momento!`,
        { type: 'info' }
      );
    } catch (err) {
      showToast(err.message || 'No se pudo cancelar la reserva.', { type: 'error' });
    } finally {
      state.busySlots.delete(slotId);
      renderSlots();
    }
  };
  $('confirm-modal').classList.remove('hidden');
}

// ============================================================================
// Fijar turno habitual (Semana / Mes) & Recordatorio .ics
// ============================================================================

function downloadCalendarReminder(dateStr, hour) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const pad = (n) => String(n).padStart(2, '0');
  const startStr = `${y}${pad(m)}${pad(d)}T${pad(hour)}0000`;
  const endStr = `${y}${pad(m)}${pad(d)}T${pad(hour + 1)}0000`;
  const uid = `nina-${dateStr}-${hour}@nina.app`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nina App//Turnos//ES',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:🔥 ¡Hoy se entrena! (${GYM_CONFIG.brandName})`,
    `DESCRIPTION:Turno reservado en ${GYM_CONFIG.brandName}. Si surge un inconveniente, entrá a la app para liberar tu lugar al instante.`,
    'BEGIN:VALARM',
    'TRIGGER:-PT60M',
    'ACTION:DISPLAY',
    'DESCRIPTION:¡En 1 hora se entrena! Si no podés ir, liberá tu lugar desde Nina App.',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `entrenamiento-${dateStr}-${pad(hour)}h.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('📅 Recordatorio listo para guardar en tu calendario (avisa 1 h antes).', {
    type: 'success',
  });
}

function getRecurringPreviewDates() {
  if (state.recurringHour === null) return [];
  const rawDates = generateRecurringDates({
    weekdays: [...state.recurringWeekdays],
    daysCount: state.recurringDaysCount,
    startDateStr: getTodayLocalStr(),
  });
  return rawDates.filter((d) => {
    const hours = getHoursForDate(d);
    if (!hours.includes(state.recurringHour)) return false;
    return getSlotTimePhase(d, state.recurringHour) !== 'past';
  });
}

function renderRecurringModalUI() {
  const hour = state.recurringHour;
  if (hour === null) return;
  const { start, end } = formatHourRange(hour);
  $('recurring-subtitle').textContent = `Horario fijo: ${start} a ${end} hs`;

  $('recurring-weekdays').querySelectorAll('.weekday-btn').forEach((btn) => {
    const day = Number(btn.dataset.day);
    const sched = GYM_CONFIG.schedule[day];
    const hourOpenOnDay = Boolean(sched && hour >= sched.start && hour < sched.end);
    btn.disabled = !hourOpenOnDay;
    if (!hourOpenOnDay) state.recurringWeekdays.delete(day);
    btn.classList.toggle('selected', state.recurringWeekdays.has(day));
  });

  $('dur-week').classList.toggle('active', state.recurringDaysCount === 7);
  $('dur-month').classList.toggle('active', state.recurringDaysCount === 30);

  const dates = getRecurringPreviewDates();
  const confirmBtn = $('btn-confirm-recurring');
  confirmBtn.disabled = dates.length === 0;

  if (dates.length === 0) {
    $('recurring-preview').innerHTML = 'Seleccioná al menos un día habilitado para fijar tu horario.';
    confirmBtn.textContent = 'Elegí tus días';
    return;
  }

  const first = formatShortDate(dates[0]);
  const last = formatShortDate(dates[dates.length - 1]);
  $('recurring-preview').innerHTML = `
    Se fijarán <strong>${dates.length} ${dates.length === 1 ? 'turno' : 'turnos'}</strong> a las <strong>${start} hs</strong> (${escapeHtml(first)} al ${escapeHtml(last)}).
    <br><span style="font-size: 0.78rem;">Si un día te surge un inconveniente, te bajás <strong>solo de ese día</strong> en 1 toque.</span>
  `;
  confirmBtn.textContent = `📌 Fijar ${dates.length} ${dates.length === 1 ? 'turno' : 'turnos'}`;
}

function openRecurringModal(hour) {
  state.recurringHour = hour;
  const currentDay = parseLocalDate(state.selectedDate).getDay();
  state.recurringWeekdays = new Set(currentDay >= 1 && currentDay <= 6 ? [currentDay] : [1, 3, 5]);
  state.recurringDaysCount = 30; // Default mes para mostrar valor inmediato
  renderRecurringModalUI();
  $('recurring-modal').classList.remove('hidden');
}

function closeRecurringModal() {
  state.recurringHour = null;
  $('recurring-modal').classList.add('hidden');
}

async function confirmRecurringBooking() {
  if (!state.user || state.recurringHour === null) return;
  const dates = getRecurringPreviewDates();
  if (dates.length === 0) return;

  const btn = $('btn-confirm-recurring');
  btn.disabled = true;
  btn.textContent = 'Fijando turnos...';

  const hour = state.recurringHour;
  try {
    const res = await state.service.bookMultipleSlots({
      dates,
      hour,
      user: state.user,
    });
    closeRecurringModal();
    const { start } = formatHourRange(hour);
    const parts = [];
    if (res.booked.length > 0) {
      parts.push(`📌 Fijaste ${res.booked.length} ${res.booked.length === 1 ? 'turno' : 'turnos'} a las ${start} hs`);
    }
    if (res.alreadyBooked.length > 0) {
      parts.push(`${res.alreadyBooked.length} ya reservados`);
    }
    if (res.failed.length > 0) {
      parts.push(`${res.failed.length} sin cupo`);
    }
    showToast(parts.join(' · ') || 'No se agregaron turnos nuevos.', {
      type: res.booked.length > 0 ? 'success' : 'info',
      duration: 5500,
    });
  } catch (err) {
    showToast(err.message || 'No se pudieron fijar los turnos.', { type: 'error' });
  } finally {
    btn.disabled = false;
  }
}

function closeConfirmModal() {
  $('confirm-modal').classList.add('hidden');
  state.pendingConfirmAction = null;
}

async function toggleWatchSlot(slotId, startLabel) {
  if (state.watchedSlots.has(slotId)) {
    state.watchedSlots.delete(slotId);
    showToast(`Alerta desactivada para las ${startLabel}.`);
  } else {
    state.watchedSlots.add(slotId);
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    showToast(`🔔 Listo: si alguien se baja de las ${startLabel}, te avisamos al instante.`, {
      type: 'freed',
    });
  }
  renderSlots();
}

// ============================================================================
// Render: Mis Turnos & Barra Próximo Turno
// ============================================================================

function getUpcomingBookings() {
  return state.myBookings.filter((b) => getSlotTimePhase(b.date, b.hour) !== 'past');
}

function formatCountdownForToday(hour) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0);
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMin <= 0) return 'En curso ahora';
  if (diffMin < 60) return `Empieza en ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `Faltan ${h}h ${m}m` : `Faltan ${h}h`;
}

function updateNextBookingBar() {
  const upcoming = getUpcomingBookings();
  const todayStr = getTodayLocalStr();
  const todaySlot = upcoming.find((b) => b.date === todayStr);

  const todayCard = $('today-reminder-card');
  const nextBar = $('next-booking-bar');
  const onSlotsTab = state.activeTab === 'slots';

  if (onSlotsTab && todaySlot) {
    const { start, end } = formatHourRange(todaySlot.hour);
    $('today-time-row').textContent = `Hoy · ${start} a ${end} hs`;
    $('today-countdown').textContent = formatCountdownForToday(todaySlot.hour);
    $('btn-today-calendar').onclick = () =>
      downloadCalendarReminder(todaySlot.date, todaySlot.hour);
    $('btn-today-cancel').onclick = () =>
      askCancelConfirmation(todaySlot.date, todaySlot.hour);
    todayCard.classList.remove('hidden');
    nextBar.classList.add('hidden');

    const notifyKey = `${todaySlot.date}_${todaySlot.hour}`;
    if (state.todayReminderNotifiedKey !== notifyKey) {
      state.todayReminderNotifiedKey = notifyKey;
      showToast(`🔥 ¡Hoy se entrena a las ${start} hs! Si surge algo, liberá tu lugar en 1 toque.`, {
        type: 'freed',
        duration: 5500,
      });
    }
    return;
  }

  todayCard.classList.add('hidden');
  const shouldShowNext = onSlotsTab && upcoming.length > 0;
  nextBar.classList.toggle('hidden', !shouldShowNext);
  if (shouldShowNext) {
    const next = upcoming[0];
    const { start } = formatHourRange(next.hour);
    $('next-booking-value').textContent = `${formatShortDate(next.date)} · ${start} hs (${upcoming.length} ${upcoming.length === 1 ? 'turno' : 'turnos'})`;
  }
}

function renderMyBookings() {
  const list = getUpcomingBookings();
  const badge = $('nav-my-badge');
  badge.textContent = String(list.length);
  badge.classList.toggle('hidden', list.length === 0);

  updateNextBookingBar();

  $('my-bookings-count').textContent = `${list.length} ${
    list.length === 1 ? 'reservado' : 'reservados'
  }`;

  const container = $('my-bookings-list');
  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Todavía no reservaste turnos</h3>
        <p>Elegí un horario disponible y asegurá tu lugar con un toque.</p>
        <button id="btn-go-slots" class="btn-primary" type="button" style="max-width: 240px; margin: 0 auto;">
          Ver horarios disponibles
        </button>
      </div>
    `;
    $('btn-go-slots').onclick = () => switchTab('slots');
    return;
  }

  container.innerHTML = '';
  const todayStr = getTodayLocalStr();
  list.forEach((slot) => {
    const { start, end } = formatHourRange(slot.hour);
    const count = Object.keys(slot.attendees || {}).length;
    const cap = slot.capacity || GYM_CONFIG.defaultCapacity;
    const isToday = slot.date === todayStr;

    const card = document.createElement('div');
    card.className = 'my-booking-card';
    card.innerHTML = `
      <div>
        <div class="my-booking-date">${isToday ? '🔥 HOY · ' : ''}${escapeHtml(formatLongDate(slot.date))}</div>
        <div class="my-booking-time">${start} a ${end} hs</div>
        <div class="my-booking-sub">${count}/${cap} anotados</div>
      </div>
      <div style="display: flex; gap: 6px; align-items: center;">
        <button class="btn-pin-compact" data-action="cal" type="button" title="Agregar recordatorio al calendario">📅</button>
        <button class="btn-cancel-compact" data-action="cancel" type="button">${isToday ? 'Liberar hoy' : 'Bajarme'}</button>
      </div>
    `;
    card.querySelector('[data-action="cal"]').onclick = () =>
      downloadCalendarReminder(slot.date, slot.hour);
    card.querySelector('[data-action="cancel"]').onclick = () =>
      askCancelConfirmation(slot.date, slot.hour);
    container.appendChild(card);
  });
}

// ============================================================================
// Render: Panel Admin / Gestión
// ============================================================================

function renderAdminView() {
  if (state.user?.role !== 'admin') return;

  const hours = getHoursForDate(state.selectedDate);
  const container = $('admin-slots-list');

  if (hours.length === 0) {
    $('kpi-booked').textContent = '0';
    $('kpi-free').textContent = '0';
    $('kpi-full').textContent = '0';
    $('btn-toggle-day-closed').classList.add('hidden');
    container.innerHTML = `
      <div class="empty-state">
        <h3>Día sin horarios regulares</h3>
        <p>No hay turnos configurados para este día de la semana.</p>
      </div>
    `;
    return;
  }

  let totalBooked = 0;
  let totalFree = 0;
  let totalFull = 0;
  let allClosed = true;

  container.innerHTML = '';

  hours.forEach((hour) => {
    const slot = state.daySlots[hour] || {
      slotId: makeSlotId(state.selectedDate, hour),
      date: state.selectedDate,
      hour,
      capacity: GYM_CONFIG.defaultCapacity,
      closed: false,
      attendees: {},
    };
    const entries = Object.entries(slot.attendees || {});
    const count = entries.length;
    const cap = Number(slot.capacity || GYM_CONFIG.defaultCapacity);
    const isClosed = Boolean(slot.closed);

    if (!isClosed) {
      allClosed = false;
      totalBooked += count;
      totalFree += Math.max(0, cap - count);
      if (count >= cap) totalFull += 1;
    }

    const { start, end } = formatHourRange(hour);
    const namesPreview =
      entries.length > 0
        ? entries
            .slice(0, 3)
            .map(([, a]) => a.name)
            .join(', ') + (entries.length > 3 ? ` +${entries.length - 3}` : '')
        : 'Sin inscriptos aún';

    let pillClass = 'badge-open';
    let pillText = `${count}/${cap}`;
    if (isClosed) {
      pillClass = 'badge-muted';
      pillText = 'Cerrado';
    } else if (count >= cap) {
      pillClass = 'badge-full';
      pillText = `${count}/${cap} LLENO`;
    } else if (cap - count <= 3) {
      pillClass = 'badge-low';
    }

    const row = document.createElement('div');
    row.className = 'admin-slot-row';
    row.innerHTML = `
      <div class="admin-slot-left">
        <div class="admin-slot-title">
          <span>${start} - ${end}</span>
          <span class="status-badge ${pillClass}">${pillText}</span>
        </div>
        <div class="admin-slot-preview">${escapeHtml(namesPreview)}</div>
      </div>
      <button class="btn-ghost" type="button">Ver</button>
    `;
    row.querySelector('button').onclick = () => openAdminSlotModal(hour);
    container.appendChild(row);
  });

  $('kpi-booked').textContent = String(totalBooked);
  $('kpi-free').textContent = String(totalFree);
  $('kpi-full').textContent = String(totalFull);

  const toggleDayBtn = $('btn-toggle-day-closed');
  toggleDayBtn.classList.remove('hidden');
  toggleDayBtn.textContent = allClosed ? 'Reabrir día' : 'Cerrar día';
  toggleDayBtn.onclick = async () => {
    toggleDayBtn.disabled = true;
    try {
      await state.service.adminToggleDayClosed({
        date: state.selectedDate,
        hours,
        closed: !allClosed,
      });
      showToast(
        allClosed ? 'Día reabierto para reservas.' : 'Día cerrado en tiempo real.',
        { type: 'success' }
      );
    } catch (err) {
      showToast(err.message || 'No se pudo actualizar el día.', { type: 'error' });
    } finally {
      toggleDayBtn.disabled = false;
    }
  };
}

function openAdminSlotModal(hour) {
  state.adminModalHour = hour;
  renderAdminSlotModal(hour);
  $('admin-slot-modal').classList.remove('hidden');
}

function closeAdminSlotModal() {
  state.adminModalHour = null;
  $('admin-slot-modal').classList.add('hidden');
}

function renderAdminSlotModal(hour) {
  const slot = state.daySlots[hour] || {
    slotId: makeSlotId(state.selectedDate, hour),
    date: state.selectedDate,
    hour,
    capacity: GYM_CONFIG.defaultCapacity,
    closed: false,
    attendees: {},
  };

  const { start, end } = formatHourRange(hour);
  const cap = Number(slot.capacity || GYM_CONFIG.defaultCapacity);
  const entries = Object.entries(slot.attendees || {}).sort(
    (a, b) => (a[1].at || 0) - (b[1].at || 0)
  );

  $('admin-modal-title').textContent = `Turno ${start} a ${end} hs`;
  $('admin-modal-subtitle').textContent = `${formatLongDate(state.selectedDate)} · ${entries.length}/${cap}`;
  $('admin-cap-value').textContent = String(cap);
  $('admin-toggle-slot-closed').textContent = slot.closed ? 'Reabrir turno' : 'Cerrar turno';

  $('admin-cap-minus').onclick = async () => {
    if (cap <= 1) return;
    await state.service.adminUpdateSlot({
      date: state.selectedDate,
      hour,
      capacity: cap - 1,
    });
  };
  $('admin-cap-plus').onclick = async () => {
    await state.service.adminUpdateSlot({
      date: state.selectedDate,
      hour,
      capacity: cap + 1,
    });
  };
  $('admin-toggle-slot-closed').onclick = async () => {
    await state.service.adminUpdateSlot({
      date: state.selectedDate,
      hour,
      closed: !slot.closed,
    });
    showToast(slot.closed ? 'Turno reabierto.' : 'Turno cerrado.', { type: 'info' });
  };
  $('admin-copy-wa').onclick = async () => {
    const lines = [
      `🏋️ *${GYM_CONFIG.brandName}* — ${formatLongDate(state.selectedDate)} (${start} hs)`,
      `Cupo: ${entries.length}/${cap}`,
      '',
      ...(entries.length
        ? entries.map(([, a], i) => `${i + 1}. ${a.name}`)
        : ['(Sin anotados todavía)']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Lista copiada para pegar en WhatsApp.', { type: 'success' });
    } catch {
      showToast('No se pudo copiar automáticamente.', { type: 'error' });
    }
  };

  const listEl = $('admin-attendees-container');
  if (entries.length === 0) {
    listEl.innerHTML = `<div class="attendee-meta" style="text-align: center; padding: 16px;">Todavía no hay inscriptos en este horario.</div>`;
    return;
  }

  listEl.innerHTML = '';
  entries.forEach(([key, attendee], idx) => {
    const userDoc = state.allUsers[key];
    const phone = attendee.phone || userDoc?.phone || '';
    const timeStr = attendee.at
      ? new Date(attendee.at).toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    const item = document.createElement('div');
    item.className = 'attendee-item';
    item.innerHTML = `
      <div class="attendee-info">
        <span class="attendee-num">${idx + 1}</span>
        <div style="min-width: 0;">
          <div class="attendee-name">${escapeHtml(attendee.name)}</div>
          <div class="attendee-meta">${phone ? escapeHtml(phone) : 'Sin tel.'}${timeStr ? ` · ${timeStr}` : ''}${attendee.manual ? ' · Manual' : ''}</div>
        </div>
      </div>
      <div class="attendee-actions">
        ${phone ? `<a class="btn-wa" href="https://wa.me/${encodeURIComponent(phone)}" target="_blank" rel="noopener">WA</a>` : ''}
        <button class="btn-remove" type="button">Quitar</button>
      </div>
    `;
    item.querySelector('.btn-remove').onclick = async () => {
      try {
        await state.service.adminRemoveAttendee({
          date: state.selectedDate,
          hour,
          attendeeKey: key,
        });
        showToast(`${attendee.name} quitado. Cupo liberado.`, { type: 'info' });
      } catch (err) {
        showToast(err.message || 'No se pudo quitar del turno.', { type: 'error' });
      }
    };
    listEl.appendChild(item);
  });
}

function openUserInfoModal() {
  if (!state.user) return;
  const isAdmin = state.user.role === 'admin';
  $('profile-modal-name').textContent = state.user.name || 'Socio';
  $('profile-modal-phone').textContent = state.user.phone ? `Tel: ${state.user.phone}` : '';
  $('profile-modal-biz').textContent = `Comercio: ${GYM_CONFIG.businessId}`;
  const roleBadge = $('profile-modal-role');
  roleBadge.textContent = isAdmin ? (GYM_CONFIG.adminRoleLabel || 'ADMIN') : 'Socio';
  roleBadge.className = `status-badge ${isAdmin ? 'badge-booked' : 'badge-open'}`;
  $('profile-admin-hint').classList.toggle('hidden', isAdmin);
  $('user-info-modal').classList.remove('hidden');
}

function closeUserInfoModal() {
  $('user-info-modal').classList.add('hidden');
}

// ============================================================================
// PWA Install & Bootstrap
// ============================================================================

function setupPWA() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    state.deferredInstallPrompt = ev;
    $('install-banner').classList.remove('hidden');
  });

  $('btn-install-pwa').onclick = async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    $('install-banner').classList.add('hidden');
  };
}

function bindEvents() {
  $('tab-login').onclick = () => setAuthMode('login');
  $('tab-register').onclick = () => setAuthMode('register');
  $('auth-form').onsubmit = handleAuthSubmit;

  $('btn-demo-member').onclick = () => state.service.demoQuickLogin('member');
  $('btn-demo-admin').onclick = () => state.service.demoQuickLogin('admin');

  $('btn-logout').onclick = async () => {
    await state.service.logout();
    showToast('Sesión cerrada.');
  };

  $('btn-user-info').onclick = openUserInfoModal;
  $('profile-modal-close').onclick = closeUserInfoModal;
  $('user-info-modal').onclick = (ev) => {
    if (ev.target === $('user-info-modal')) closeUserInfoModal();
  };
  $('link-admin-access').onclick = (ev) => {
    ev.preventDefault();
    activateAdminLoginPrompt();
    showToast('Modo Acceso Admin: ingresá tu PIN de 4 números.');
  };

  $('btn-switch-to-admin').onclick = async () => {
    closeUserInfoModal();
    await state.service.logout();
    activateAdminLoginPrompt();
    showToast('Ingresá el PIN de administrador.');
  };
  $('btn-profile-logout').onclick = async () => {
    closeUserInfoModal();
    await state.service.logout();
    showToast('Sesión cerrada.');
  };

  $('next-booking-bar').onclick = () => switchTab('my-bookings');
  $('nav-slots').onclick = () => switchTab('slots');
  $('nav-my-bookings').onclick = () => switchTab('my-bookings');
  $('nav-admin').onclick = () => switchTab('admin');

  $('period-tabs').querySelectorAll('.period-chip').forEach((chip) => {
    chip.onclick = () => setPeriod(chip.dataset.period);
  });

  $('recurring-close').onclick = closeRecurringModal;
  $('recurring-modal').onclick = (ev) => {
    if (ev.target === $('recurring-modal')) closeRecurringModal();
  };
  $('recurring-weekdays').querySelectorAll('.weekday-btn').forEach((btn) => {
    btn.onclick = () => {
      const d = Number(btn.dataset.day);
      if (state.recurringWeekdays.has(d)) state.recurringWeekdays.delete(d);
      else state.recurringWeekdays.add(d);
      renderRecurringModalUI();
    };
  });
  $('preset-lmv').onclick = () => {
    state.recurringWeekdays = new Set([1, 3, 5]);
    renderRecurringModalUI();
  };
  $('preset-mj').onclick = () => {
    state.recurringWeekdays = new Set([2, 4]);
    renderRecurringModalUI();
  };
  $('preset-lv').onclick = () => {
    state.recurringWeekdays = new Set([1, 2, 3, 4, 5]);
    renderRecurringModalUI();
  };
  $('preset-ls').onclick = () => {
    state.recurringWeekdays = new Set([1, 2, 3, 4, 5, 6]);
    renderRecurringModalUI();
  };
  $('dur-week').onclick = () => {
    state.recurringDaysCount = 7;
    renderRecurringModalUI();
  };
  $('dur-month').onclick = () => {
    state.recurringDaysCount = 30;
    renderRecurringModalUI();
  };
  $('btn-confirm-recurring').onclick = confirmRecurringBooking;

  $('confirm-close').onclick = closeConfirmModal;
  $('confirm-cancel-btn').onclick = closeConfirmModal;
  $('confirm-modal').onclick = (ev) => {
    if (ev.target === $('confirm-modal')) closeConfirmModal();
  };
  $('confirm-ok-btn').onclick = async () => {
    const fn = state.pendingConfirmAction;
    closeConfirmModal();
    if (fn) await fn();
  };

  $('admin-modal-close').onclick = closeAdminSlotModal;
  $('admin-slot-modal').onclick = (ev) => {
    if (ev.target === $('admin-slot-modal')) closeAdminSlotModal();
  };

  $('admin-manual-form').onsubmit = async (ev) => {
    ev.preventDefault();
    if (state.adminModalHour === null) return;
    const nameInput = $('admin-manual-name');
    const phoneInput = $('admin-manual-phone');
    try {
      await state.service.adminAddAttendee({
        date: state.selectedDate,
        hour: state.adminModalHour,
        name: nameInput.value,
        phone: phoneInput.value,
      });
      nameInput.value = '';
      phoneInput.value = '';
      showToast('Persona sumada al turno.', { type: 'success' });
    } catch (err) {
      showToast(err.message || 'No se pudo sumar.', { type: 'error' });
    }
  };
}

async function bootstrap() {
  applyBranding();
  bindEvents();
  setupPWA();

  state.service = await initDataService();

  const isDemo = state.service.mode === 'demo';
  $('live-status').classList.toggle('demo', isDemo);
  $('live-status-text').textContent = isDemo ? 'Modo Demo' : 'En vivo';
  $('demo-banner').classList.toggle('hidden', !isDemo);

  state.service.onAuthChange((user) => {
    handleUserAuthenticated(user);
    if (!user) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1' || window.location.hash === '#admin') {
        activateAdminLoginPrompt();
      }
    }
  });
}

bootstrap();
