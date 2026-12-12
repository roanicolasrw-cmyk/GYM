// ============================================================================
// NINA APP — Configuración Multi-Comercio (White-Label) y de Firebase
// ============================================================================
// Proyecto Firebase compartido ("Nina App" — nina-app-ar).
// Para agregar o vender la app a otro gimnasio / comercio:
// 1. Agregá una entrada en BUSINESS_PRESETS (o cambiá DEFAULT_BUSINESS_ID).
// 2. Cada comercio queda 100% aislado en Firestore:
//      businesses/{businessId}/users/{uid}
//      businesses/{businessId}/slots/{YYYY-MM-DD_HH}
// 3. También podés abrir cualquier comercio con ?biz=<id> en la URL
//    (por ejemplo: https://tu-app.vercel.app/?biz=demo-gym).

export const DEFAULT_BUSINESS_ID = 'infinit-life-gym';

export const BUSINESS_PRESETS = {
  'infinit-life-gym': {
    businessId: 'infinit-life-gym',
    brandName: 'INFINIT LIFE GYM',
    tagline: 'Reserva tu Lugar',
    subtitle: 'Reservá tu turno en segundos · Cupos en tiempo real',
    heroTitle: '¡Vamos a entrenar hoy!',
    heroSubtitle: 'Reservá tu lugar directo. Si te bajás, el cupo se libera en el momento.',
    instructors: 'PROFE NICO & ESTHER',
    activityLabel: 'Entrenamiento Integral',
    adminRoleLabel: 'PROFE',
    adminTabLabel: 'Profesor',
    logoUrl: 'logo.png',
    defaultCapacity: 15,
    maxDaysAhead: 14,
    // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
    schedule: {
      1: { start: 14, end: 21 }, // Lunes 14:00 a 21:00 (último turno 20:00)
      2: { start: 16, end: 21 }, // Martes 16:00 a 21:00
      3: { start: 14, end: 21 }, // Miércoles 14:00 a 21:00
      4: { start: 16, end: 21 }, // Jueves 16:00 a 21:00
      5: { start: 14, end: 21 }, // Viernes 14:00 a 21:00
    },
  },
  // Ejemplo de plantilla lista para otro gimnasio (accesible en ?biz=nina-gym-demo):
  'nina-gym-demo': {
    businessId: 'nina-gym-demo',
    brandName: 'NINA FITNESS CLUB',
    tagline: 'Reserva tu Turno',
    subtitle: 'Turnos online en tiempo real · Sin mensajes ni esperas',
    heroTitle: 'Elegí tu horario de hoy',
    heroSubtitle: 'Reservá en 1 toque. Si alguien se baja, el lugar se libera al instante.',
    instructors: 'STAFF ENTRENAMIENTO',
    activityLabel: 'Musculación & Funcional',
    adminRoleLabel: 'ADMIN',
    adminTabLabel: 'Gestión',
    logoUrl: 'logo.png',
    defaultCapacity: 15,
    maxDaysAhead: 14,
    schedule: {
      1: { start: 8, end: 21 },
      2: { start: 8, end: 21 },
      3: { start: 8, end: 21 },
      4: { start: 8, end: 21 },
      5: { start: 8, end: 21 },
      6: { start: 9, end: 14 },
    },
  },
};

function resolveActiveBusiness() {
  try {
    if (typeof window !== 'undefined' && window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get('biz')?.trim().toLowerCase();
      if (requested && BUSINESS_PRESETS[requested]) {
        return BUSINESS_PRESETS[requested];
      }
    }
  } catch {
    // fallback al comercio por defecto
  }
  return BUSINESS_PRESETS[DEFAULT_BUSINESS_ID];
}

export const GYM_CONFIG = resolveActiveBusiness();

export const AUTH_SYNTHETIC_DOMAIN = 'nina.app';
export const PIN_PASSWORD_PREFIX = 'NINA_PIN_';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB1otNmqaWMVlsTmpjTY_JXG0_ExEA3_Dw',
  authDomain: 'nina-app-ar.firebaseapp.com',
  projectId: 'nina-app-ar',
  storageBucket: 'nina-app-ar.firebasestorage.app',
  messagingSenderId: '109360429086',
  appId: '1:109360429086:web:bba35dcbfd93f73d0b560f',
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      !FIREBASE_CONFIG.apiKey.startsWith('TU_') &&
      FIREBASE_CONFIG.projectId &&
      !FIREBASE_CONFIG.projectId.startsWith('TU_')
  );
}
