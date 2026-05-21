/** Per-address claim cooldown and per-IP request rate limiting. */
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { FaucetError } from './errors.js';

/** address (lower-cased) -> epoch ms of last successful claim. */
const lastClaim = new Map<string, number>();

/**
 * Throws {@link FaucetError} `RATE_LIMITED` if the address claimed within the
 * configured cooldown window.
 */
export function assertNotOnCooldown(address: string): void {
  const last = lastClaim.get(address.toLowerCase());
  if (last === undefined) return;
  const elapsed = Date.now() - last;
  if (elapsed < config.CLAIM_COOLDOWN_MS) {
    const retrySeconds = Math.ceil((config.CLAIM_COOLDOWN_MS - elapsed) / 1000);
    throw new FaucetError(
      'RATE_LIMITED',
      `This address is on cooldown. Try again in ${retrySeconds}s.`,
      429,
    );
  }
}

/** Records a successful claim, starting the cooldown for the address. */
export function recordClaim(address: string): void {
  lastClaim.set(address.toLowerCase(), Date.now());
}

/** Per-IP rate limiter middleware applied to the faucet endpoints. */
export const ipRateLimiter = rateLimit({
  windowMs: config.IP_RATE_LIMIT_WINDOW_MS,
  max: config.IP_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', message: 'Too many requests from this IP. Slow down.' },
});
