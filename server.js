const express = require('express');
const compression = require('compression');
const path = require('path');
const fs = require('fs');
const cron = require('node-cron');
require('dotenv').config();

const config = require('./src-backend/config');
const logger = require('./src-backend/utils/logger');
const gamesService = require('./src-backend/services/games');
const apiRoutes = require('./src-backend/routes/api');
const errorHandler = require('./src-backend/middleware/errorHandler');
const rateLimiter = require('./src-backend/middleware/rateLimiter');
const { corsMiddleware, securityHeaders } = require('./src-backend/middleware/security');

const app = express();

// Detrás de Render/Vercel req.ip es la IP del proxy; sin esto el rate limit
// se comparte entre todos los usuarios.
app.set('trust proxy', 1);

// Middleware
app.use(securityHeaders);
app.use(corsMiddleware);
app.use(compression());
app.use(express.json());

// El rate limit aplica solo a la API: los assets del PWA no deben consumirlo.
app.use('/api', rateLimiter, apiRoutes);

// Archivos estáticos
app.use(express.static('public'));
// Build de Vite (si existe): la app completa se puede servir desde este
// servidor (Render/self-host); Vercel sirve dist por su cuenta.
const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir, { index: false }));

// Ruta del panel de administración
app.get('/stats', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'stats.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Fallback SPA: cualquier ruta que no sea API devuelve index.html
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path === '/health' || req.path === '/stats') {
    return next();
  }
  const indexFile = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexFile)) return next();
  res.sendFile(indexFile);
});

// Error handler
app.use(errorHandler);

// Solo ejecutar cron en servidor tradicional, no en Vercel
if (!process.env.VERCEL) {
  const cronExpression = `0 */${config.app.updateIntervalHours} * * *`;
  cron.schedule(cronExpression, () => {
    logger.info('Ejecutando actualización programada...');
    gamesService.updateAll();
  });
}

// Iniciar servidor
app.listen(config.port, () => {
  logger.success(`🚀 GameRadar v2.1 iniciado en puerto ${config.port}`);
  logger.info(`Modo: ${config.nodeEnv}`);
  logger.info(`Telegram: ${config.telegram.enabled ? '✅ Activado' : '❌ Desactivado'}`);
  logger.info(`Actualización automática: cada ${config.app.updateIntervalHours} horas`);
  
  // Cargar caché y hacer primera actualización
  gamesService.updateAll();
});
