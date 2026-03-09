import { Request, Response, NextFunction } from 'express';
import { RateLimitBucket } from '../types';
import { MetricsTracker } from '../services/metricsTracker';

// Token-bucket rate limiter: 10/min and 5/10s burst. Must have a token in both buckets.
const MINUTE_WINDOW_MS = 60000;
const MINUTE_MAX_TOKENS = 10;

const BURST_WINDOW_MS = 10000;
const BURST_MAX_TOKENS = 5;

const buckets: Map<string, RateLimitBucket> = new Map();

// cleanup stale buckets periodically
const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
        if (
            now - bucket.minuteLastRefill > MINUTE_WINDOW_MS * 2 &&
            now - bucket.burstLastRefill > BURST_WINDOW_MS * 2
        ) {
            buckets.delete(key);
        }
    }
}, 60000);
cleanupInterval.unref();

function refillBucket(bucket: RateLimitBucket): void {
    const now = Date.now();

    if (now - bucket.minuteLastRefill >= MINUTE_WINDOW_MS) {
        bucket.minuteTokens = MINUTE_MAX_TOKENS;
        bucket.minuteLastRefill = now;
    }

    if (now - bucket.burstLastRefill >= BURST_WINDOW_MS) {
        bucket.burstTokens = BURST_MAX_TOKENS;
        bucket.burstLastRefill = now;
    }
}

export function createRateLimiter(metrics: MetricsTracker) {
    return function rateLimiter(req: Request, res: Response, next: NextFunction): void {
        const clientIp = req.ip ?? req.socket.remoteAddress ?? 'unknown';

        if (!buckets.has(clientIp)) {
            buckets.set(clientIp, {
                minuteTokens: MINUTE_MAX_TOKENS,
                minuteLastRefill: Date.now(),
                burstTokens: BURST_MAX_TOKENS,
                burstLastRefill: Date.now(),
            });
        }

        const bucket = buckets.get(clientIp)!;
        refillBucket(bucket);

        if (bucket.minuteTokens <= 0 || bucket.burstTokens <= 0) {
            const minuteRetry = Math.max(
                0,
                Math.ceil((MINUTE_WINDOW_MS - (Date.now() - bucket.minuteLastRefill)) / 1000)
            );
            const burstRetry = Math.max(
                0,
                Math.ceil((BURST_WINDOW_MS - (Date.now() - bucket.burstLastRefill)) / 1000)
            );
            const retryAfter = Math.min(minuteRetry, burstRetry) || 1;

            metrics.recordRequest(`${req.method} ${req.originalUrl}`, 0, 429);

            res.set('Retry-After', String(retryAfter));
            res.status(429).json({
                error: 'Rate limit exceeded',
                retryAfterSeconds: retryAfter,
            });
            return;
        }

        bucket.minuteTokens--;
        bucket.burstTokens--;

        res.set('X-RateLimit-Limit', String(MINUTE_MAX_TOKENS));
        res.set('X-RateLimit-Remaining', String(bucket.minuteTokens));
        res.set('X-RateLimit-Burst-Remaining', String(bucket.burstTokens));

        next();
    };
}
