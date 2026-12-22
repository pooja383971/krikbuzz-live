/**
 * Thread-safe (single-process) sliding-window rate limiter.
 * Stores timestamps per key (e.g., userId for chat: max 5 per 10 seconds).
 * Easily replaceable with Redis sorted sets (ZREMRANGEBYSCORE/ZADD/ZCARD) for multi-instance scale.
 */
export class SlidingWindowRateLimiter {
  private buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, now: number = Date.now()): { allowed: boolean; retryAfterMs: number; remaining: number } {
    const cutoff = now - this.windowMs;
    const history = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);

    if (history.length >= this.maxRequests) {
      const oldest = history[0] ?? now;
      const retryAfterMs = Math.max(0, oldest + this.windowMs - now);
      this.buckets.set(key, history);
      return { allowed: false, retryAfterMs, remaining: 0 };
    }

    history.push(now);
    this.buckets.set(key, history);
    return {
      allowed: true,
      retryAfterMs: 0,
      remaining: Math.max(0, this.maxRequests - history.length),
    };
  }

  reset(key?: string): void {
    if (key) {
      this.buckets.delete(key);
    } else {
      this.buckets.clear();
    }
  }

  /** Periodic cleanup to avoid unbounded memory growth */
  prune(now: number = Date.now()): void {
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, active);
      }
    }
  }
}
