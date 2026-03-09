import { EndpointMetrics, MetricsSnapshot, CacheStats } from '../types';

export class MetricsTracker {
    private totalRequests: number = 0;
    private totalResponseTime: number = 0;
    private errorCount: number = 0;
    private startTime: number = Date.now();
    private endpoints: Map<string, { requests: number; totalTime: number; errors: number }> =
        new Map();

    recordRequest(endpoint: string, durationMs: number, statusCode: number): void {
        this.totalRequests++;
        this.totalResponseTime += durationMs;

        if (statusCode >= 400) {
            this.errorCount++;
        }

        const entry = this.endpoints.get(endpoint) ?? { requests: 0, totalTime: 0, errors: 0 };
        entry.requests++;
        entry.totalTime += durationMs;
        if (statusCode >= 400) {
            entry.errors++;
        }
        this.endpoints.set(endpoint, entry);
    }

    getMetrics(cacheStats?: CacheStats): MetricsSnapshot {
        const uptimeMs = Date.now() - this.startTime;
        const avgResponseTime =
            this.totalRequests > 0 ? this.totalResponseTime / this.totalRequests : 0;

        const endpointMetrics: Record<string, EndpointMetrics> = {};
        for (const [key, val] of this.endpoints) {
            endpointMetrics[key] = {
                requests: val.requests,
                averageResponseTime: `${(val.requests > 0 ? val.totalTime / val.requests : 0).toFixed(2)}ms`,
                errorCount: val.errors,
            };
        }

        return {
            totalRequests: this.totalRequests,
            averageResponseTime: `${avgResponseTime.toFixed(2)}ms`,
            errorCount: this.errorCount,
            uptime: this.formatUptime(uptimeMs),
            endpoints: endpointMetrics,
            cache: cacheStats ?? { size: 0, hits: 0, misses: 0, hitRate: '0.0%' },
        };
    }

    private formatUptime(ms: number): string {
        const seconds = Math.floor(ms / 1000) % 60;
        const minutes = Math.floor(ms / 60000) % 60;
        const hours = Math.floor(ms / 3600000);
        return `${hours}h ${minutes}m ${seconds}s`;
    }
}