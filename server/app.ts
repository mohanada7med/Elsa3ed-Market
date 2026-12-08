import express from 'express';
import type { Express } from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { validateAndGetEnv } from './config/env.ts';
import { getDatabase } from './db/mongodb.ts';
import { authenticate } from './middleware/auth.ts';
import { requestIdMiddleware } from './middleware/requestId.ts';
import { securityHeadersMiddleware } from './middleware/security.ts';
import { standardApiLimiter } from './middleware/rateLimiter.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { Logger } from './utils/logger.ts';

// Routes
import authRoutes from './routes/authRoutes.ts';
import productRoutes from './routes/productRoutes.ts';
import sellerRoutes from './routes/sellerRoutes.ts';
import adminRoutes from './routes/adminRoutes.ts';
import cartRoutes from './routes/cartRoutes.ts';
import orderRoutes from './routes/orderRoutes.ts';
import commonRoutes from './routes/commonRoutes.ts';
import categoryRoutes from './routes/categoryRoutes.ts';
import uploadRoutes from './routes/uploadRoutes.ts';
import seoRoutes from './routes/seoRoutes.ts';
import reelRoutes from './routes/reelRoutes.ts';
import chatRoutes from './routes/chatRoutes.ts';
import wahContentRoutes from './routes/wahContentRoutes.ts';
import adminMediaRoutes from './routes/adminMediaRoutes.ts';
import sellerRequestRoutes from './routes/sellerRequestRoutes.ts';
import reportRoutes from './routes/reportRoutes.ts';
import notificationRoutes from './routes/notificationRoutes.ts';
import cloudinaryRoutes from './routes/cloudinaryRoutes.ts';
import paymentRoutes from './routes/paymentRoutes.ts';
import shippingRoutes from './routes/shippingRoutes.ts';
import communityRoutes from './routes/communityRoutes.ts';


export function resolveRequestOrigins(req: express.Request): Set<string> {
  const origins = new Set<string>();
  const rawForwardedProto = req.get('x-forwarded-proto');
  const forwardedProto = rawForwardedProto
    ? rawForwardedProto.split(',')[0].trim().toLowerCase()
    : '';
  const protocols = new Set<string>(
    [req.protocol, forwardedProto].filter((p): p is string => p === 'http' || p === 'https')
  );
  if (protocols.size === 0) {
    protocols.add('http');
  }

  const rawHosts = [
    req.get('host'),
    ...(req.get('x-forwarded-host') || '').split(',')
  ]
    .map((h) => h?.trim())
    .filter((h): h is string => Boolean(h));

  for (const proto of protocols) {
    for (const host of rawHosts) {
      try {
        origins.add(new URL(`${proto}://${host}`).origin);
      } catch {
        // Ignore malformed host header values
      }
    }
  }

  return origins;
}

export function createApp(): Express {
  const env = validateAndGetEnv();
  const app = express();

  // 1. Global Security & Tracing Middlewares
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(requestIdMiddleware);

  // 2. CORS is restricted to same-origin requests and configured trusted origins.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      let normalizedOrigin: string;
      try {
        normalizedOrigin = new URL(origin).origin;
      } catch {
        return res.status(400).json({ success: false, error: 'Invalid request origin' });
      }

      const requestOrigins = resolveRequestOrigins(req);
      const isAllowedOrigin =
        requestOrigins.has(normalizedOrigin) ||
        env.CORS_ALLOWED_ORIGINS.includes(normalizedOrigin);
      if (!isAllowedOrigin) {
        return res.status(403).json({ success: false, error: 'Origin is not allowed' });
      }

      res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-auth-token,x-user-id,x-user-role,x-seller-id,x-request-id');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  // 3. Cookie parser for secure HTTP-only authentication tokens
  app.use(cookieParser());

  // 4. Body parsers (Support images and high-definition craft reels video uploads up to 60MB)
  const bodyLimit = '350mb';
  app.use(express.json({ limit: bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }));

  // 4. Static Uploads, Mascots & Patterns folder serving for instant delivery
  const uploadsPath = path.join(process.cwd(), 'public', 'uploads');
  const mascotPath = path.join(process.cwd(), 'public', 'mascot');
  const patternPath = path.join(process.cwd(), 'public', 'pattern');
  app.use('/uploads', express.static(uploadsPath, { maxAge: '7d', etag: true }));
  app.use('/mascot', express.static(mascotPath, { maxAge: '30d', etag: true, immutable: true }));
  app.use('/pattern', express.static(patternPath, { maxAge: '30d', etag: true, immutable: true }));

  // 5. SEO routes (Sitemap & Robots at root level)
  app.use(seoRoutes);

  // 6. Authentication Context
  app.use(authenticate);

  // 7. Initialize Database Connection Pool asynchronously
  getDatabase().catch((err: any) => {
    Logger.error('[App] Database startup error:', err?.message || err);
  });

  // 8. Health check endpoint verifying database connectivity
  const healthHandler = async (req: express.Request, res: express.Response) => {
    try {
      const { db: currentDb, isMongo: currentIsMongo } = await getDatabase();
      let dbConnected = false;
      let pingLatencyMs = 0;

      if (currentIsMongo && currentDb) {
        const start = Date.now();
        await currentDb.command({ ping: 1 });
        pingLatencyMs = Date.now() - start;
        dbConnected = true;
      }

      const isHealthy = dbConnected || env.NODE_ENV !== 'production';

      res.status(isHealthy ? 200 : 503).json({
        status: dbConnected ? 'ok' : 'degraded',
        database: dbConnected ? 'connected' : 'disconnected',
        pingMs: dbConnected ? pingLatencyMs : null,
        environment: env.NODE_ENV,
        databaseName: env.MONGODB_DB,
        timestamp: new Date().toISOString(),
        ...(!dbConnected && {
          hint: 'Ensure MONGODB_URI is set in Vercel environment variables and 0.0.0.0/0 is added in MongoDB Atlas Network Access.'
        })
      });
    } catch (err: any) {
      const isTimeout = err?.name === 'MongoServerSelectionError' || err?.message?.includes('timed out');
      res.status(503).json({
        status: 'error',
        database: 'disconnected',
        error: err?.message || 'Database connection error',
        hint: isTimeout
          ? 'MongoDB Atlas Network Access blocked: Go to cloud.mongodb.com -> Network Access -> IP Access List -> Add 0.0.0.0/0 (Allow Access from Anywhere).'
          : 'Check your MONGODB_URI credentials in Vercel project settings.'
      });
    }
  };

  app.get('/api/health', healthHandler);
  app.get('/health', healthHandler);

  // 9. API Routes with rate limiting
  app.use('/api', standardApiLimiter);

  // Dual mount (/api/xxx and /xxx) for resilience on Vercel serverless rewrites
  const routeModules = [
    { prefix: '/auth', router: authRoutes },
    { prefix: '/upload', router: uploadRoutes },
    { prefix: '/categories', router: categoryRoutes },
    { prefix: '/reels', router: reelRoutes },
    { prefix: '/chat', router: chatRoutes },
    { prefix: '/wah', router: wahContentRoutes },
    { prefix: '/products', router: productRoutes },

    { prefix: '/cart', router: cartRoutes },
    { prefix: '/orders', router: orderRoutes },
    { prefix: '/shipping', router: shippingRoutes },
    { prefix: '/payments', router: paymentRoutes },
    { prefix: '/seller', router: sellerRoutes },
    { prefix: '/seller-requests', router: sellerRequestRoutes },
    { prefix: '/notifications', router: notificationRoutes },
    { prefix: '/community', router: communityRoutes },
    { prefix: '/reports', router: reportRoutes },
    { prefix: '/admin/media', router: adminMediaRoutes },
    { prefix: '/admin', router: adminRoutes },
    { prefix: '/cloudinary', router: cloudinaryRoutes },
    { prefix: '', router: commonRoutes }
  ];

  for (const { prefix, router } of routeModules) {
    app.use(`/api${prefix}`, router);
  }

  // 10. Ensure unmatched /api/* routes always return JSON instead of Next.js HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'نقطة الاتصال المطلوبة غير موجودة',
      code: 'API_NOT_FOUND'
    });
  });

  // 11. Centralized Error Handler for API
  app.use('/api', errorHandler);

  return app;
}
