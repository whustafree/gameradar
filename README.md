# 🎮 GameRadar v2.9.1

[![CI](https://github.com/whustafree/gameradar/actions/workflows/ci.yml/badge.svg)](https://github.com/whustafree/gameradar/actions/workflows/ci.yml)
[![Build Android APK](https://github.com/whustafree/gameradar/actions/workflows/build-apk.yml/badge.svg)](https://github.com/whustafree/gameradar/actions/workflows/build-apk.yml)
[![Node.js](https://img.shields.io/badge/Node.js-22+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF.svg)](https://vitejs.dev/)
[![Capacitor](https://img.shields.io/badge/Capacitor-8-53B9EA.svg)](https://capacitorjs.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **Radar de juegos gratis y ofertas** para PC, consolas y Android.
> PWA instalable + APK nativa, con backend que agrega ofertas de varias tiendas y las actualiza a diario.

**Demo:** [gameradar-iota.vercel.app](https://gameradar-iota.vercel.app)

## ✨ Características

### 🎮 Fuentes de juegos
- **GamerPower** — juegos gratuitos para PC, consolas, Android e iOS
- **Epic Games Store** — juegos semanales gratuitos
- **FreeToGame** — free-to-play para PC
- **Reddit r/googleplaydeals** — apps y juegos Android en oferta
- **Google Play Deals / Play Store** — descuentos y rebajas de Android
- **F-Droid y Steam** — catálogo y ofertas (barrido completo desde el cron)
- **MMOBomb / NotengoSuelto** — ofertas adicionales

### 🎨 Interfaz
- Diseño dark glass estilo App Store, con animaciones fluidas
- Pull-to-refresh, skeleton loading y scroll infinito
- Swipe gestures: izquierda oculta, derecha marca favorito
- Grid, lista y carrusel horizontal
- Responsive para móvil, tablet y desktop
- Haptic feedback en dispositivos compatibles
- Safe areas para Android de borde a borde (`targetSdk 36`)
- Temas dark, AMOLED y light con acento configurable

### 🔔 Notificaciones
- Bot de Telegram con detección de títulos AAA
- Web Push (VAPID) con service worker
- Badge de nuevos juegos

### 🎮 Gamificación
- 15 logros, votos, reacciones y colecciones
- Historial de actividad y confetti al desbloquear logros

### ⚡ Funcionalidades
- Búsqueda en tiempo real con sugerencias
- Favoritos, ocultos y multiselección
- «Sorpréndeme 🎲», juego del día y tendencias
- Contador regresivo para ofertas por terminar
- i18n completo español/inglés
- PWA instalable con soporte offline
- APK Android (Capacitor)

## 🚀 Stack

| Capa | Tecnología |
|------|-----------|
| **Frontend** | React 18, TypeScript, Vite 6 |
| **Backend** | Node.js, Express 4 |
| **Mobile** | Capacitor 8 (Android) |
| **Testing** | Vitest + Testing Library (frontend), Jest (backend) |
| **PWA** | Service Worker + Web App Manifest |
| **Despliegue** | Vercel (serverless) + Render |
| **Seguridad** | Helmet + CSP, CORS con allowlist, rate limiting por IP real |

## 🚀 Instalación

### Requisitos
- Node.js 22+
- npm 10+
- Para compilar el APK: JDK 21 y Android SDK 36

### Pasos

```bash
# Clonar
git clone https://github.com/whustafree/gameradar.git
cd gameradar

# Instalar dependencias
npm ci

# Configurar entorno
cp .env.example .env
# Edita .env con tus credenciales (todas son opcionales para desarrollo)

# Frontend (Vite) en :5173
npm run dev

# Backend (Express) en :3000, en otra terminal
npm run dev:server
```

`npm start` levanta el servidor de producción y, si existe `dist/`, sirve la app compilada con fallback SPA.

## 📁 Estructura

```
gameradar/
├── src/                    # Frontend React + TypeScript
│   ├── components/         # Componentes (GameCard, GameDetail, etc.)
│   ├── hooks/              # Custom hooks (useGames, useFilters)
│   ├── i18n/               # Traducciones ES/EN
│   ├── utils/              # Utilidades (format, storage)
│   └── types.ts            # Tipos compartidos
├── src-backend/            # Backend Express
│   ├── config/             # Configuración centralizada
│   ├── middleware/         # Security, rate limiter, requireAdmin, errores
│   ├── routes/             # Rutas API
│   ├── services/           # Fuentes externas y servicios
│   ├── utils/              # Caché, logger, stats
│   └── __tests__/          # Tests Jest
├── api/                    # Entry point serverless (Vercel)
├── public/                 # Estáticos (SW, manifest, theme-init)
├── android/                # Proyecto Android (Capacitor)
├── server.js               # Entry point tradicional (Render/self-host)
└── vercel.json             # Headers de seguridad y cron
```

## 🔌 API

| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `/api/free-games` | GET | Juegos gratuitos. Query: `platform`, `q`, `limit`, `offset` |
| `/api/stats` | GET | Estadísticas del servidor |
| `/api/health` | GET | Health check |
| `/api/update` | GET | Actualización del cron (requiere `ADMIN_TOKEN`/`CRON_SECRET`) |
| `/api/refresh` | POST | Fuerza actualización completa (admin) |
| `/api/test-telegram` | POST | Prueba de notificación (admin) |
| `/stats` | GET | Panel de administración web |

Los endpoints de administración usan `Authorization: Bearer <token>` y fallan cerrados si `ADMIN_TOKEN` no está configurado.

## 🧪 Testing

```bash
npm run typecheck    # TypeScript
npm test             # 37 tests frontend (Vitest)
npm run test:backend # 41 tests backend (Jest)
```

El CI corre typecheck, ambos suites y el build en cada push y pull request.

## 🛠️ Scripts

```bash
npm run dev          # Frontend (Vite dev server)
npm run dev:server   # Backend (Express) en desarrollo
npm start            # Servidor de producción
npm run build        # Build del frontend
npm run typecheck    # tsc --noEmit
npm test             # Tests frontend (Vitest)
npm run test:backend # Tests backend (Jest)
```

### Añadir una fuente de juegos

1. Crea un servicio en `src-backend/services/`
2. Implementa el método que devuelva juegos con el formato común
3. Agrégalo a las fuentes de `src-backend/services/games.js`

## 🔒 Seguridad

- **CSP** activa con Helmet y cabeceras equivalentes en Vercel
- **CORS con allowlist** (`ALLOWED_ORIGINS`); se mantienen la web propia, los previews de Vercel y el WebView de Capacitor
- **Rate limiting** de 60 req/min por IP real (solo en `/api`, con `trust proxy`)
- **Endpoints admin** protegidos por token y *fail-closed*
- Compresión gzip y sanitización de la salida hacia Telegram
- Credenciales solo por variables de entorno

## ☁️ Despliegue

### Vercel (recomendado para la web)
- Entry point: `api/index.js`
- Cron diario a `/api/update` definido en `vercel.json`
- Variables: `ADMIN_TOKEN`, `CRON_SECRET`, `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
- Opcional: `ALLOWED_ORIGINS` (orígenes extra separados por coma)

### Render / self-host
- Build: `npm ci && npm run build`
- Start: `npm start`
- `server.js` sirve `dist/` con fallback SPA y aplica los mismos headers de seguridad

## 📱 Android (Capacitor)

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

El workflow **Build Android APK** genera el APK debug, el release y el AAB en cada push a `main`, los sube como artifacts y publica un GitHub Release con la versión de `package.json`.

## 📝 Changelog

Ver [CHANGELOG.md](CHANGELOG.md). Última versión: **v2.9.1** (producción, seguridad y rendimiento).

## 🤝 Contribuir

1. Fork del proyecto
2. Rama nueva (`git checkout -b feature/mejora`)
3. Commit (`git commit -am 'Añadir mejora'`)
4. Push (`git push origin feature/mejora`)
5. Abrí un Pull Request (el CI tiene que pasar)

## 📄 Licencia

MIT — ver [LICENSE](LICENSE).

## 🙏 Agradecimientos

- [GamerPower API](https://www.gamerpower.com/)
- [Epic Games Store](https://store.epicgames.com/)
- [FreeToGame API](https://www.freetogame.com/)
- [F-Droid](https://f-droid.org/)
