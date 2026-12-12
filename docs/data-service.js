import {
  AUTH_SYNTHETIC_DOMAIN,
  FIREBASE_CONFIG,
  GYM_CONFIG,
  PIN_PASSWORD_PREFIX,
  isFirebaseConfigured,
} from './firebase-config.js';

// ============================================================================
// Helpers de fecha local (evita desfasajes UTC-3 en Argentina) y validaciones
// ============================================================================

export function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayLocalStr() {
  return formatLocalDate(new Date());
}

export function makeSlotId(dateStr, hour) {
  return `${dateStr}_${String(hour).padStart(2, '0')}`;
}

export function getHoursForDate(dateStr) {
  const d = parseLocalDate(dateStr);
  const sched = GYM_CONFIG.schedule[d.getDay()];
  if (!sched) return [];
  const hours = [];
  for (let h = sched.start; h < sched.end; h++) {
    hours.push(h);
  }
  return hours;
}

export function normalizePhone(raw) {
  return String(raw || '').replace(/\D/g, '');
}

export function validatePin(pin) {
  return /^\d{4}$/.test(String(pin || '').trim());
}

export function phoneToEmail(phoneOrUser) {
  const raw = String(phoneOrUser || '').trim().toLowerCase();
  const tenant = String(GYM_CONFIG.businessId || 'default').replace(/[^a-z0-9-]/gi, '').toLowerCase();
  if (raw === 'admin') {
    return `admin.${tenant}@${AUTH_SYNTHETIC_DOMAIN}`;
  }
  return `u${normalizePhone(raw)}.${tenant}@${AUTH_SYNTHETIC_DOMAIN}`;
}

export function pinToPassword(pin) {
  return `${PIN_PASSWORD_PREFIX}${String(pin).trim()}`;
}

export function generateRecurringDates({ weekdays, daysCount, startDateStr }) {
  const start = startDateStr ? parseLocalDate(startDateStr) : new Date();
  const base = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const selectedDays = new Set(weekdays.map(Number));
  const dates = [];
  for (let i = 0; i < daysCount; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const day = d.getDay();
    if (!selectedDays.has(day)) continue;
    const dateStr = formatLocalDate(d);
    if (getHoursForDate(dateStr).length > 0) {
      dates.push(dateStr);
    }
  }
  return dates;
}

function defaultSlot(date, hour) {
  return {
    slotId: makeSlotId(date, hour),
    date,
    hour: Number(hour),
    capacity: Number(GYM_CONFIG.defaultCapacity),
    closed: false,
    attendees: {},
    attendeeIds: [],
    lastFreedAt: 0,
  };
}

// ============================================================================
// Implementación 1: FIREBASE REALTIME MULTI-COMERCIO
// Rutas: businesses/{businessId}/users/{uid} y businesses/{businessId}/slots/{slotId}
// ============================================================================

const FIREBASE_CDN = 'https://www.gstatic.com/firebasejs/11.6.1';

async function createFirebaseService() {
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${FIREBASE_CDN}/firebase-app.js`),
    import(`${FIREBASE_CDN}/firebase-auth.js`),
    import(`${FIREBASE_CDN}/firebase-firestore.js`),
  ]);

  const app = appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  await authMod.setPersistence(auth, authMod.browserLocalPersistence).catch(() => {});
  const db = fsMod.getFirestore(app);

  const businessId = GYM_CONFIG.businessId || 'default';
  const usersCol = () => fsMod.collection(db, 'businesses', businessId, 'users');
  const userDocRef = (uid) => fsMod.doc(db, 'businesses', businessId, 'users', uid);
  const slotsCol = () => fsMod.collection(db, 'businesses', businessId, 'slots');
  const slotDocRef = (slotId) => fsMod.doc(db, 'businesses', businessId, 'slots', slotId);

  function mapAuthError(err) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      return new Error('Ese teléfono ya tiene una cuenta. Probá ingresar con tu PIN.');
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return new Error('Teléfono o PIN incorrectos.');
    }
    if (code === 'auth/too-many-requests') {
      return new Error('Demasiados intentos. Esperá un momento y volvé a intentar.');
    }
    if (code === 'auth/network-request-failed') {
      return new Error('Sin conexión a internet. Verificá tu red.');
    }
    if (code === 'auth/operation-not-allowed') {
      return new Error('El acceso por teléfono/PIN todavía no está habilitado en Firebase Auth.');
    }
    return new Error(err?.message || 'Ocurrió un error al autenticar.');
  }

  return {
    mode: 'firebase',

    onAuthChange(cb) {
      let unsubProfile = null;
      let missingDocTimer = null;

      const clearPendingTimer = () => {
        if (missingDocTimer) {
          clearTimeout(missingDocTimer);
          missingDocTimer = null;
        }
      };

      const unsubAuth = authMod.onAuthStateChanged(auth, (fbUser) => {
        clearPendingTimer();
        if (unsubProfile) {
          unsubProfile();
          unsubProfile = null;
        }
        if (!fbUser) {
          cb(null);
          return;
        }
        // Esperamos el perfil de este comercio. Si tras 2.5s no existe (ej. sesión
        // vieja de otro businessId), cerramos sesión limpiamente para mostrar el login.
        unsubProfile = fsMod.onSnapshot(
          userDocRef(fbUser.uid),
          (snap) => {
            if (!snap.exists()) {
              if (!missingDocTimer) {
                missingDocTimer = setTimeout(async () => {
                  missingDocTimer = null;
                  await authMod.signOut(auth).catch(() => {});
                  cb(null);
                }, 2500);
              }
              return;
            }
            clearPendingTimer();
            const data = snap.data();
            const normalizedRole = String(data.role || '').trim().toLowerCase();
            cb({
              uid: fbUser.uid,
              name: data.name || fbUser.displayName || 'Socio',
              phone: data.phone || '',
              role: normalizedRole === 'admin' ? 'admin' : 'member',
            });
          },
          () => {
            clearPendingTimer();
            cb(null);
          }
        );
      });

      return () => {
        clearPendingTimer();
        if (unsubProfile) unsubProfile();
        unsubAuth();
      };
    },

    async register({ name, phone, pin }) {
      const cleanName = String(name || '').trim();
      const cleanPhone = normalizePhone(phone);
      if (cleanName.length < 2) throw new Error('Ingresá tu nombre y apellido.');
      if (cleanName.length > 60) throw new Error('El nombre no puede superar los 60 caracteres.');
      if (cleanPhone.length < 8 || cleanPhone.length > 20) {
        throw new Error('Ingresá un teléfono válido (entre 8 y 20 dígitos).');
      }
      if (!validatePin(pin)) throw new Error('El PIN debe tener exactamente 4 números.');

      try {
        const cred = await authMod.createUserWithEmailAndPassword(
          auth,
          phoneToEmail(cleanPhone),
          pinToPassword(pin)
        );
        await authMod.updateProfile(cred.user, { displayName: cleanName });
        await fsMod.setDoc(userDocRef(cred.user.uid), {
          name: cleanName,
          phone: cleanPhone,
          role: 'member',
          createdAt: Math.trunc(Date.now()),
        });
        return {
          uid: cred.user.uid,
          name: cleanName,
          phone: cleanPhone,
          role: 'member',
        };
      } catch (err) {
        throw mapAuthError(err);
      }
    },

    async login({ phone, pin }) {
      const raw = String(phone || '').trim().toLowerCase();
      const isAdminUsername = raw === 'admin';
      const cleanPhone = normalizePhone(raw);
      if (!isAdminUsername && cleanPhone.length < 8) {
        throw new Error('Ingresá tu teléfono o el usuario admin.');
      }
      if (!validatePin(pin)) throw new Error('El PIN debe tener 4 números.');

      try {
        await authMod.signInWithEmailAndPassword(
          auth,
          phoneToEmail(isAdminUsername ? 'admin' : cleanPhone),
          pinToPassword(pin)
        );
      } catch (err) {
        throw mapAuthError(err);
      }
    },

    async logout() {
      await authMod.signOut(auth);
    },

    subscribeDaySlots(dateStr, cb, onError) {
      const q = fsMod.query(slotsCol(), fsMod.where('date', '==', dateStr));
      return fsMod.onSnapshot(
        q,
        (snapshot) => {
          const map = {};
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            map[data.hour] = {
              ...defaultSlot(dateStr, data.hour),
              ...data,
              slotId: docSnap.id,
              attendees: data.attendees || {},
              attendeeIds: Array.isArray(data.attendeeIds)
                ? data.attendeeIds
                : Object.keys(data.attendees || {}),
            };
          });
          cb(map);
        },
        (err) => {
          if (onError) onError(err);
        }
      );
    },

    subscribeMyBookings(uid, cb) {
      const today = getTodayLocalStr();
      const q = fsMod.query(
        slotsCol(),
        fsMod.where('attendeeIds', 'array-contains', uid)
      );
      return fsMod.onSnapshot(q, (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.date >= today) {
            list.push({
              ...defaultSlot(data.date, data.hour),
              ...data,
              slotId: docSnap.id,
              attendees: data.attendees || {},
              attendeeIds: data.attendeeIds || [],
            });
          }
        });
        list.sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
        cb(list);
      });
    },

    subscribeAllUsers(cb) {
      return fsMod.onSnapshot(
        usersCol(),
        (snapshot) => {
          const map = {};
          snapshot.forEach((docSnap) => {
            map[docSnap.id] = { uid: docSnap.id, ...docSnap.data() };
          });
          cb(map);
        },
        () => cb({})
      );
    },

    async bookSlot({ date, hour, user }) {
      const slotId = makeSlotId(date, hour);
      const ref = slotDocRef(slotId);

      await fsMod.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const current = snap.exists() ? snap.data() : defaultSlot(date, hour);

        if (current.closed) {
          throw new Error('Este turno está cerrado por el gimnasio.');
        }
        const attendees = { ...(current.attendees || {}) };
        if (attendees[user.uid]) {
          throw new Error('Ya tenés un lugar reservado en este turno.');
        }
        const capacity = Math.trunc(Number(current.capacity || GYM_CONFIG.defaultCapacity));
        if (Object.keys(attendees).length >= capacity) {
          throw new Error('¡Justo se completó el cupo! Activá la alerta para enterarte si alguien se baja.');
        }

        attendees[user.uid] = {
          name: String(user.name).slice(0, 60),
          at: Math.trunc(Date.now()),
        };
        const attendeeIds = Object.keys(attendees);

        tx.set(ref, {
          date,
          hour: Math.trunc(Number(hour)),
          capacity,
          closed: Boolean(current.closed),
          attendees,
          attendeeIds,
          lastFreedAt: Math.trunc(Number(current.lastFreedAt || 0)),
        });
      });
    },

    async bookMultipleSlots({ dates, hour, user }) {
      const results = { booked: [], alreadyBooked: [], failed: [] };
      for (const date of dates) {
        if (!getHoursForDate(date).includes(Number(hour))) {
          results.failed.push({ date, reason: 'Horario no disponible ese día' });
          continue;
        }
        try {
          await this.bookSlot({ date, hour, user });
          results.booked.push(date);
        } catch (err) {
          const msg = String(err?.message || '');
          if (msg.includes('Ya tenés')) {
            results.alreadyBooked.push(date);
          } else {
            results.failed.push({ date, reason: msg || 'Sin cupo' });
          }
        }
      }
      return results;
    },

    async cancelSlot({ date, hour, uid }) {
      const slotId = makeSlotId(date, hour);
      const ref = slotDocRef(slotId);

      await fsMod.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const current = snap.data();
        const attendees = { ...(current.attendees || {}) };
        if (!attendees[uid]) return;

        delete attendees[uid];
        const attendeeIds = Object.keys(attendees);

        tx.set(ref, {
          date: current.date,
          hour: Math.trunc(Number(current.hour)),
          capacity: Math.trunc(Number(current.capacity || GYM_CONFIG.defaultCapacity)),
          closed: Boolean(current.closed),
          attendees,
          attendeeIds,
          lastFreedAt: Math.trunc(Date.now()),
        });
      });
    },

    async adminAddAttendee({ date, hour, name, phone }) {
      const cleanName = String(name || '').trim().slice(0, 60);
      if (cleanName.length < 2) throw new Error('Ingresá el nombre del alumno.');
      const slotId = makeSlotId(date, hour);
      const ref = slotDocRef(slotId);
      const key = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      await fsMod.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const current = snap.exists() ? snap.data() : defaultSlot(date, hour);
        const attendees = { ...(current.attendees || {}) };
        const capacity = Math.trunc(Number(current.capacity || GYM_CONFIG.defaultCapacity));
        if (Object.keys(attendees).length >= capacity) {
          throw new Error('El turno ya alcanzó su cupo máximo.');
        }
        attendees[key] = {
          name: cleanName,
          phone: normalizePhone(phone),
          manual: true,
          at: Math.trunc(Date.now()),
        };
        tx.set(ref, {
          date,
          hour: Math.trunc(Number(hour)),
          capacity,
          closed: Boolean(current.closed),
          attendees,
          attendeeIds: Object.keys(attendees),
          lastFreedAt: Math.trunc(Number(current.lastFreedAt || 0)),
        });
      });
    },

    async adminRemoveAttendee({ date, hour, attendeeKey }) {
      return this.cancelSlot({ date, hour, uid: attendeeKey });
    },

    async adminUpdateSlot({ date, hour, capacity, closed }) {
      const slotId = makeSlotId(date, hour);
      const ref = slotDocRef(slotId);

      await fsMod.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const current = snap.exists() ? snap.data() : defaultSlot(date, hour);
        const attendees = { ...(current.attendees || {}) };
        const nextCap = Math.min(
          100,
          Math.max(1, Math.trunc(Number(capacity ?? current.capacity ?? GYM_CONFIG.defaultCapacity)))
        );
        tx.set(ref, {
          date,
          hour: Math.trunc(Number(hour)),
          capacity: nextCap,
          closed: closed !== undefined ? Boolean(closed) : Boolean(current.closed),
          attendees,
          attendeeIds: Object.keys(attendees),
          lastFreedAt: Math.trunc(Number(current.lastFreedAt || 0)),
        });
      });
    },

    async adminToggleDayClosed({ date, hours, closed }) {
      await Promise.all(
        hours.map((hour) => this.adminUpdateSlot({ date, hour, closed }))
      );
    },
  };
}

// ============================================================================
// Implementación 2: MODO DEMO LOCAL EN TIEMPO REAL (BroadcastChannel + localStorage)
// ============================================================================

const STORAGE_KEY = `nina_app_demo_${GYM_CONFIG.businessId || 'default'}_v1`;
const SESSION_KEY = `nina_app_demo_session_${GYM_CONFIG.businessId || 'default'}_v1`;

function getNextOpenDateStr() {
  const d = new Date();
  for (let i = 0; i < 7; i++) {
    const candidate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (GYM_CONFIG.schedule[candidate.getDay()]) {
      return formatLocalDate(candidate);
    }
  }
  return getTodayLocalStr();
}

function buildSeedState() {
  const sampleDate = getNextOpenDateStr();
  const sampleHours = getHoursForDate(sampleDate);
  const now = Date.now();

  const users = {
    demo_profe: {
      uid: 'demo_profe',
      name: 'Admin Demo',
      phone: '1100000000',
      pin: '1234',
      role: 'admin',
      createdAt: now - 86400000,
    },
    demo_alumno: {
      uid: 'demo_alumno',
      name: 'Sofía Martínez',
      phone: '1155551111',
      pin: '1234',
      role: 'member',
      createdAt: now - 86400000,
    },
    seed_1: { uid: 'seed_1', name: 'Lucas Gómez', phone: '1144221101', pin: '1111', role: 'member' },
    seed_2: { uid: 'seed_2', name: 'Camila Ruiz', phone: '1144221102', pin: '1111', role: 'member' },
    seed_3: { uid: 'seed_3', name: 'Mateo Díaz', phone: '1144221103', pin: '1111', role: 'member' },
    seed_4: { uid: 'seed_4', name: 'Valentina López', phone: '1144221104', pin: '1111', role: 'member' },
    seed_5: { uid: 'seed_5', name: 'Agustín Torres', phone: '1144221105', pin: '1111', role: 'member' },
    seed_6: { uid: 'seed_6', name: 'Julieta Silva', phone: '1144221106', pin: '1111', role: 'member' },
    seed_7: { uid: 'seed_7', name: 'Tomás Fernández', phone: '1144221107', pin: '1111', role: 'member' },
    seed_8: { uid: 'seed_8', name: 'Martina Romero', phone: '1144221108', pin: '1111', role: 'member' },
    seed_9: { uid: 'seed_9', name: 'Nicolás Vega', phone: '1144221109', pin: '1111', role: 'member' },
    seed_10: { uid: 'seed_10', name: 'Florencia Castro', phone: '1144221110', pin: '1111', role: 'member' },
    seed_11: { uid: 'seed_11', name: 'Bruno Medina', phone: '1144221111', pin: '1111', role: 'member' },
    seed_12: { uid: 'seed_12', name: 'Micaela Herrera', phone: '1144221112', pin: '1111', role: 'member' },
    seed_13: { uid: 'seed_13', name: 'Ezequiel Acosta', phone: '1144221113', pin: '1111', role: 'member' },
    seed_14: { uid: 'seed_14', name: 'Lucía Molina', phone: '1144221114', pin: '1111', role: 'member' },
    seed_15: { uid: 'seed_15', name: 'Facundo Benítez', phone: '1144221115', pin: '1111', role: 'member' },
  };

  const slots = {};
  const makeAttendees = (ids) => {
    const map = {};
    ids.forEach((id, idx) => {
      map[id] = { name: users[id].name, at: now - (ids.length - idx) * 60000 };
    });
    return map;
  };

  if (sampleHours.includes(18)) {
    const ids18 = Array.from({ length: 13 }, (_, i) => `seed_${i + 1}`);
    const slotId = makeSlotId(sampleDate, 18);
    slots[slotId] = {
      slotId,
      date: sampleDate,
      hour: 18,
      capacity: GYM_CONFIG.defaultCapacity,
      closed: false,
      attendees: makeAttendees(ids18),
      attendeeIds: ids18,
      lastFreedAt: 0,
    };
  }
  if (sampleHours.includes(19)) {
    const ids19 = Array.from({ length: 15 }, (_, i) => `seed_${i + 1}`);
    const slotId = makeSlotId(sampleDate, 19);
    slots[slotId] = {
      slotId,
      date: sampleDate,
      hour: 19,
      capacity: GYM_CONFIG.defaultCapacity,
      closed: false,
      attendees: makeAttendees(ids19),
      attendeeIds: ids19,
      lastFreedAt: 0,
    };
  }
  if (sampleHours.includes(17)) {
    const ids17 = ['demo_alumno', 'seed_1', 'seed_2', 'seed_3', 'seed_4'];
    const slotId = makeSlotId(sampleDate, 17);
    slots[slotId] = {
      slotId,
      date: sampleDate,
      hour: 17,
      capacity: GYM_CONFIG.defaultCapacity,
      closed: false,
      attendees: makeAttendees(ids17),
      attendeeIds: ids17,
      lastFreedAt: 0,
    };
  }

  return { users, slots };
}

export function createDemoService() {
  const channel =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(`nina-app-live-${GYM_CONFIG.businessId}`)
      : null;

  const dataListeners = new Set();
  const authListeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    const seed = buildSeedState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    notifyDataListeners();
    if (channel) channel.postMessage({ type: 'state-updated', ts: Date.now() });
  }

  function getSessionUid() {
    return localStorage.getItem(SESSION_KEY) || null;
  }

  function getCurrentUser() {
    const uid = getSessionUid();
    if (!uid) return null;
    const state = loadState();
    const u = state.users[uid];
    if (!u) return null;
    return { uid: u.uid, name: u.name, phone: u.phone, role: u.role };
  }

  function notifyDataListeners() {
    dataListeners.forEach((fn) => fn());
  }

  function notifyAuthListeners() {
    const user = getCurrentUser();
    authListeners.forEach((fn) => fn(user));
  }

  if (channel) {
    channel.onmessage = (ev) => {
      if (ev.data?.type === 'state-updated') {
        notifyDataListeners();
      }
    };
  }
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) notifyDataListeners();
    if (ev.key === SESSION_KEY) notifyAuthListeners();
  });

  return {
    mode: 'demo',

    onAuthChange(cb) {
      authListeners.add(cb);
      cb(getCurrentUser());
      return () => authListeners.delete(cb);
    },

    async demoQuickLogin(role) {
      loadState();
      const uid = role === 'admin' ? 'demo_profe' : 'demo_alumno';
      localStorage.setItem(SESSION_KEY, uid);
      notifyAuthListeners();
      return getCurrentUser();
    },

    async register({ name, phone, pin }) {
      const cleanName = String(name || '').trim();
      const cleanPhone = normalizePhone(phone);
      if (cleanName.length < 2) throw new Error('Ingresá tu nombre y apellido.');
      if (cleanPhone.length < 8) throw new Error('Ingresá un teléfono válido (mínimo 8 dígitos).');
      if (!validatePin(pin)) throw new Error('El PIN debe tener exactamente 4 números.');

      const state = loadState();
      const exists = Object.values(state.users).find((u) => u.phone === cleanPhone);
      if (exists) {
        throw new Error('Ese teléfono ya tiene una cuenta. Probá ingresar con tu PIN.');
      }

      const uid = `u_${cleanPhone}`;
      state.users[uid] = {
        uid,
        name: cleanName,
        phone: cleanPhone,
        pin: String(pin).trim(),
        role: 'member',
        createdAt: Date.now(),
      };
      saveState(state);
      localStorage.setItem(SESSION_KEY, uid);
      notifyAuthListeners();
      return getCurrentUser();
    },

    async login({ phone, pin }) {
      const raw = String(phone || '').trim().toLowerCase();
      const isAdminUsername = raw === 'admin';
      const cleanPhone = normalizePhone(raw);
      if (!isAdminUsername && cleanPhone.length < 8) {
        throw new Error('Ingresá tu teléfono o el usuario admin.');
      }
      if (!validatePin(pin)) throw new Error('El PIN debe tener 4 números.');

      const state = loadState();
      const user = Object.values(state.users).find(
        (u) =>
          ((isAdminUsername && u.role === 'admin') || u.phone === cleanPhone) &&
          u.pin === String(pin).trim()
      );
      if (!user) {
        throw new Error('Usuario/teléfono o PIN incorrectos.');
      }
      localStorage.setItem(SESSION_KEY, user.uid);
      notifyAuthListeners();
      return getCurrentUser();
    },

    async logout() {
      localStorage.removeItem(SESSION_KEY);
      notifyAuthListeners();
    },

    subscribeDaySlots(dateStr, cb) {
      const emit = () => {
        const state = loadState();
        const map = {};
        Object.values(state.slots).forEach((s) => {
          if (s.date === dateStr) {
            map[s.hour] = { ...s };
          }
        });
        cb(map);
      };
      dataListeners.add(emit);
      emit();
      return () => dataListeners.delete(emit);
    },

    subscribeMyBookings(uid, cb) {
      const emit = () => {
        const today = getTodayLocalStr();
        const state = loadState();
        const list = Object.values(state.slots)
          .filter((s) => s.date >= today && (s.attendeeIds || []).includes(uid))
          .sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
        cb(list);
      };
      dataListeners.add(emit);
      emit();
      return () => dataListeners.delete(emit);
    },

    subscribeAllUsers(cb) {
      const emit = () => {
        const state = loadState();
        cb({ ...state.users });
      };
      dataListeners.add(emit);
      emit();
      return () => dataListeners.delete(emit);
    },

    async bookSlot({ date, hour, user }) {
      const state = loadState();
      const slotId = makeSlotId(date, hour);
      const current = state.slots[slotId] || defaultSlot(date, hour);

      if (current.closed) throw new Error('Este turno está cerrado por el gimnasio.');
      if (current.attendees[user.uid]) throw new Error('Ya tenés un lugar reservado en este turno.');
      if (Object.keys(current.attendees).length >= current.capacity) {
        throw new Error('¡Justo se completó el cupo! Activá la alerta para enterarte si alguien se baja.');
      }

      current.attendees[user.uid] = { name: user.name, at: Date.now() };
      current.attendeeIds = Object.keys(current.attendees);
      state.slots[slotId] = current;
      saveState(state);
    },

    async bookMultipleSlots({ dates, hour, user }) {
      const results = { booked: [], alreadyBooked: [], failed: [] };
      for (const date of dates) {
        if (!getHoursForDate(date).includes(Number(hour))) {
          results.failed.push({ date, reason: 'Horario no disponible ese día' });
          continue;
        }
        try {
          await this.bookSlot({ date, hour, user });
          results.booked.push(date);
        } catch (err) {
          const msg = String(err?.message || '');
          if (msg.includes('Ya tenés')) {
            results.alreadyBooked.push(date);
          } else {
            results.failed.push({ date, reason: msg || 'Sin cupo' });
          }
        }
      }
      return results;
    },

    async cancelSlot({ date, hour, uid }) {
      const state = loadState();
      const slotId = makeSlotId(date, hour);
      const current = state.slots[slotId];
      if (!current || !current.attendees[uid]) return;

      delete current.attendees[uid];
      current.attendeeIds = Object.keys(current.attendees);
      current.lastFreedAt = Date.now();
      state.slots[slotId] = current;
      saveState(state);
    },

    async adminAddAttendee({ date, hour, name, phone }) {
      const cleanName = String(name || '').trim();
      if (cleanName.length < 2) throw new Error('Ingresá el nombre del alumno.');
      const state = loadState();
      const slotId = makeSlotId(date, hour);
      const current = state.slots[slotId] || defaultSlot(date, hour);
      if (Object.keys(current.attendees).length >= current.capacity) {
        throw new Error('El turno ya alcanzó su cupo máximo.');
      }
      const key = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      current.attendees[key] = {
        name: cleanName,
        phone: normalizePhone(phone),
        manual: true,
        at: Date.now(),
      };
      current.attendeeIds = Object.keys(current.attendees);
      state.slots[slotId] = current;
      saveState(state);
    },

    async adminRemoveAttendee({ date, hour, attendeeKey }) {
      return this.cancelSlot({ date, hour, uid: attendeeKey });
    },

    async adminUpdateSlot({ date, hour, capacity, closed }) {
      const state = loadState();
      const slotId = makeSlotId(date, hour);
      const current = state.slots[slotId] || defaultSlot(date, hour);
      current.capacity = Math.max(1, Number(capacity ?? current.capacity));
      if (closed !== undefined) current.closed = Boolean(closed);
      state.slots[slotId] = current;
      saveState(state);
    },

    async adminToggleDayClosed({ date, hours, closed }) {
      const state = loadState();
      hours.forEach((hour) => {
        const slotId = makeSlotId(date, hour);
        const current = state.slots[slotId] || defaultSlot(date, hour);
        current.closed = Boolean(closed);
        state.slots[slotId] = current;
      });
      saveState(state);
    },
  };
}

export async function initDataService() {
  if (isFirebaseConfigured()) {
    return createFirebaseService();
  }
  return createDemoService();
}
