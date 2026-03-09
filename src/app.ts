import express, { Express } from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { LRUCache } from './cache/LRUCache';
import { RequestQueue } from './services/requestQueue';
import { MetricsTracker } from './services/metricsTracker';
import { createRateLimiter } from './middleware/rateLimiter';
import { createUserRoutes } from './routes/userRoutes';
import { createCacheRoutes } from './routes/cacheRoutes';
import { createMetricsRoutes } from './routes/metricsRoutes';
import { User } from './types';

const cache = new LRUCache<User>(100, 60000);
const queue = new RequestQueue(5);
const metrics = new MetricsTracker();
const app: Express = express();

// Middlewares
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// logger
app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// user routes with rate limiting
app.use('/users', createRateLimiter(metrics), createUserRoutes(cache, queue, metrics));

// cache routes
app.use('/cache', createCacheRoutes(cache, metrics));
app.use('/metrics', createMetricsRoutes(metrics, cache));

// health check
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export { app, cache };