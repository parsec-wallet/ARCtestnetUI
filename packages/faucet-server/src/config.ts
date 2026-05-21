/** Loads and validates faucet-server environment configuration. */
import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  ARC_TESTNET_RPC_URL: z.string().url().default('https://rpc.testnet.arc.network'),
  TREASURY_PRIVATE_KEY: z
    .string()
    .regex(/^0x[0-9a-fA-F]{64}$/, 'must be a 0x-prefixed 32-byte hex private key'),
  USDC_ADDRESS: z
    .string()
    .regex(/^0x[0-9a-fA-F]{40}$/, 'must be a 0x-prefixed 20-byte address')
    .default('0x3600000000000000000000000000000000000000'),
  FAUCET_AMOUNT_USDC: z
    .string()
    .regex(/^\d+(\.\d+)?$/, 'must be a positive decimal string')
    .default('0.5'),
  CLAIM_COOLDOWN_MS: z.coerce.number().int().nonnegative().default(86_400_000),
  NONCE_TTL_MS: z.coerce.number().int().positive().default(300_000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  EXPLORER_BASE_URL: z.string().url().default('https://testnet.arcscan.app'),
  IP_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  IP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid faucet-server environment configuration:');
  for (const [key, errors] of Object.entries(parsed.error.flatten().fieldErrors)) {
    console.error(`   ${key}: ${(errors ?? []).join('; ')}`);
  }
  console.error('   See packages/faucet-server/.env.example for the expected variables.');
  process.exit(1);
}

/** Validated, typed faucet-server configuration. */
export const config = parsed.data;
