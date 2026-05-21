/** `POST /api/faucet/challenge` — issues a single-use challenge to sign. */
import { Router } from 'express';
import { ethers } from 'ethers';
import { z } from 'zod';
import type { ChallengeResponse } from '@arc-faucet/shared';
import { FaucetError } from '../errors.js';
import { issueChallenge } from '../nonceStore.js';

const BodySchema = z.object({ address: z.string() });

export const challengeRouter: Router = Router();

challengeRouter.post('/', (req, res, next) => {
  try {
    const parsed = BodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new FaucetError('BAD_REQUEST', 'Expected JSON body { address }.', 400);
    }
    if (!ethers.isAddress(parsed.data.address)) {
      throw new FaucetError('BAD_REQUEST', 'Invalid EVM address.', 400);
    }
    const address = ethers.getAddress(parsed.data.address);
    const challenge: ChallengeResponse = issueChallenge(address);
    res.json(challenge);
  } catch (err) {
    next(err);
  }
});
