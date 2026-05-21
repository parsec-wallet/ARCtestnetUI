/** Typed faucet error carrying an API error code and an HTTP status. */
import type { ErrorCode } from '@arc-faucet/shared';

export class FaucetError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'FaucetError';
  }
}

/** Safely extracts a human-readable message from an unknown thrown value. */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}
