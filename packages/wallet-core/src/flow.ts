/**
 * End-to-end claim automation — the single function behind the "one-click"
 * button. Drives: connect -> ensure Arc Testnet -> request challenge ->
 * sign -> submit claim -> resolve with the confirmed transaction.
 */
import type { Eip1193Provider } from './types.js';
import { connect } from './connection.js';
import { ensureArcTestnet } from './network.js';
import { signClaimMessage } from './signing.js';
import { requestChallenge, submitClaim } from './faucetClient.js';
import { explorerTxUrl } from './chain.js';
import { WalletError, providerErrorCode, USER_REJECTED } from './errors.js';

/** Stages of the claim flow, in order. */
export type ClaimState =
  | 'idle'
  | 'connecting'
  | 'switching-network'
  | 'awaiting-signature'
  | 'pending'
  | 'confirmed'
  | 'failed';

/** A state-transition event emitted as the flow progresses. */
export interface ClaimStateEvent {
  state: ClaimState;
  /** The connected address, once known. */
  address?: string;
  /** Confirmed transaction hash (state `confirmed`). */
  txHash?: string;
  /** Explorer link to the transaction (state `confirmed`). */
  explorerUrl?: string;
  /** USDC amount received (state `confirmed`). */
  amount?: string;
  /** Human-readable error (state `failed`). */
  error?: string;
}

/** Options for {@link runClaimFlow}. */
export interface RunClaimFlowOptions {
  /** The EIP-1193 provider of the chosen wallet (e.g. a discovery result). */
  provider: Eip1193Provider;
  /** Base URL of the faucet server, e.g. `http://localhost:8787`. */
  faucetBaseUrl: string;
  /** Optional callback invoked on every state transition. */
  onState?: (event: ClaimStateEvent) => void;
}

/** The successful result of a claim. */
export interface ClaimResult {
  address: string;
  txHash: string;
  explorerUrl: string;
  amount: string;
}

/**
 * Runs the full automated claim. Emits a {@link ClaimStateEvent} for every
 * transition via `onState`. Resolves with the {@link ClaimResult} on success,
 * or rejects with a {@link WalletError} (after emitting a `failed` event).
 */
export async function runClaimFlow(options: RunClaimFlowOptions): Promise<ClaimResult> {
  const { provider, faucetBaseUrl, onState } = options;
  const emit = (event: ClaimStateEvent): void => onState?.(event);

  try {
    emit({ state: 'connecting' });
    const address = await connect(provider);

    emit({ state: 'switching-network', address });
    await ensureArcTestnet(provider);

    emit({ state: 'awaiting-signature', address });
    const challenge = await requestChallenge(faucetBaseUrl, address);
    const signature = await signClaimMessage(provider, address, challenge.message);

    // The faucet sends USDC and waits for on-chain confirmation before
    // responding, so this single await covers the whole pending period.
    emit({ state: 'pending', address });
    const claim = await submitClaim(faucetBaseUrl, {
      address,
      nonce: challenge.nonce,
      signature,
    });

    const result: ClaimResult = {
      address,
      txHash: claim.txHash,
      explorerUrl: claim.explorerUrl || explorerTxUrl(claim.txHash),
      amount: claim.amount,
    };
    emit({ state: 'confirmed', ...result });
    return result;
  } catch (err) {
    const walletError = toWalletError(err);
    emit({ state: 'failed', error: walletError.message });
    throw walletError;
  }
}

/** Normalizes any thrown value into a {@link WalletError}. */
function toWalletError(err: unknown): WalletError {
  if (err instanceof WalletError) return err;
  if (providerErrorCode(err) === USER_REJECTED) {
    return new WalletError('REJECTED', 'The request was rejected in the wallet.');
  }
  return new WalletError('UNKNOWN', err instanceof Error ? err.message : String(err));
}
