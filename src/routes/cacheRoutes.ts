import { Router, Request, Response } from 'express';
import { LRUCache } from '../cache/LRUCache';
import { MetricsTracker } from '../services/metricsTracker';
import { User } from '../types';

export function createCacheRoutes(cache: LRUCache<User>, metrics: MetricsTracker): Router {
    const router = Router();

    // clear cache
    router.delete('/', (_req: Request, res: Response): void => {
        cache.clear();
        res.json({
            message: 'Cache cleared successfully.',
        });
    });

    // cache status
    router.get('/status', (_req: Request, res: Response): void => {
        const stats = cache.getStats();
        const metricsData = metrics.getMetrics();
        res.json({
            cacheSize: stats.size,
            cacheHits: stats.hits,
            cacheMisses: stats.misses,
            hitRate: stats.hitRate,
            averageResponseTime: metricsData.averageResponseTime,
        });
    });

    return router;
}
