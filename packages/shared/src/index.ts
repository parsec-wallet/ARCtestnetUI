/**
 * Shared request/response contract between the agnostic wallet module
 * (`@arc-faucet/wallet-core`) and the automated faucet API (`faucet-server`).
 *
 * The faucet flow is a two-step challenge/claim handshake:
 *   1. POST /api/faucet/challenge { address }      -> ChallengeResponse
 *   2. user signs ChallengeResponse.message with their wallet
 *   3. POST /api/faucet/claim    { address, nonce, signature } -> ClaimResponse
 */

/** Error codes returned by the faucet API. The client maps these to messages. */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'INVALID_SIGNATURE'
  | 'ADDRESS_MISMATCH'
  | 'NONCE_UNKNOWN'
  | 'NONCE_EXPIRED'
  | 'NONCE_USED'
  | 'RATE_LIMITED'
  | 'TREASURY_INSUFFICIENT'
  | 'RPC_ERROR';

/** Body of `POST /api/faucet/challenge`. */
export interface ChallengeRequest {
  /** The EVM address that intends to claim tokens. */
  address: string;
}

/**
 * Response of `POST /api/faucet/challenge`.
 *
 * `message` is the exact, human-readable string the user must sign. It is
 * assembled server-side and stored against `nonce` so the client and server
 * can never disagree on what was signed.
 */
export interface ChallengeResponse {
  /** Single-use, server-generated nonce (UUID). */
  nonce: string;
  /** The full string the wallet must `personal_sign`. */
  message: string;
  /** Unix epoch ms when the challenge was issued. */
  issuedAt: number;
  /** Unix epoch ms after which the challenge is rejected. */
  expiresAt: number;
}

/**
 * Body of `POST /api/faucet/claim`.
 *
 * `signature` is optional. When present, the server recovers the signer and
 * requires it to equal `address` — a *verified* claim (used by the connect-a-
 * wallet and generate-a-wallet recipient modes). When absent, the claim is
 * *unverified* (the enter-an-address recipient mode) and relies solely on the
 * single-use nonce and rate limiting.
 */
export interface ClaimRequest {
  /** The address to receive tokens; must equal the recovered signer if signed. */
  address: string;
  /** The nonce from a prior ChallengeResponse. */
  nonce: string;
  /** Optional `personal_sign` signature over ChallengeResponse.message. */
  signature?: string;
}

/** Successful response of `POST /api/faucet/claim`. */
export interface ClaimResponse {
  status: 'confirmed';
  /** The Arc Testnet transaction hash. */
  txHash: string;
  /** Direct link to the transaction on the Arc Testnet explorer. */
  explorerUrl: string;
  /** The USDC amount sent, as a decimal string (e.g. "0.5"). */
  amount: string;
  /** The address the tokens were sent to. */
  recipient: string;
  /** True when the recipient proved address control with a valid signature. */
  verified: boolean;
}

/** Error response shape for any faucet endpoint. */
export interface ErrorResponse {
  error: ErrorCode;
  message: string;
}
