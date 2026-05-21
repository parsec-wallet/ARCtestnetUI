/**
 * `@arc-faucet/wallet-core` — an agnostic EVM wallet module that plugs into
 * any EIP-1193 wallet and automates one-click receipt of Arc Testnet USDC.
 *
 * Typical usage:
 * ```ts
 * const wallets = await discoverWallets();
 * const result = await runClaimFlow({
 *   provider: wallets[0].provider,
 *   faucetBaseUrl: 'http://localhost:8787',
 *   onState: (e) => console.log(e.state),
 * });
 * console.log(result.explorerUrl);
 * ```
 */

export {
  ARC_TESTNET,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_CHAIN_ID_HEX,
  EXPLORER_BASE_URL,
  explorerTxUrl,
  explorerAddressUrl,
} from './chain.js';

export { discoverWallets } from './discovery.js';
export { rpcRequest, subscribe } from './provider.js';
export { connect, getChainId, onAccountsChanged, onChainChanged } from './connection.js';
export { ensureArcTestnet } from './network.js';
export { signClaimMessage } from './signing.js';
export { generateWallet, generatedSigner } from './walletGen.js';
export type { GeneratedWallet, GeneratedSigner } from './walletGen.js';
export { requestChallenge, submitClaim } from './faucetClient.js';
export { runClaimFlow } from './flow.js';
export type {
  ClaimState,
  ClaimStateEvent,
  ClaimResult,
  Recipient,
  RunClaimFlowOptions,
} from './flow.js';

export { WalletError } from './errors.js';
export type { WalletErrorKind } from './errors.js';

export type {
  Eip1193Provider,
  InjectedProvider,
  Eip6963ProviderInfo,
  Eip6963ProviderDetail,
} from './types.js';

export type {
  ChallengeResponse,
  ClaimRequest,
  ClaimResponse,
  ErrorResponse,
  ErrorCode,
} from '@arc-faucet/shared';
