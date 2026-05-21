/**
 * viem-based wallet generation.
 *
 * Used in two places:
 *  - a CLI script generates the project's throwaway treasury wallet;
 *  - the widget generates a wallet *in the participant's browser* when they
 *    have no wallet of their own.
 *
 * Generation is local and deterministic-free: a private key is never derived
 * from, transmitted to, or stored by any server. See SECURITY.md.
 */
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { WalletError } from './errors.js';

const PRIVATE_KEY_RE = /^0x[0-9a-fA-F]{64}$/;

/** A freshly generated keypair. */
export interface GeneratedWallet {
  address: string;
  /** 0x-prefixed 32-byte private key. Treat as a secret — never transmit it. */
  privateKey: string;
}

/** A signer backed by an in-memory private key (a generated wallet). */
export interface GeneratedSigner {
  address: string;
  /** Signs an EIP-191 personal message — verifiable by `ethers.verifyMessage`. */
  signMessage(message: string): Promise<string>;
}

/** Generates a brand-new random EVM wallet. Runs fully locally (browser or Node). */
export function generateWallet(): GeneratedWallet {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  return { address: account.address, privateKey };
}

/** Builds a message signer from a private key. Throws on a malformed key. */
export function generatedSigner(privateKey: string): GeneratedSigner {
  if (!PRIVATE_KEY_RE.test(privateKey)) {
    throw new WalletError('UNKNOWN', 'Invalid private key: expected 0x + 64 hex characters.');
  }
  const account = privateKeyToAccount(privateKey as `0x${string}`);
  return {
    address: account.address,
    signMessage: (message: string) => account.signMessage({ message }),
  };
}
