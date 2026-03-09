import { Router, Request, Response } from 'express';
import { MetricsTracker } from '../services/metricsTracker';
import { LRUCache } from '../cache/LRUCache';
import { User } from '../types';

export function createMetricsRoutes(
    metrics: MetricsTracker,
    cache: LRUCache<User>
): Router {
    const router = Router();

    router.get('/', (_req: Request, res: Response): void => {
        const cacheStats = cache.getStats();
        res.json(metrics.getMetrics(cacheStats));
    });

    return router;
}
