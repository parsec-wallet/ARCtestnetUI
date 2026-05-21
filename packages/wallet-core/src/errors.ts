/** Typed errors surfaced by the wallet module. */
import type { ErrorCode } from '@arc-faucet/shared';

export type WalletErrorKind =
  | 'NO_WALLET'
  | 'NO_ACCOUNTS'
  | 'REJECTED'
  | 'WRONG_NETWORK'
  | 'NETWORK'
  | 'FAUCET'
  | 'UNKNOWN';

/** An error from the wallet, network switch, or faucet interaction. */
export class WalletError extends Error {
  constructor(
    public readonly kind: WalletErrorKind,
    message: string,
    /** Present when the error originated from the faucet API. */
    public readonly faucetCode?: ErrorCode,
  ) {
    super(message);
    this.name = 'WalletError';
  }
}

/** EIP-1193 error code for "user rejected the request". */
export const USER_REJECTED = 4001;
/** EIP-1193 error code for "unrecognized chain". */
export const CHAIN_NOT_ADDED = 4902;

/** Extracts a numeric provider error code, if present. */
export function providerErrorCode(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'number') return code;
  }
  return undefined;
}
