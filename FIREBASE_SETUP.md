# Configuración de Firebase — NINA APP (`nina-app-ar`)

La base de datos y autenticación de **Nina App** ya están creadas, configuradas y conectadas a esta app (plan gratuito **Spark**):

- **Proyecto Firebase:** `Nina App` (`nina-app-ar`)
- **Consola:** https://console.firebase.google.com/project/nina-app-ar/overview
- **Base de datos:** Cloud Firestore `(default)` en `southamerica-east1` (São Paulo)
- **Autenticación:** Email/Contraseña activado (usado internamente para acceso rápido **Teléfono + PIN de 4 dígitos** sin costo de SMS)
- **Reglas de seguridad:** [firestore.rules](firestore.rules) desplegadas con aislamiento multi-comercio (`businesses/{businessId}/...`)
- **Credenciales Web:** ya cargadas en [docs/firebase-config.js](docs/firebase-config.js)

---

## Cómo activar el rol Profesor (Nico & Esther) — 10 segundos
Por seguridad, todas las cuentas nuevas se registran como `member` (alumno). Para activar la pestaña **Profesor**:

1. Abrí la app y create tu cuenta en **"Soy nuevo"** con tu Nombre, Teléfono y PIN de 4 números.
2. Entrá a [Firestore en Firebase Console](https://console.firebase.google.com/project/nina-app-ar/firestore/databases/-default-/data).
3. Navegá a: `businesses` → `infinit-life-gym` → `users` → abrí tu documento.
4. Cambiá el campo `role` de `"member"` a `"admin"` y tocá **Actualizar**.
5. Al instante (sin recargar) aparece la pestaña **Profesor** en la barra inferior de tu celular.

---

## Cómo reutilizar Nina App para otros comercios
Tu proyecto `nina-app-ar` está diseñado como **multi-comercio**:
- Cada comercio guarda sus propios usuarios y turnos en `businesses/{businessId}/users` y `businesses/{businessId}/slots`, completamente aislados por las reglas de seguridad.
- Un mismo teléfono puede registrarse en distintos comercios sin colisiones.
- Para lanzar otro comercio (peluquería, cancha, consultorio u otro gym), solo duplicá la carpeta `docs/` en otro repo/sitio y editá `GYM_CONFIG` en `docs/firebase-config.js` (`businessId`, `brandName`, `instructors`, `defaultCapacity` y `schedule`).

---

## Cómo actualizar reglas de seguridad si las editás en el futuro
```bash
npx -y firebase-tools@latest deploy --only firestore:rules --project nina-app-ar
```
