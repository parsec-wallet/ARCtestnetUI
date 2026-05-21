/** HTTP client for the faucet API (challenge + claim endpoints). */
import type {
  ChallengeResponse,
  ClaimRequest,
  ClaimResponse,
  ErrorResponse,
} from '@arc-faucet/shared';
import { WalletError } from './errors.js';

/** POSTs JSON and parses the response, mapping faucet errors to WalletError. */
async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new WalletError(
      'NETWORK',
      `Could not reach the faucet server: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const errorBody = (data ?? null) as ErrorResponse | null;
    throw new WalletError(
      'FAUCET',
      errorBody?.message ?? `Faucet request failed (HTTP ${response.status}).`,
      errorBody?.error,
    );
  }
  return data as T;
}

/** Requests a single-use challenge for `address`. */
export function requestChallenge(
  faucetBaseUrl: string,
  address: string,
): Promise<ChallengeResponse> {
  return postJson<ChallengeResponse>(`${faucetBaseUrl}/api/faucet/challenge`, { address });
}

/** Submits a signed claim and resolves with the confirmed transaction. */
export function submitClaim(
  faucetBaseUrl: string,
  request: ClaimRequest,
): Promise<ClaimResponse> {
  return postJson<ClaimResponse>(`${faucetBaseUrl}/api/faucet/claim`, request);
}
