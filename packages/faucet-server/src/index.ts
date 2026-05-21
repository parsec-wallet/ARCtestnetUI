/** Faucet-server entrypoint: validate config, start the nonce sweeper, listen. */
import { ethers } from 'ethers';
import { config } from './config.js';
import { createApp } from './app.js';
import { treasury, usdc } from './arc.js';
import { startNonceSweeper } from './nonceStore.js';
import { errorMessage } from './errors.js';

function main(): void {
  startNonceSweeper();
  const app = createApp();

  app.listen(config.PORT, () => {
    console.log(`🚰 Arc Testnet faucet listening on http://localhost:${config.PORT}`);
    console.log(
      `   Treasury address: ${treasury.address}` +
        (config.treasurySource === 'demo'
          ? '  (committed demo wallet — set TREASURY_PRIVATE_KEY for production)'
          : '  (from TREASURY_PRIVATE_KEY)'),
    );
    console.log(`   Dispensing ${config.FAUCET_AMOUNT_USDC} USDC per claim`);
    console.log(`   Unverified (address-only) claims: ${config.ALLOW_UNVERIFIED_CLAIMS}`);

    // Best-effort startup sanity check — never blocks serving requests.
    void usdc
      .balanceOf(treasury.address)
      .then(async (balance: bigint) => {
        const decimals = await usdc.decimals();
        const formatted = ethers.formatUnits(balance, decimals);
        console.log(`   Treasury USDC balance: ${formatted}`);
        if (balance === 0n) {
          console.warn('   ⚠️  Treasury balance is 0 — fund it at https://faucet.circle.com');
        }
      })
      .catch((err: unknown) => {
        console.warn(`   ⚠️  Could not read treasury balance: ${errorMessage(err)}`);
      });
  });
}

main();
