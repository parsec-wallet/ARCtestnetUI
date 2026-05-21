/** Ensures the connected wallet is on Arc Testnet, adding the chain if needed. */
import type { Eip1193Provider } from './types.js';
import { ARC_TESTNET, ARC_TESTNET_CHAIN_ID_HEX } from './chain.js';
import {
  WalletError,
  providerErrorCode,
  USER_REJECTED,
  CHAIN_NOT_ADDED,
} from './errors.js';
import { rpcRequest } from './provider.js';
import { getChainId } from './connection.js';

/**
 * Switches the wallet to Arc Testnet. If the wallet does not know the chain
 * (EIP-1193 error 4902) it is added via `wallet_addEthereumChain` and then
 * switched. A no-op when the wallet is already on Arc Testnet.
 */
export async function ensureArcTestnet(provider: Eip1193Provider): Promise<void> {
  const current = await getChainId(provider);
  if (current?.toLowerCase() === ARC_TESTNET_CHAIN_ID_HEX) return;

  try {
    await rpcRequest(provider, 'wallet_switchEthereumChain', [
      { chainId: ARC_TESTNET_CHAIN_ID_HEX },
    ]);
  } catch (err) {
    const code = providerErrorCode(err);
    if (code === CHAIN_NOT_ADDED) {
      // The wallet doesn't know Arc Testnet yet — add it, then switch.
      try {
        await rpcRequest(provider, 'wallet_addEthereumChain', [ARC_TESTNET]);
        await rpcRequest(provider, 'wallet_switchEthereumChain', [
          { chainId: ARC_TESTNET_CHAIN_ID_HEX },
        ]);
      } catch (addErr) {
        if (providerErrorCode(addErr) === USER_REJECTED) {
          throw new WalletError('REJECTED', 'You declined adding the Arc Testnet network.');
        }
        throw new WalletError(
          'WRONG_NETWORK',
          `Could not add Arc Testnet to the wallet: ${describe(addErr)}`,
        );
      }
      return;
    }
    if (code === USER_REJECTED) {
      throw new WalletError('REJECTED', 'You declined switching to Arc Testnet.');
    }
    throw new WalletError(
      'WRONG_NETWORK',
      `Could not switch the wallet to Arc Testnet: ${describe(err)}`,
    );
  }
}

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
