/** EIP-1193 / EIP-6963 type definitions used across the wallet module. */

/** A minimal EIP-1193 provider — the common surface of every EVM wallet. */
export interface Eip1193Provider {
  request<T = unknown>(args: { method: string; params?: unknown[] | object }): Promise<T>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
}

/** An injected provider that may expose vendor flags and a sub-provider array. */
export interface InjectedProvider extends Eip1193Provider {
  isMetaMask?: boolean;
  isCoinbaseWallet?: boolean;
  isRabby?: boolean;
  isBraveWallet?: boolean;
  /** Some environments expose multiple wallets under `window.ethereum.providers`. */
  providers?: InjectedProvider[];
}

/** EIP-6963 wallet metadata announced by the wallet. */
export interface Eip6963ProviderInfo {
  uuid: string;
  name: string;
  icon: string;
  rdns: string;
}

/** EIP-6963 announcement payload: wallet metadata plus its provider. */
export interface Eip6963ProviderDetail {
  info: Eip6963ProviderInfo;
  provider: Eip1193Provider;
}

declare global {
  interface WindowEventMap {
    'eip6963:announceProvider': CustomEvent<Eip6963ProviderDetail>;
  }
  interface Window {
    ethereum?: InjectedProvider;
  }
}
