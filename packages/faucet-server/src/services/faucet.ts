/**
 * Core faucet automation: verify the signed claim, recover the signer, and
 * send Arc Testnet USDC to exactly that address — following the ERC-20
 * `transfer()` path from the lablab.ai tutorial's `send.js`.
 */
import { ethers } from 'ethers';
import type { ClaimRequest, ClaimResponse } from '@arc-faucet/shared';
import { config } from '../config.js';
import { treasury, usdc } from '../arc.js';
import { FaucetError, errorMessage } from '../errors.js';
import { consumeNonce } from '../nonceStore.js';
import { assertNotOnCooldown, recordClaim } from '../rateLimiter.js';

/** Addresses with a claim transaction currently in flight (double-send guard). */
const inFlight = new Set<string>();

/**
 * Processes a claim end to end:
 *  1. consume the single-use nonce,
 *  2. recover the signer from the signature and assert it matches the claim,
 *  3. enforce the per-address cooldown and an in-flight lock,
 *  4. send USDC via the ERC-20 `transfer()` and await on-chain confirmation,
 *  5. return the transaction hash and an explorer link.
 */
export async function processClaim(input: ClaimRequest): Promise<ClaimResponse> {
  // `address` has already been validated by the route as a well-formed address.
  const claimedAddress = ethers.getAddress(input.address);

  // 1. Single-use nonce — also asserts the nonce was issued for this address.
  const entry = consumeNonce(input.nonce, claimedAddress);

  // 2. Resolve the recipient. A signed claim proves address control and is
  //    "verified"; an unsigned claim (enter-an-address mode) is accepted only
  //    when the faucet permits unverified claims, and relies on the single-use
  //    nonce plus rate limiting.
  let recipient = claimedAddress;
  let verified = false;
  if (input.signature) {
    let recovered: string;
    try {
      recovered = ethers.verifyMessage(entry.message, input.signature);
    } catch (err) {
      throw new FaucetError(
        'INVALID_SIGNATURE',
        `Signature could not be verified: ${errorMessage(err)}`,
        400,
      );
    }
    if (ethers.getAddress(recovered) !== claimedAddress) {
      throw new FaucetError(
        'ADDRESS_MISMATCH',
        'The signature does not match the claimed address.',
        400,
      );
    }
    recipient = ethers.getAddress(recovered);
    verified = true;
  } else if (!config.ALLOW_UNVERIFIED_CLAIMS) {
    throw new FaucetError(
      'BAD_REQUEST',
      'This faucet requires a signed claim — connect or generate a wallet.',
      400,
    );
  }

  // 3. Cooldown re-check + in-flight lock (tokens go to `recipient`).
  assertNotOnCooldown(recipient);
  const lockKey = recipient.toLowerCase();
  if (inFlight.has(lockKey)) {
    throw new FaucetError(
      'RATE_LIMITED',
      'A claim for this address is already being processed.',
      429,
    );
  }
  inFlight.add(lockKey);

  try {
    // 4. Send USDC the tutorial's way: ERC-20 transfer with live decimals.
    const decimals = await usdc.decimals();
    const amount = ethers.parseUnits(config.FAUCET_AMOUNT_USDC, decimals);

    let treasuryBalance: bigint;
    try {
      treasuryBalance = await usdc.balanceOf(treasury.address);
    } catch (err) {
      throw new FaucetError(
        'RPC_ERROR',
        `Could not read treasury balance: ${errorMessage(err)}`,
        502,
      );
    }
    if (treasuryBalance < amount) {
      throw new FaucetError(
        'TREASURY_INSUFFICIENT',
        'The faucet treasury is out of USDC. Please notify the operator.',
        503,
      );
    }

    let tx: ethers.ContractTransactionResponse;
    try {
      tx = await usdc.transfer(recipient, amount);
    } catch (err) {
      throw new FaucetError(
        'RPC_ERROR',
        `Transaction broadcast failed: ${errorMessage(err)}`,
        502,
      );
    }

    let receipt: ethers.ContractTransactionReceipt | null;
    try {
      receipt = await tx.wait();
    } catch (err) {
      throw new FaucetError(
        'RPC_ERROR',
        `Awaiting confirmation failed for ${tx.hash}: ${errorMessage(err)}`,
        502,
      );
    }
    if (!receipt || receipt.status !== 1) {
      throw new FaucetError('RPC_ERROR', `Transaction ${tx.hash} reverted on-chain.`, 502);
    }

    // 5. Record the claim only on confirmed success, then report back.
    recordClaim(recipient);

    return {
      status: 'confirmed',
      txHash: tx.hash,
      explorerUrl: `${config.EXPLORER_BASE_URL}/tx/${tx.hash}`,
      amount: config.FAUCET_AMOUNT_USDC,
      recipient,
      verified,
    };
  } finally {
    inFlight.delete(lockKey);
  }
}
