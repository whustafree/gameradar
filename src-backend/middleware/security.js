const helmet = require('helmet');
const cors = require('cors');
const config = require('../config');

// Orígenes permitidos por defecto: la web propia, Render y el WebView de
// Capacitor (Android). Se pueden ampliar con ALLOWED_ORIGINS (separados por coma).
const DEFAULT_ORIGINS = [
  'https://gameradar-iota.vercel.app',
  'https://gameradar.onrender.com',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
];

function buildAllowedOrigins() {
  const fromEnv = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

  return new Set([...DEFAULT_ORIGINS, config.app.url, ...fromEnv].filter(Boolean));
}

const allowedOrigins = buildAllowedOrigins();
// Los previews de Vercel cambian de subdominio en cada deploy.
const vercelPreviewPattern = /^https:\/\/gameradar(?:-[a-z0-9-]+)?\.vercel\.app$/i;

function isAllowedOrigin(origin) {
  if (!origin) return true; // same-origin, curl, apps nativas sin cabecera Origin
  return allowedOrigins.has(origin) || vercelPreviewPattern.test(origin);
}

const corsMiddleware = cors({
  origin(origin, callback) {
    // false = sin cabeceras CORS; el navegador bloquea la lectura, pero no
    // rompemos peticiones legítimas sin Origin (health checks, apps nativas).
    callback(null, isAllowedOrigin(origin));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  maxAge: 86400,
  optionsSuccessStatus: 204,
});

// CSP compatible con la app: React+Vite, Google Fonts, portadas remotas de
// las tiendas y la API del backend. El bootstrap de tema es un archivo
// externo (public/theme-init.js), por eso script-src no necesita unsafe-inline.
const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      mediaSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https:'],
      workerSrc: ["'self'", 'blob:'],
      manifestSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
});

module.exports = { corsMiddleware, securityHeaders, isAllowedOrigin, allowedOrigins };
