# High Performance User API Project

An expert-level Express.js API built with TypeScript that demonstrates advanced caching strategies, rate limiting, and asynchronous processing for high-performance user data serving.

## Setup & Run

Requires Node.js 18+ and pnpm.

```bash
pnpm install
pnpm dev
```

This will run the dev server on `http://localhost:3000`.

## How it works

### Caching

I built a custom LRU (Least Recently Used) cache using a standard JS Map so `get` and `set` operations are O(1). the cache holds up to 100 entries max. items expire after 60 seconds (ttl). a background task also sweeps expired items every 10s to free memory.

### Rate Limiting

There's a token bucket rate limiter middleware to control traffic per IP. it enforces two rules:

- 10 requests max per minute
- 5 requests burst limit per 10 seconds

a request only goes through if both buckets have tokens. rate limit info is sent back in the headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, etc). if you get rate limited, it returns a 429 status. rate limiting is only applied to the `/users` routes — admin endpoints like `/cache` and `/metrics` are exempted.

### Async Queue

Fetching a user from the mock DB takes 200ms. to prevent blocking and handle concurrent requests efficiently, database calls go through a custom queue.

- Restricts concurrent DB fetches to a max of 5.
- Coalesces requests: if multiple clients request the same user ID at the exact same time, it only does one DB fetch and resolves all pending promises with the same result.

## Endpoints

**Get User**
`GET /users/:id`
Fetches a user by ID. hits the cache first, otherwise queues a DB read.

```bash
curl http://localhost:3000/users/1
```

Response (200):
```json
{ "data": { "id": 1, "name": "John Doe", "email": "john@example.com" } }
```

---

**Create User**
`POST /users`
Creates a new user and adds them directly to the cache.

```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "test user", "email": "test@example.com"}'
```

Response (201):
```json
{ "data": { "id": 4, "name": "test user", "email": "test@example.com" }, "message": "User created successfully." }
```

---

**Clear Cache**
`DELETE /cache`
Wipes the whole cache and resets statistics.

```bash
curl -X DELETE http://localhost:3000/cache
```

Response (200):
```json
{ "message": "Cache cleared successfully." }
```

---

**Cache Status**
`GET /cache/status`
View cache hits, misses, hit rate, current size, and average response time.

```bash
curl http://localhost:3000/cache/status
```

Response (200):
```json
{ "cacheSize": 3, "cacheHits": 12, "cacheMisses": 3, "hitRate": "80.0%", "averageResponseTime": "45.20ms" }
```

---

**Metrics**
`GET /metrics`
Returns stats about the API (total requests, avg response time, endpoints breakdown, error counts, uptime, and cache stats).

```bash
curl http://localhost:3000/metrics
```

---

**Health**
`GET /health`
Basic server health check.

```bash
curl http://localhost:3000/health
```

## Testing Rate Limiter

The easiest way to test the burst rate limiter is to spam requests:

```bash
for i in {1..12}; do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/users/1; done
```

You'll see 200s and then 429s once the 5-request burst limit is hit.
