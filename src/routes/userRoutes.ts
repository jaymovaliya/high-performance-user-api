import { Router, Request, Response } from 'express';
import { LRUCache } from '../cache/LRUCache';
import { RequestQueue } from '../services/requestQueue';
import { getUserById, createUser } from '../services/mockDatabase';
import { User, CreateUserInput } from '../types';
import { MetricsTracker } from '../services/metricsTracker';

export function createUserRoutes(
    cache: LRUCache<User>,
    queue: RequestQueue,
    metrics: MetricsTracker
): Router {
    const router = Router();

    // GET user by id
    router.get('/:id', async (req: Request, res: Response): Promise<void> => {
        const start = Date.now();
        const rawId = req.params.id;
        const id = parseInt(Array.isArray(rawId) ? rawId[0] : rawId, 10);

        if (isNaN(id) || id <= 0 || String(id) !== rawId) {
            const duration = Date.now() - start;
            metrics.recordRequest('GET /users/:id', duration, 400);
            res.status(400).json({ error: 'Invalid user ID. Must be a positive integer.' });
            return;
        }

        const cacheKey = `user:${id}`;

        const cached = cache.get(cacheKey);
        if (cached) {
            const duration = Date.now() - start;
            metrics.recordRequest('GET /users/:id', duration, 200);
            res.json({
                data: cached,
            });
            return;
        }

        try {
            const user = await queue.enqueue<User | null>(
                () => getUserById(id),
                cacheKey
            );

            if (!user) {
                const duration = Date.now() - start;
                metrics.recordRequest('GET /users/:id', duration, 404);
                res.status(404).json({
                    error: 'User not found',
                    message: `No user exists with ID ${id}.`,
                });
                return;
            }

            cache.set(cacheKey, user);

            const duration = Date.now() - start;
            metrics.recordRequest('GET /users/:id', duration, 200);
            res.json({
                data: user,
            });
        } catch (err) {
            const duration = Date.now() - start;
            metrics.recordRequest('GET /users/:id', duration, 500);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // POST new user
    router.post('/', async (req: Request, res: Response): Promise<void> => {
        const start = Date.now();
        const { name, email } = req.body as CreateUserInput;

        if (!name || !email) {
            const duration = Date.now() - start;
            metrics.recordRequest('POST /users', duration, 400);
            res.status(400).json({
                error: 'Validation error',
                message: 'Both "name" and "email" fields are required.',
            });
            return;
        }

        if (name.length > 100 || email.length > 255) {
            const duration = Date.now() - start;
            metrics.recordRequest('POST /users', duration, 400);
            res.status(400).json({
                error: 'Validation error',
                message: 'Name must be under 100 characters and email under 255.',
            });
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            const duration = Date.now() - start;
            metrics.recordRequest('POST /users', duration, 400);
            res.status(400).json({
                error: 'Validation error',
                message: 'Invalid email format.',
            });
            return;
        }

        try {
            const newUser = await queue.enqueue<User>(
                () => createUser({ name, email }),
                `create:${email}`
            );

            cache.set(`user:${newUser.id}`, newUser);

            const duration = Date.now() - start;
            metrics.recordRequest('POST /users', duration, 201);
            res.status(201).json({
                data: newUser,
                message: 'User created successfully.',
            });
        } catch (err) {
            const duration = Date.now() - start;
            metrics.recordRequest('POST /users', duration, 500);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    return router;
}
