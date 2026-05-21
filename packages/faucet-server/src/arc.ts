/**
 * Arc Testnet connection singletons, following the lablab.ai ethers.js tutorial:
 *   - a JsonRpcProvider pointed at the Arc Testnet RPC,
 *   - a treasury Wallet that signs and pays for transactions,
 *   - the USDC system contract bound to that wallet, using the tutorial's
 *     minimal ERC-20 ABI.
 */
import { ethers } from 'ethers';
import { config } from './config.js';

/** Arc Testnet chain id (decimal). */
export const ARC_TESTNET_CHAIN_ID = 5042002;

/** Minimal ERC-20 ABI — exactly the functions the faucet needs. */
export const ERC20_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
] as const;

/** The subset of the USDC contract this faucet calls. */
export interface UsdcContract {
  decimals(): Promise<bigint>;
  symbol(): Promise<string>;
  balanceOf(owner: string): Promise<bigint>;
  transfer(to: string, amount: bigint): Promise<ethers.ContractTransactionResponse>;
}

/** Connection to Arc Testnet. */
export const provider = new ethers.JsonRpcProvider(config.ARC_TESTNET_RPC_URL, {
  chainId: ARC_TESTNET_CHAIN_ID,
  name: 'arc-testnet',
});

/** Pre-funded treasury wallet that sends USDC to claimants. */
export const treasury = new ethers.Wallet(config.TREASURY_PRIVATE_KEY, provider);

/** USDC system contract on Arc, bound to the treasury wallet as signer. */
export const usdc = new ethers.Contract(
  config.USDC_ADDRESS,
  ERC20_ABI,
  treasury,
) as unknown as UsdcContract;
