/**
 * Demo wiring: discover wallets, then run the one-click claim flow and render
 * each stage — ending with a clickable link to the on-chain transaction.
 */
import { discoverWallets, runClaimFlow, WalletError } from '@arc-faucet/wallet-core';
import type {
  ClaimState,
  ClaimStateEvent,
  Eip6963ProviderDetail,
} from '@arc-faucet/wallet-core';

const FAUCET_URL: string = import.meta.env.VITE_FAUCET_URL || 'http://localhost:8787';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const walletSelect = el<HTMLSelectElement>('wallet');
const refreshBtn = el<HTMLButtonElement>('refresh');
const claimBtn = el<HTMLButtonElement>('claim');
const statusEl = el<HTMLParagraphElement>('status');
const resultEl = el<HTMLDivElement>('result');

let wallets: Eip6963ProviderDetail[] = [];
let busy = false;

/** Labels shown for each non-terminal flow stage. */
const STATE_LABELS: Record<ClaimState, string> = {
  idle: '',
  connecting: 'Connecting to your wallet…',
  'switching-network': 'Switching the wallet to Arc Testnet…',
  'awaiting-signature': 'Waiting for you to sign the claim request…',
  pending: 'Faucet is sending USDC — waiting for on-chain confirmation…',
  confirmed: 'Done.',
  failed: 'Failed.',
};

function setStatus(text: string, kind: '' | 'ok' | 'err' = ''): void {
  statusEl.textContent = text;
  statusEl.className = kind;
}

/** Renders each claim-flow state transition. */
function onState(event: ClaimStateEvent): void {
  if (event.state === 'confirmed') {
    setStatus(`✅ Received ${event.amount ?? ''} USDC`, 'ok');
    resultEl.replaceChildren();

    const link = document.createElement('a');
    link.href = event.explorerUrl ?? '#';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'View transaction on Arc Testnet explorer →';

    const txLine = document.createElement('div');
    txLine.style.color = 'var(--muted)';
    txLine.style.marginTop = '4px';
    txLine.textContent = `tx ${event.txHash ?? ''}`;

    resultEl.append(link, txLine);
    return;
  }
  if (event.state === 'failed') {
    setStatus(`❌ ${event.error ?? 'Something went wrong.'}`, 'err');
    return;
  }
  setStatus(STATE_LABELS[event.state]);
}

/** Re-scans for available EVM wallets and repopulates the picker. */
async function refreshWallets(): Promise<void> {
  walletSelect.disabled = true;
  walletSelect.replaceChildren(new Option('Detecting wallets…'));

  wallets = await discoverWallets();
  walletSelect.replaceChildren();

  if (wallets.length === 0) {
    walletSelect.append(new Option('No EVM wallet detected'));
    walletSelect.disabled = true;
    claimBtn.disabled = true;
    setStatus('Install MetaMask, Coinbase Wallet, Rabby, or another EVM wallet.', 'err');
    return;
  }

  wallets.forEach((wallet, index) => {
    walletSelect.append(new Option(wallet.info.name, String(index)));
  });
  walletSelect.disabled = busy;
  claimBtn.disabled = busy;
  setStatus('');
}

/** Runs the full one-click claim against the selected wallet. */
async function claim(): Promise<void> {
  if (busy) return;
  const detail = wallets[Number(walletSelect.value)];
  if (!detail) {
    setStatus('Select a wallet first.', 'err');
    return;
  }

  busy = true;
  claimBtn.disabled = true;
  refreshBtn.disabled = true;
  walletSelect.disabled = true;
  resultEl.replaceChildren();

  try {
    await runClaimFlow({
      provider: detail.provider,
      faucetBaseUrl: FAUCET_URL,
      onState,
    });
  } catch (err) {
    // `onState` already rendered the failure; log only unexpected errors.
    if (!(err instanceof WalletError)) console.error(err);
  } finally {
    busy = false;
    claimBtn.disabled = false;
    refreshBtn.disabled = false;
    walletSelect.disabled = wallets.length === 0;
  }
}

claimBtn.addEventListener('click', () => void claim());
refreshBtn.addEventListener('click', () => void refreshWallets());
void refreshWallets();
