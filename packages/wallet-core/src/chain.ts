/** Arc Testnet chain definition and explorer helpers. */

/** Arc Testnet chain id (decimal). */
export const ARC_TESTNET_CHAIN_ID = 5042002;

/** Arc Testnet chain id (hex), as used by EIP-1193 wallet RPC methods. */
export const ARC_TESTNET_CHAIN_ID_HEX = '0x4cef52';

/** Arc Testnet block explorer base URL. */
export const EXPLORER_BASE_URL = 'https://testnet.arcscan.app';

/**
 * Arc Testnet parameters in the `wallet_addEthereumChain` shape, ready to pass
 * to any EIP-1193 wallet. USDC is Arc's native gas token (18 decimals).
 */
export const ARC_TESTNET = {
  chainId: ARC_TESTNET_CHAIN_ID_HEX,
  chainName: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: ['https://rpc.testnet.arc.network'],
  blockExplorerUrls: [EXPLORER_BASE_URL],
} as const;

/** Builds an explorer link to a transaction. */
export function explorerTxUrl(txHash: string): string {
  return `${EXPLORER_BASE_URL}/tx/${txHash}`;
}

/** Builds an explorer link to an address. */
export function explorerAddressUrl(address: string): string {
  return `${EXPLORER_BASE_URL}/address/${address}`;
}
