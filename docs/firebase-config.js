// ============================================================================
// NINA APP — Configuración Multi-Comercio (White-Label) y de Firebase
// ============================================================================
// Proyecto Firebase compartido ("Nina App" — nina-app-ar).
// Cada gimnasio o comercio queda 100% aislado en Firestore:
//   businesses/{businessId}/users/{uid}
//   businesses/{businessId}/slots/{YYYY-MM-DD_HH}
// Para sumar un nuevo cliente, agregá una entrada en BUSINESS_PRESETS y abrí:
//   https://tu-app.vercel.app/?biz=<businessId>

export const DEFAULT_BUSINESS_ID = 'nina-gym-demo';

export const BUSINESS_PRESETS = {
  'nina-gym-demo': {
    businessId: 'nina-gym-demo',
    brandName: 'NINA APP',
    tagline: 'Turnos en Tiempo Real',
    subtitle: 'Reservá tu horario en 1 toque · Sin esperar respuestas',
    activityLabel: 'Turno de entrenamiento',
    adminRoleLabel: 'ADMIN',
    adminTabLabel: 'Panel',
    logoUrl: 'nina-logo.png',
    defaultCapacity: 15,
    maxDaysAhead: 31,
    // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
    schedule: {
      1: { start: 8, end: 21 }, // Lunes 08:00 a 21:00
      2: { start: 8, end: 21 }, // Martes
      3: { start: 8, end: 21 }, // Miércoles
      4: { start: 8, end: 21 }, // Jueves
      5: { start: 8, end: 21 }, // Viernes
      6: { start: 9, end: 19 }, // Sábado 09:00 a 19:00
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
