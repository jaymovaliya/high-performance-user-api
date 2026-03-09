import { CacheEntry, CacheStats } from '../types';

// simple LRU cache
export class LRUCache<T> {
    private cache: Map<string, CacheEntry<T>>;
    private readonly maxSize: number;
    private readonly ttlMs: number;
    private hits: number = 0;
    private misses: number = 0;
    private cleanupInterval: NodeJS.Timeout;

    constructor(maxSize: number = 100, ttlMs: number = 60000) {
        this.cache = new Map();
        this.maxSize = maxSize;
        this.ttlMs = ttlMs;

        // Background task: sweep stale entries every 10 seconds
        this.cleanupInterval = setInterval(() => {
            this.sweepExpired();
        }, 10000);

        this.cleanupInterval.unref();
    }

    get(key: string): T | undefined {
        const entry = this.cache.get(key);

        if (!entry) {
            this.misses++;
            return undefined;
        }

        // Check TTL expiration
        if (Date.now() - entry.createdAt > this.ttlMs) {
            this.cache.delete(key);
            this.misses++;
            return undefined;
        }

        // Bump to most-recently-used by re-inserting
        this.cache.delete(key);
        this.cache.set(key, entry);
        this.hits++;

        return entry.value;
    }


    set(key: string, value: T): void {
        if (this.cache.has(key)) {
            this.cache.delete(key);
        }

        // Evict LRU (first entry in the Map) if at capacity
        if (this.cache.size >= this.maxSize) {
            const lruKey = this.cache.keys().next().value;
            if (lruKey !== undefined) {
                this.cache.delete(lruKey);
            }
        }

        this.cache.set(key, { value, createdAt: Date.now() });
    }


    has(key: string): boolean {
        const entry = this.cache.get(key);
        if (!entry) return false;

        if (Date.now() - entry.createdAt > this.ttlMs) {
            this.cache.delete(key);
            return false;
        }

        return true;
    }


    delete(key: string): boolean {
        return this.cache.delete(key);
    }


    clear(): void {
        this.cache.clear();
        this.hits = 0;
        this.misses = 0;
    }


    getStats(): CacheStats {
        const total = this.hits + this.misses;
        return {
            size: this.cache.size,
            hits: this.hits,
            misses: this.misses,
            hitRate: total > 0 ? `${((this.hits / total) * 100).toFixed(1)}%` : '0.0%',
        };
    }

    private sweepExpired(): void {
        const now = Date.now();
        for (const [key, entry] of this.cache) {
            if (now - entry.createdAt > this.ttlMs) {
                this.cache.delete(key);
            }
        }
    }

    // cleanup on shutdown
    destroy(): void {
        clearInterval(this.cleanupInterval);
    }
}
