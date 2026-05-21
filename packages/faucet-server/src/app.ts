/** Express application: CORS, JSON parsing, faucet routes, error handling. */
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import { ethers } from 'ethers';
import type { ErrorResponse } from '@arc-faucet/shared';
import { config } from './config.js';
import { FaucetError, errorMessage } from './errors.js';
import { ipRateLimiter } from './rateLimiter.js';
import { treasury, usdc, ARC_TESTNET_CHAIN_ID } from './arc.js';
import { challengeRouter } from './routes/challenge.js';
import { claimRouter } from './routes/claim.js';

/** Builds the configured Express app. */
export function createApp(): express.Express {
  const app = express();

  app.use(cors({ origin: config.CORS_ORIGIN }));
  app.use(express.json({ limit: '4kb' }));

  // Operator health check: confirms RPC reachability and treasury funding.
  app.get('/health', async (_req, res) => {
    try {
      const [decimals, balance] = await Promise.all([
        usdc.decimals(),
        usdc.balanceOf(treasury.address),
      ]);
      res.json({
        status: 'ok',
        chainId: ARC_TESTNET_CHAIN_ID,
        treasury: treasury.address,
        usdcBalance: ethers.formatUnits(balance, decimals),
      });
    } catch (err) {
      res.status(502).json({
        status: 'degraded',
        chainId: ARC_TESTNET_CHAIN_ID,
        treasury: treasury.address,
        error: errorMessage(err),
      });
    }
  });

  app.use('/api/faucet/challenge', ipRateLimiter, challengeRouter);
  app.use('/api/faucet/claim', ipRateLimiter, claimRouter);

  // Central error handler — maps typed errors to API error responses.
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof FaucetError) {
      const body: ErrorResponse = { error: err.code, message: err.message };
      res.status(err.status).json(body);
      return;
    }
    if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.too.large') {
      const body: ErrorResponse = { error: 'BAD_REQUEST', message: 'Request body too large.' };
      res.status(413).json(body);
      return;
    }
    console.error('Unhandled error:', err);
    const body: ErrorResponse = { error: 'RPC_ERROR', message: 'Internal server error.' };
    res.status(500).json(body);
  };
  app.use(errorHandler);

  return app;
}
