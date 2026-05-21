/** Loads and validates faucet-server environment configuration. */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const PRIVATE_KEY_RE = /^0x[0-9a-fA-F]{64}$/;

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  ARC_TESTNET_RPC_URL: z.string().url().default('https://rpc.testnet.arc.network'),
  /**
   * Operator treasury key. OPTIONAL: when unset, the server falls back to the
   * committed `treasury.demo.json` throwaway wallet so the demo runs with zero
   * setup. Set this in `.env` for any real deployment.
   */
  TREASURY_PRIVATE_KEY: z.string().regex(PRIVATE_KEY_RE).optional(),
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
  /** Whether to allow claims with no signature (enter-an-address recipient mode). */
  ALLOW_UNVERIFIED_CLAIMS: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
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

/** Resolves the treasury key: operator `.env` value, else the committed demo wallet. */
function resolveTreasuryKey(envKey: string | undefined): {
  key: string;
  source: 'env' | 'demo';
} {
  if (envKey) return { key: envKey, source: 'env' };
  try {
    const demoPath = new URL('../treasury.demo.json', import.meta.url);
    const demo = JSON.parse(readFileSync(demoPath, 'utf8')) as { privateKey?: unknown };
    if (typeof demo.privateKey !== 'string' || !PRIVATE_KEY_RE.test(demo.privateKey)) {
      throw new Error('treasury.demo.json does not contain a valid privateKey');
    }
    return { key: demo.privateKey, source: 'demo' };
  } catch (err) {
    console.error('❌ No TREASURY_PRIVATE_KEY set and treasury.demo.json is unavailable:');
    console.error(`   ${err instanceof Error ? err.message : String(err)}`);
    console.error('   Set TREASURY_PRIVATE_KEY in .env or run `npm run generate:wallet`.');
    process.exit(1);
  }
}

const treasury = resolveTreasuryKey(parsed.data.TREASURY_PRIVATE_KEY);

/** Validated, typed faucet-server configuration with the treasury key resolved. */
export const config = {
  ...parsed.data,
  TREASURY_PRIVATE_KEY: treasury.key,
  /** Where the treasury key came from — `env` (operator) or `demo` (committed throwaway). */
  treasurySource: treasury.source,
};
