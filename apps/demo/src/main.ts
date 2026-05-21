/**
 * Demo entry. Importing the widget registers the <arc-faucet> custom element;
 * the markup lives in index.html. This is exactly how any project embeds it.
 */
import '@arc-faucet/widget';

// Point the widget at the faucet server (overridable via VITE_FAUCET_URL).
const faucetUrl = import.meta.env.VITE_FAUCET_URL;
if (faucetUrl) {
  for (const el of document.querySelectorAll('arc-faucet')) {
    el.setAttribute('faucet-url', faucetUrl);
  }
}
