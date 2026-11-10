/**
 * Rate limiting. In-memory for dev/single instance; swap for an Upstash-backed
 * implementation of the same interface in production (see docs/DEPLOY.md).
 */
export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface RateLimiter {
  limit(key: string, max: number, windowMs: number): Promise<RateLimitResult>;
}

export class MemoryRateLimiter implements RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private now: () => number = Date.now) {}

  async limit(key: string, max: number, windowMs: number): Promise<RateLimitResult> {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < windowMs);
    if (recent.length >= max) {
      this.hits.set(key, recent);
      return { ok: false, remaining: 0, retryAfterMs: windowMs - (t - recent[0]) };
    }
    recent.push(t);
    this.hits.set(key, recent);
    return { ok: true, remaining: max - recent.length, retryAfterMs: 0 };
  }
}

const g = globalThis as unknown as { rateLimiter?: RateLimiter };
export const rateLimiter: RateLimiter = g.rateLimiter ?? (g.rateLimiter = new MemoryRateLimiter());
