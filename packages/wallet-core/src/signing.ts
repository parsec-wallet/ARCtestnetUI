/** Request signing via EIP-191 `personal_sign`. */
import { hexlify, toUtf8Bytes } from 'ethers';
import type { Eip1193Provider } from './types.js';
import { WalletError, providerErrorCode, USER_REJECTED } from './errors.js';
import { rpcRequest } from './provider.js';

/**
 * Signs the faucet challenge message with `personal_sign`. The message is
 * hex-encoded before signing — the most broadly compatible form across
 * wallets. Parameter order is `[data, address]` per EIP-1193.
 */
export async function signClaimMessage(
  provider: Eip1193Provider,
  address: string,
  message: string,
): Promise<string> {
  const hexMessage = hexlify(toUtf8Bytes(message));
  try {
    return await rpcRequest<string>(provider, 'personal_sign', [hexMessage, address]);
  } catch (err) {
    if (providerErrorCode(err) === USER_REJECTED) {
      throw new WalletError('REJECTED', 'You declined signing the claim request.');
    }
    throw new WalletError(
      'UNKNOWN',
      `Signing failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
