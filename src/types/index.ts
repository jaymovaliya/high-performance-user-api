export interface User {
    id: number;
    name: string;
    email: string;
}

export interface CacheEntry<T> {
    value: T;
    createdAt: number;
}

export interface CacheStats {
    size: number;
    hits: number;
    misses: number;
    hitRate: string;
}

export interface MetricsSnapshot {
    totalRequests: number;
    averageResponseTime: string;
    errorCount: number;
    uptime: string;
    endpoints: Record<string, EndpointMetrics>;
    cache: CacheStats;
}

export interface EndpointMetrics {
    requests: number;
    averageResponseTime: string;
    errorCount: number;
}

export interface RateLimitBucket {
    minuteTokens: number;
    minuteLastRefill: number;
    burstTokens: number;
    burstLastRefill: number;
}

export interface QueueTask<T> {
    execute: () => Promise<T>;
    resolve: (value: T) => void;
    reject: (reason: unknown) => void;
}

export interface CreateUserInput {
    name: string;
    email: string;
}