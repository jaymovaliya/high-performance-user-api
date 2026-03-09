import { QueueTask } from '../types';

export class RequestQueue {
    private queue: QueueTask<unknown>[] = [];
    private activeCount: number = 0;
    private readonly concurrencyLimit: number;

    // map of pending promises
    private inflight: Map<string, Promise<unknown>> = new Map();

    constructor(concurrencyLimit: number = 5) {
        this.concurrencyLimit = concurrencyLimit;
    }

    // enqueue task
    enqueue<T>(task: () => Promise<T>, key?: string): Promise<T> {
        // coalesce
        if (key && this.inflight.has(key)) {
            return this.inflight.get(key) as Promise<T>;
        }

        const promise = new Promise<T>((resolve, reject) => {
            this.queue.push({
                execute: task as () => Promise<unknown>,
                resolve: resolve as (value: unknown) => void,
                reject,
            });
        });

        if (key) {
            this.inflight.set(key, promise);
            promise.finally(() => {
                this.inflight.delete(key);
            });
        }
        this.processNext();

        return promise;
    }


    private processNext(): void {
        if (this.activeCount >= this.concurrencyLimit || this.queue.length === 0) {
            return;
        }

        const task = this.queue.shift()!;
        this.activeCount++;

        task
            .execute()
            .then((result) => task.resolve(result))
            .catch((err) => task.reject(err))
            .finally(() => {
                this.activeCount--;
                this.processNext();
            });
    }


    get pendingCount(): number {
        return this.queue.length;
    }


    get runningCount(): number {
        return this.activeCount;
    }
}
