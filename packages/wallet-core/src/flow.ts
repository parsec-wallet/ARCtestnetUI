/**
 * End-to-end claim automation — the single function behind the "one-click"
 * button. It supports three recipient modes:
 *
 *  - `connected` — claim into an existing EIP-1193 wallet (connect + sign);
 *  - `generated` — claim into a wallet generated in the browser (signs with the
 *    generated key locally — the key never leaves the browser);
 *  - `address`   — claim into a plain address with no signature (unverified).
 */
import { getAddress } from 'ethers';
import type { Eip1193Provider } from './types.js';
import { connect } from './connection.js';
import { ensureArcTestnet } from './network.js';
import { signClaimMessage } from './signing.js';
import { generatedSigner } from './walletGen.js';
import { requestChallenge, submitClaim } from './faucetClient.js';
import { explorerTxUrl } from './chain.js';
import { WalletError, providerErrorCode, USER_REJECTED } from './errors.js';

/** Stages of the claim flow. */
export type ClaimState =
  | 'idle'
  | 'connecting'
  | 'switching-network'
  | 'awaiting-signature'
  | 'pending'
  | 'confirmed'
  | 'failed';

/**
 * Who receives the tokens, and how control of the address is proven:
 *  - `connected` signs via the wallet's EIP-1193 provider;
 *  - `generated` signs locally with an in-browser generated key;
 *  - `address` does not sign — an unverified, rate-limited claim.
 */
export type Recipient =
  | { kind: 'connected'; provider: Eip1193Provider }
  | { kind: 'generated'; privateKey: string }
  | { kind: 'address'; address: string };

/** A state-transition event emitted as the flow progresses. */
export interface ClaimStateEvent {
  state: ClaimState;
  address?: string;
  txHash?: string;
  explorerUrl?: string;
  amount?: string;
  /** Whether the claim was signature-verified (state `confirmed`). */
  verified?: boolean;
  error?: string;
}

/** Options for {@link runClaimFlow}. */
export interface RunClaimFlowOptions {
  /** The recipient mode. */
  recipient: Recipient;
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
  verified: boolean;
}

/**
 * Runs the full automated claim for the chosen {@link Recipient}. Emits a
 * {@link ClaimStateEvent} for every transition via `onState`. Resolves with the
 * {@link ClaimResult} on success, or rejects with a {@link WalletError} (after
 * emitting a `failed` event).
 */
export async function runClaimFlow(options: RunClaimFlowOptions): Promise<ClaimResult> {
  const { recipient, faucetBaseUrl, onState } = options;
  const emit = (event: ClaimStateEvent): void => onState?.(event);

  try {
    let address: string;
    let sign: ((message: string) => Promise<string>) | undefined;

    if (recipient.kind === 'connected') {
      emit({ state: 'connecting' });
      address = await connect(recipient.provider);
      emit({ state: 'switching-network', address });
      await ensureArcTestnet(recipient.provider);
      sign = (message) => signClaimMessage(recipient.provider, address, message);
    } else if (recipient.kind === 'generated') {
      const signer = generatedSigner(recipient.privateKey);
      address = signer.address;
      sign = (message) => signer.signMessage(message);
    } else {
      try {
        address = getAddress(recipient.address);
      } catch {
        throw new WalletError('UNKNOWN', `Invalid recipient address: ${recipient.address}`);
      }
    }

    const challenge = await requestChallenge(faucetBaseUrl, address);

    let signature: string | undefined;
    if (sign) {
      emit({ state: 'awaiting-signature', address });
      signature = await sign(challenge.message);
    }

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
      verified: claim.verified,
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
