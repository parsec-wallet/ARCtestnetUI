/** `POST /api/faucet/claim` — verifies the signed challenge and sends USDC. */
import { Router } from 'express';
import { ethers } from 'ethers';
import { z } from 'zod';
import type { ClaimResponse } from '@arc-faucet/shared';
import { FaucetError } from '../errors.js';
import { processClaim } from '../services/faucet.js';

const BodySchema = z.object({
  address: z.string(),
  nonce: z.string().min(1),
  signature: z
    .string()
    .regex(/^0x[0-9a-fA-F]+$/, 'expected a 0x-prefixed hex signature')
    .optional(),
});

export const claimRouter: Router = Router();

claimRouter.post('/', async (req, res, next) => {
  try {
    const parsed = BodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new FaucetError(
        'BAD_REQUEST',
        'Expected JSON body { address, nonce, signature? }.',
        400,
      );
    }
    if (!ethers.isAddress(parsed.data.address)) {
      throw new FaucetError('BAD_REQUEST', 'Invalid EVM address.', 400);
    }
    const result: ClaimResponse = await processClaim(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
