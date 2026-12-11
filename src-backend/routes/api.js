const express = require('express');
const router = express.Router();
const gamesService = require('../services/games');
const telegramService = require('../services/telegram');
const instagramService = require('../services/instagram');
const pushService = require('../services/push');
const vapidService = require('../services/vapid');
const logger = require('../utils/logger');
const requireAdmin = require('../middleware/requireAdmin');

// GET /api/free-games
router.get('/free-games', async (req, res) => {
  try {
    const data = await gamesService.getGames();
    
    // Si cache vacío (cold start), iniciar update en background
    // y esperar hasta 5.5s por si las fuentes rápidas responden
    if (data.games.length === 0) {
      logger.info('Cache vacío (cold start), iniciando carga con timeout 5.5s...');

      gamesService.updateAll().catch(err => {
        logger.error('Error en updateAll background', err);
      });

      const waited = await gamesService.getGames(5500);
      if (waited.games.length > 0) {
        data.games = waited.games;
        data.lastUpdated = waited.lastUpdated;
      }
    }
    
    // Filtros y paginación opcionales: /api/docs los anunciaba desde hacía
    // tiempo pero el handler nunca leía req.query.
    const platform = typeof req.query.platform === 'string' && req.query.platform !== 'all'
      ? req.query.platform.toLowerCase()
      : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const limitRaw = parseInt(req.query.limit, 10);
    const offsetRaw = parseInt(req.query.offset, 10);

    let games = data.games;

    if (platform) {
      games = games.filter(g =>
        String(g.category || '').toLowerCase() === platform ||
        String(g.platform || '').toLowerCase() === platform
      );
    }

    if (q) {
      games = games.filter(g =>
        `${g.title || ''} ${g.description || ''}`.toLowerCase().includes(q)
      );
    }

    const total = games.length;
    const offset = Number.isFinite(offsetRaw) && offsetRaw > 0 ? offsetRaw : 0;
    if (offset) games = games.slice(offset);
    if (Number.isFinite(limitRaw) && limitRaw > 0) {
      games = games.slice(0, Math.min(limitRaw, 500));
    }

    // Caché de borde: los datos cambian cada pocas horas, no hace falta
    // golpear la función serverless (y su cold start) en cada visita.
    res.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    res.json({
      success: true,
      games,
      lastUpdated: data.lastUpdated,
      count: games.length,
      total,
      offset
    });
  } catch (err) {
    logger.error('Error en /api/free-games', err);
    res.status(500).json({
      success: false,
      error: 'Error obteniendo juegos'
    });
  }
});

// GET /api/stats — solo agregados públicos (el detalle vive en /api/admin/stats)
router.get('/stats', async (req, res) => {
  try {
    const stats = gamesService.getStats();
    const gamesData = await gamesService.getGames();
    res.json({
      success: true,
      currentGames: stats.currentGames,
      totalScans: stats.totalScans,
      alertsSent: stats.alertsSent,
      lastScanDuration: stats.lastScanDuration,
      sourcesFailing: Object.keys(stats.sourceErrors || {}).length,
      uptimeFormatted: stats.uptimeFormatted,
      lastUpdated: gamesData.lastUpdated,
    });
  } catch (err) {
    logger.error('Error en /api/stats', err);
    res.status(500).json({
      success: false,
      error: 'Error obteniendo estadísticas'
    });
  }
});

// GET /api/update — endpoint que consume el cron de Vercel (vercel.json)
router.get('/update', requireAdmin, async (req, res) => {
  try {
    logger.info('Actualización por cron solicitada');
    // El cron sí intenta el barrido completo (incluye FDroid/Steam)
    await gamesService.updateAll({ full: true, force: true });
    const { games, lastUpdated } = await gamesService.getGames();
    res.json({
      success: true,
      message: 'Actualización completada',
      count: games.length,
      lastUpdated,
    });
  } catch (err) {
    logger.error('Error en /api/update', err);
    res.status(500).json({ success: false, error: 'Error en actualización' });
  }
});

// POST /api/refresh (forzar actualización manual)
router.post('/refresh', requireAdmin, async (req, res) => {
  try {
    logger.info('Actualización manual solicitada');
    await gamesService.updateAll({ full: true, force: true });
    const { games, lastUpdated } = await gamesService.getGames();
    res.json({
      success: true,
      message: 'Actualización completada',
      count: games.length,
      lastUpdated,
    });
  } catch (err) {
    logger.error('Error en /api/refresh', err);
    res.status(500).json({
      success: false,
      error: 'Error en actualización'
    });
  }
});

// POST /api/test-telegram
router.post('/test-telegram', requireAdmin, async (req, res) => {
  try {
    const result = await telegramService.sendTestMessage();
    res.json({
      success: result,
      message: result ? 'Mensaje enviado' : 'Error enviando mensaje'
    });
  } catch (err) {
    logger.error('Error en /api/test-telegram', err);
    res.status(500).json({
      success: false,
      error: 'Error enviando mensaje de prueba'
    });
  }
});

// POST /api/test-instagram
router.post('/test-instagram', requireAdmin, async (req, res) => {
  try {
    const result = await instagramService.sendTestMessage();
    res.json({
      success: result,
      message: result ? 'Post de prueba publicado en Instagram' : 'Error publicando en Instagram'
    });
  } catch (err) {
    logger.error('Error en /api/test-instagram', err);
    res.status(500).json({
      success: false,
      error: 'Error publicando en Instagram'
    });
  }
});

// GET /api/docs — API pública documentada
router.get('/docs', (req, res) => {
  res.json({
    success: true,
    api: {
      name: 'GameRadar API',
      version: '2.2.0',
      description: 'API pública de GameRadar - Descubre juegos gratis de Steam, Epic, GOG, Android y más',
      documentation: 'https://github.com/whustafree/gameradar',
      authentication: 'Los endpoints de escritura requieren Authorization: Bearer <ADMIN_TOKEN>',
      endpoints: [
        {
          path: '/api/free-games',
          method: 'GET',
          description: 'Obtener todos los juegos gratis disponibles',
          params: [
            { name: 'platform', type: 'string', required: false, options: ['pc', 'android', 'all'], description: 'Filtra por categoría/plataforma' },
            { name: 'q', type: 'string', required: false, description: 'Búsqueda de texto en título y descripción' },
            { name: 'limit', type: 'number', required: false, description: 'Máximo de resultados (máx. 500)' },
            { name: 'offset', type: 'number', required: false, description: 'Desplazamiento para paginar' },
          ],
          response: {
            success: 'boolean',
            games: 'Game[]',
            count: 'number (en esta página)',
            total: 'number (antes de paginar)',
            offset: 'number',
            lastUpdated: 'string (ISO 8601)'
          },
          example: 'curl "https://gameradar-iota.vercel.app/api/free-games?platform=android&limit=20"'
        },
        {
          path: '/api/free-games?platform=android',
          method: 'GET',
          description: 'Filtrar juegos por plataforma (android o pc)',
          params: [{ name: 'platform', type: 'string', options: ['android', 'pc'] }],
          example: 'curl "https://gameradar-iota.vercel.app/api/free-games?platform=android"'
        },
        {
          path: '/api/update',
          method: 'GET',
          description: 'Fuerza una actualización de la caché (cron de Vercel). Requiere token.',
          auth: true,
          example: 'curl -H "Authorization: Bearer $CRON_SECRET" https://gameradar-iota.vercel.app/api/update'
        },
        {
          path: '/api/stats',
          method: 'GET',
          description: 'Estadísticas del servidor',
          response: {
            success: 'boolean',
            currentGames: 'number',
            totalScans: 'number',
            alertsSent: 'number',
            uptimeFormatted: 'string'
          },
          example: 'curl https://gameradar-iota.vercel.app/api/stats'
        },
        {
          path: '/api/health',
          method: 'GET',
          description: 'Health check del servidor',
          example: 'curl https://gameradar-iota.vercel.app/api/health'
        },
        {
          path: '/api/docs',
          method: 'GET',
          description: 'Esta documentación',
        },
      ],
      gameSchema: {
        id: 'string (único)',
        title: 'string',
        description: 'string',
        worth: 'string (precio original o null)',
        image: 'string (URL)',
        url: 'string (URL de la tienda)',
        platform: 'string (android | steam | epic | gog | etc)',
        platformName: 'string',
        category: 'string (android | pc)',
        endDate: 'string (ISO 8601 o null) - fecha de término de la promoción',
        startDate: 'string (ISO 8601 o null) - fecha de inicio de la promoción',
        source: 'string (gamerpower | fdroid | reddit | epicgames | etc)',
        genre: 'string',
        rating: 'number (opcional)',
        installs: 'string (opcional)',
        publisher: 'string (opcional)',
        license: 'string (opcional - solo F-Droid)',
      },
      rateLimiting: '60 requests per minute por IP',
      caching: 'La caché se refresca a diario con el cron de Vercel (/api/update) y las respuestas usan Cache-Control s-maxage=300',
    },
    generatedAt: new Date().toISOString(),
  });
});

// POST /api/subscribe-push — Suscripción a notificaciones push (persistente en JSON)
router.post('/subscribe-push', (req, res) => {
  try {
    const { subscription, platforms } = req.body;
    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ success: false, error: 'Suscripción inválida' });
    }

    const total = pushService.addSubscription(subscription, platforms);
    if (total === null) {
      return res.status(400).json({
        success: false,
        error: 'Endpoint push no permitido o claves de suscripción inválidas',
      });
    }

    logger.info(`Push subscription registrada. Total: ${total}`);
    res.json({ success: true, message: 'Suscripción registrada', total });
  } catch (err) {
    logger.error('Error en /api/subscribe-push', err);
    res.status(500).json({ success: false, error: 'Error registrando suscripción' });
  }
});

// POST /api/unsubscribe-push — Eliminar suscripción
router.post('/unsubscribe-push', (req, res) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) {
      return res.status(400).json({ success: false, error: 'Endpoint requerido' });
    }
    const total = pushService.removeSubscription(endpoint);
    res.json({ success: true, message: 'Suscripción eliminada', total });
  } catch (err) {
    logger.error('Error en /api/unsubscribe-push', err);
    res.status(500).json({ success: false, error: 'Error eliminando suscripción' });
  }
});

// POST /api/send-push — Enviar notificación a todas las suscripciones
router.post('/send-push', requireAdmin, async (req, res) => {
  try {
    const { title, body, icon, platform } = req.body;
    if (!title || !body) {
      return res.status(400).json({ success: false, error: 'title y body son requeridos' });
    }
    const result = await pushService.broadcastNotification(title, body, icon, platform);
    res.json({ success: true, ...result });
  } catch (err) {
    logger.error('Error en /api/send-push', err);
    res.status(500).json({ success: false, error: 'Error enviando notificaciones' });
  }
});

// GET /api/push-subscriptions — Ver suscripciones activas (admin)
router.get('/push-subscriptions', requireAdmin, (req, res) => {
  try {
    const subs = pushService.getSubscriptions();
    // No exponer las claves completas por seguridad
    const safe = subs.map(s => ({
      endpoint: s.endpoint?.slice(0, 50) + '...',
      platforms: s.platforms,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
    res.json({ success: true, total: subs.length, subscriptions: safe });
  } catch (err) {
    logger.error('Error en /api/push-subscriptions', err);
    res.status(500).json({ success: false, error: 'Error obteniendo suscripciones' });
  }
});

// GET /api/vapid-public-key — Clave pública VAPID para push notifications
router.get('/vapid-public-key', (req, res) => {
  try {
    const key = vapidService.getPublicKey();
    if (!key) {
      // Sin VAPID configurado no hay push posible: mejor 503 explícito que
      // devolver una clave efímera que invalida las suscripciones.
      return res.status(503).json({
        success: false,
        error: 'Push no configurado en el servidor (faltan VAPID_*)'
      });
    }
    res.json({ success: true, publicKey: key });
  } catch (err) {
    logger.error('Error en /api/vapid-public-key', err);
    res.status(500).json({ success: false, error: 'Error obteniendo clave VAPID' });
  }
});

// GET /api/health
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

module.exports = router;
