/** Thin typed helpers over a raw EIP-1193 provider. */
import type { Eip1193Provider } from './types.js';

/** Performs an EIP-1193 `request` call. */
export function rpcRequest<T>(
  provider: Eip1193Provider,
  method: string,
  params?: unknown[],
): Promise<T> {
  return provider.request<T>({ method, params });
}

/**
 * Subscribes to a provider event if the provider supports `on`/`removeListener`.
 * Returns an unsubscribe function (a no-op when events are unsupported).
 */
export function subscribe(
  provider: Eip1193Provider,
  event: string,
  listener: (...args: unknown[]) => void,
): () => void {
  if (typeof provider.on !== 'function') return () => {};
  provider.on(event, listener);
  return () => provider.removeListener?.(event, listener);
}
