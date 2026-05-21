/**
 * Generates a fresh EVM wallet with viem.
 *
 *   npm run generate:wallet                       # print a new address + key
 *   npm run generate:wallet -- --write-demo-treasury
 *                                                 # also (re)write the committed
 *                                                 # demo treasury wallet
 *
 * The generated key is printed to your terminal only — it is never sent
 * anywhere. Use a generated wallet as the faucet treasury, fund its address at
 * https://faucet.circle.com (Arc Testnet -> USDC), then put the key in
 * packages/faucet-server/.env as TREASURY_PRIVATE_KEY.
 */
import { writeFileSync } from 'node:fs';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const privateKey = generatePrivateKey();
const account = privateKeyToAccount(privateKey);

console.log('');
console.log('  New EVM wallet (works on Arc Testnet and any EVM chain)');
console.log('  ------------------------------------------------------');
console.log(`  Address:     ${account.address}`);
console.log(`  Private key: ${privateKey}`);
console.log('');
console.log('  Next steps:');
console.log('   1. Fund the address with Arc Testnet USDC at https://faucet.circle.com');
console.log('      (select "Arc Testnet", paste the address, request USDC).');
console.log('   2. Use it as the faucet treasury — packages/faucet-server/.env:');
console.log(`        TREASURY_PRIVATE_KEY=${privateKey}`);
console.log('');

if (process.argv.includes('--write-demo-treasury')) {
  const target = new URL(
    '../packages/faucet-server/treasury.demo.json',
    import.meta.url,
  );
  const body = {
    address: account.address,
    privateKey,
    note:
      'PUBLIC THROWAWAY — Arc Testnet only, no value, anyone may drain it. ' +
      'This is the zero-setup demo treasury. Never reuse this key or send real funds to it.',
  };
  writeFileSync(target, `${JSON.stringify(body, null, 2)}\n`);
  console.log('  Wrote packages/faucet-server/treasury.demo.json');
  console.log('  Fund the address above so the demo faucet can dispense USDC.');
  console.log('');
}
