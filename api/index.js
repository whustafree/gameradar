/**
 * GameRadar v2.1 - Vercel Serverless Entry Point
 * 
 * Este archivo adapta la app Express para funcionar como 
 * función serverless en Vercel.
 */

const express = require('express');
const compression = require('compression');
const path = require('path');

// Cargar .env solo si no estamos en Vercel (Vercel injecta las env vars)
if (!process.env.VERCEL) {
  require('dotenv').config();
}

const config = require('../src-backend/config');
const gamesService = require('../src-backend/services/games');
const apiRoutes = require('../src-backend/routes/api');
const errorHandler = require('../src-backend/middleware/errorHandler');
const rateLimiter = require('../src-backend/middleware/rateLimiter');
const { corsMiddleware, securityHeaders } = require('../src-backend/middleware/security');
const logger = require('../src-backend/utils/logger');

const app = express();

// Detrás del proxy de Vercel, req.ip es la IP del proxy.
app.set('trust proxy', 1);

// Middleware
app.use(securityHeaders);
app.use(corsMiddleware);
app.use(compression());
app.use(express.json());

// Rate limit solo para la API (los estáticos los sirve Vercel aparte).
app.use('/api', rateLimiter, apiRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Stats page
app.get('/stats', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'stats.html'));
});

// Error handler
app.use(errorHandler);

// Iniciar carga de juegos inmediatamente en background (no bloqueante)
// En Vercel serverless la cache comienza vacia en cada cold start
logger.info('Iniciando carga inicial de juegos (Vercel serverless)...');
gamesService.updateAll().catch(err => {
  logger.error('Error en carga inicial de juegos', err);
});

// Protección contra promesas rechazadas sin manejar (Node 24 las crashea)
process.on('unhandledRejection', (reason, promise) => {
  logger.warn('Unhandled Rejection:', reason);
});

// Exportar para Vercel serverless
module.exports = app;
