/**
 * Wallet-agnostic discovery. Prefers EIP-6963 multi-wallet discovery so the
 * module works with MetaMask, Coinbase Wallet, Rabby, Brave, and any other
 * EIP-1193 wallet side by side; falls back to a legacy `window.ethereum`
 * (including the `window.ethereum.providers` array) when no wallet announces.
 */
import type {
  Eip1193Provider,
  Eip6963ProviderDetail,
  InjectedProvider,
} from './types.js';

const ANNOUNCE_EVENT = 'eip6963:announceProvider';
const REQUEST_EVENT = 'eip6963:requestProvider';

/** Derives a display name for a legacy injected provider from its vendor flags. */
function injectedName(provider: InjectedProvider, index: number): string {
  if (provider.isRabby) return 'Rabby';
  if (provider.isCoinbaseWallet) return 'Coinbase Wallet';
  if (provider.isBraveWallet) return 'Brave Wallet';
  if (provider.isMetaMask) return 'MetaMask';
  return index === 0 ? 'Injected Wallet' : `Injected Wallet ${index + 1}`;
}

/** Builds provider details from a legacy `window.ethereum` injection. */
function injectedFallback(): Eip6963ProviderDetail[] {
  const injected = window.ethereum;
  if (!injected) return [];

  const providers: InjectedProvider[] =
    Array.isArray(injected.providers) && injected.providers.length > 0
      ? injected.providers
      : [injected];

  return providers.map((provider, index) => ({
    info: {
      uuid: `injected-${index}`,
      name: injectedName(provider, index),
      icon: '',
      rdns: 'injected',
    },
    provider: provider as Eip1193Provider,
  }));
}

/**
 * Discovers available EVM wallets. Listens briefly for EIP-6963 announcements,
 * then falls back to `window.ethereum`. Results are de-duplicated by uuid.
 */
export async function discoverWallets(timeoutMs = 350): Promise<Eip6963ProviderDetail[]> {
  if (typeof window === 'undefined') return [];

  const found = new Map<string, Eip6963ProviderDetail>();
  const onAnnounce = (event: WindowEventMap['eip6963:announceProvider']): void => {
    const detail = event.detail;
    if (detail?.info?.uuid && detail.provider) {
      found.set(detail.info.uuid, detail);
    }
  };

  window.addEventListener(ANNOUNCE_EVENT, onAnnounce);
  window.dispatchEvent(new Event(REQUEST_EVENT));
  await new Promise((resolve) => setTimeout(resolve, timeoutMs));
  window.removeEventListener(ANNOUNCE_EVENT, onAnnounce);

  const announced = [...found.values()];
  return announced.length > 0 ? announced : injectedFallback();
}
