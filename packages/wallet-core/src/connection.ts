/** Wallet connection: account access, chain id reads, and event subscriptions. */
import { getAddress } from 'ethers';
import type { Eip1193Provider } from './types.js';
import { WalletError, providerErrorCode, USER_REJECTED } from './errors.js';
import { rpcRequest, subscribe } from './provider.js';

/**
 * Requests account access and returns the primary account, checksummed.
 * Throws {@link WalletError} on rejection or when no account is available.
 */
export async function connect(provider: Eip1193Provider): Promise<string> {
  let accounts: string[];
  try {
    accounts = await rpcRequest<string[]>(provider, 'eth_requestAccounts');
  } catch (err) {
    if (providerErrorCode(err) === USER_REJECTED) {
      throw new WalletError('REJECTED', 'You declined the wallet connection request.');
    }
    throw new WalletError('UNKNOWN', `Wallet connection failed: ${describe(err)}`);
  }
  const [first] = accounts ?? [];
  if (!first) {
    throw new WalletError('NO_ACCOUNTS', 'The wallet returned no accounts.');
  }
  return getAddress(first);
}

/** Reads the wallet's current chain id (hex string, e.g. `0x4cef52`). */
export function getChainId(provider: Eip1193Provider): Promise<string> {
  return rpcRequest<string>(provider, 'eth_chainId');
}

/** Subscribes to account changes. Returns an unsubscribe function. */
export function onAccountsChanged(
  provider: Eip1193Provider,
  handler: (accounts: string[]) => void,
): () => void {
  return subscribe(provider, 'accountsChanged', (...args) => {
    handler((args[0] as string[]) ?? []);
  });
}

/** Subscribes to chain changes. Returns an unsubscribe function. */
export function onChainChanged(
  provider: Eip1193Provider,
  handler: (chainId: string) => void,
): () => void {
  return subscribe(provider, 'chainChanged', (...args) => {
    handler(String(args[0] ?? ''));
  });
}

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
