/**
 * Single-use challenge nonce store.
 *
 * Each challenge binds a nonce to a specific address and to the exact message
 * the user must sign. `consumeNonce` enforces single use (replay protection)
 * and expiry. In-memory by design for a testnet faucet — the public API here
 * is the only thing a Redis-backed implementation would need to preserve.
 */
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { FaucetError } from './errors.js';

interface NonceEntry {
  /** Lower-cased address the challenge was issued for. */
  address: string;
  /** The exact string the user must sign. */
  message: string;
  issuedAt: number;
  expiresAt: number;
  used: boolean;
}

const store = new Map<string, NonceEntry>();

export interface IssuedChallenge {
  nonce: string;
  message: string;
  issuedAt: number;
  expiresAt: number;
}

/** Builds the human-readable message the wallet will sign. */
function buildMessage(address: string, nonce: string, issuedAt: number): string {
  return [
    'Arc Testnet Faucet — token claim request',
    '',
    `Address: ${address}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date(issuedAt).toISOString()}`,
    'Intent: Request testnet USDC on Arc Testnet (chain 5042002).',
    'Signing this message proves control of the address. It authorizes no transfer of your funds.',
  ].join('\n');
}

/** Issues a fresh single-use challenge for the given (checksummed) address. */
export function issueChallenge(address: string): IssuedChallenge {
  const nonce = randomUUID();
  const issuedAt = Date.now();
  const expiresAt = issuedAt + config.NONCE_TTL_MS;
  const message = buildMessage(address, nonce, issuedAt);

  store.set(nonce, {
    address: address.toLowerCase(),
    message,
    issuedAt,
    expiresAt,
    used: false,
  });

  return { nonce, message, issuedAt, expiresAt };
}

/**
 * Validates and consumes a nonce. Throws a {@link FaucetError} if the nonce is
 * unknown, expired, already used, or was issued for a different address.
 * On success the nonce is marked used and the stored entry is returned.
 */
export function consumeNonce(nonce: string, address: string): NonceEntry {
  const entry = store.get(nonce);
  if (!entry) {
    throw new FaucetError('NONCE_UNKNOWN', 'Unknown challenge nonce. Request a new challenge.', 400);
  }
  if (entry.used) {
    throw new FaucetError('NONCE_USED', 'This challenge has already been used.', 409);
  }
  if (Date.now() > entry.expiresAt) {
    store.delete(nonce);
    throw new FaucetError('NONCE_EXPIRED', 'Challenge expired. Request a new challenge.', 400);
  }
  if (entry.address !== address.toLowerCase()) {
    throw new FaucetError(
      'ADDRESS_MISMATCH',
      'Challenge was issued for a different address.',
      400,
    );
  }
  entry.used = true;
  return entry;
}

/** Periodically evicts expired nonces. Returns the interval handle. */
export function startNonceSweeper(): NodeJS.Timeout {
  const handle = setInterval(() => {
    const now = Date.now();
    for (const [nonce, entry] of store) {
      if (now > entry.expiresAt) store.delete(nonce);
    }
  }, 60_000);
  handle.unref();
  return handle;
}
