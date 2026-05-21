/**
 * `<arc-faucet>` — an embeddable, framework-agnostic web component that runs
 * the full one-click Arc Testnet USDC claim. Drop it into any project (PARSEC,
 * a MetaMask dApp, plain HTML, React, Vue) with a single tag.
 *
 *   <script type="module" src="arc-faucet.js"></script>
 *   <arc-faucet faucet-url="https://your-faucet.example"></arc-faucet>
 *
 * Three recipient modes: connect an existing wallet, have a wallet generated
 * in the browser, or enter an address. A generated private key is created and
 * shown locally and never leaves the browser — see SECURITY.md.
 */
import { Wallet } from 'ethers';
import { discoverWallets, generateWallet, runClaimFlow } from '@arc-faucet/wallet-core';
import type {
  ClaimState,
  ClaimStateEvent,
  Eip6963ProviderDetail,
  GeneratedWallet,
  Recipient,
} from '@arc-faucet/wallet-core';

const DEFAULT_FAUCET_URL = 'http://localhost:8787';

type Mode = 'connect' | 'generate' | 'address';

const STATE_LABELS: Record<ClaimState, string> = {
  idle: '',
  connecting: 'Connecting to your wallet…',
  'switching-network': 'Switching the wallet to Arc Testnet…',
  'awaiting-signature': 'Waiting for the claim signature…',
  pending: 'Faucet is sending USDC — waiting for on-chain confirmation…',
  confirmed: 'Done.',
  failed: 'Failed.',
};

const STYLE = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .card {
    font: 14px/1.5 system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    width: min(420px, 100%);
    background: #171b22; color: #e6e9ef;
    border: 1px solid #2a313c; border-radius: 14px; padding: 22px;
  }
  .hd { display: flex; flex-direction: column; margin-bottom: 16px; }
  .hd strong { font-size: 16px; }
  .sub { color: #9aa4b2; font-size: 12px; }
  .tabs { display: flex; gap: 6px; margin-bottom: 14px; }
  .tab {
    flex: 1; padding: 8px 6px; font: inherit; font-size: 12px; cursor: pointer;
    background: #0e1116; color: #9aa4b2;
    border: 1px solid #2a313c; border-radius: 8px;
  }
  .tab[aria-selected="true"] { background: #1f6feb22; color: #e6e9ef; border-color: #4f8cff; }
  .panel { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
  select, input, button {
    font: inherit; border-radius: 8px; padding: 10px 12px;
    border: 1px solid #2a313c;
  }
  select, input { background: #0e1116; color: #e6e9ef; width: 100%; }
  button { cursor: pointer; }
  button.ghost { background: transparent; color: #9aa4b2; }
  button.primary, #claim {
    width: 100%; background: #4f8cff; color: #fff; border: none; font-weight: 600;
    padding: 12px;
  }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .btnrow { display: flex; gap: 6px; }
  .btnrow button { flex: 1; }
  label { font-size: 11px; color: #9aa4b2; }
  .kv {
    background: #0e1116; border: 1px solid #2a313c; border-radius: 8px;
    padding: 8px 10px; font-family: ui-monospace, monospace; font-size: 12px;
    word-break: break-all;
  }
  .kv.secret { color: #f0b72f; }
  .chk { display: flex; gap: 8px; align-items: center; color: #e6e9ef; font-size: 12px; }
  .chk input { width: auto; }
  .hint { font-size: 11px; color: #9aa4b2; }
  .warn {
    font-size: 11px; color: #f0b72f; background: #f0b72f14;
    border: 1px solid #f0b72f44; border-radius: 8px; padding: 8px 10px;
  }
  #status { min-height: 20px; margin: 14px 0 0; font-size: 13px; color: #9aa4b2; }
  #status.ok { color: #3fb950; }
  #status.err { color: #f85149; }
  #result { margin-top: 8px; font-size: 12px; word-break: break-all; }
  #result a { color: #4f8cff; }
  .net { margin-top: 16px; padding-top: 12px; border-top: 1px solid #2a313c;
    font-size: 10px; color: #9aa4b2; }
`;

const TEMPLATE = `
  <div class="card">
    <div class="hd">
      <strong>Arc Testnet Faucet</strong>
      <span class="sub">Receive testnet USDC — one click</span>
    </div>
    <div class="tabs">
      <button class="tab" data-mode="connect">Connect wallet</button>
      <button class="tab" data-mode="generate">Generate wallet</button>
      <button class="tab" data-mode="address">Enter address</button>
    </div>

    <div class="panel" data-panel="connect">
      <label>Wallet</label>
      <select id="wallet"></select>
      <button class="ghost" id="refresh">Re-scan for wallets</button>
    </div>

    <div class="panel" data-panel="generate" hidden>
      <button class="ghost" id="gen">Generate a new wallet for me</button>
      <div id="gen-out" hidden>
        <div class="warn">
          This private key is shown only here, in your browser. It is never sent
          to any server. Save it now — losing it means losing the wallet.
        </div>
        <label>Address</label>
        <div class="kv" id="gen-addr"></div>
        <label>Private key</label>
        <div class="kv secret" id="gen-key"></div>
        <div class="btnrow">
          <button class="ghost" id="copy-key">Copy key</button>
          <button class="ghost" id="dl-key">Download encrypted keystore</button>
        </div>
        <label class="chk">
          <input type="checkbox" id="saved" /> I have securely saved my private key
        </label>
      </div>
    </div>

    <div class="panel" data-panel="address" hidden>
      <label>Recipient address</label>
      <input id="addr" placeholder="0x…" spellcheck="false" />
      <span class="hint">No signature — an unverified, rate-limited claim.</span>
    </div>

    <button id="claim" disabled>Claim Arc Testnet USDC</button>
    <p id="status"></p>
    <div id="result"></div>
    <div class="net">Arc Testnet · chain 5042002 · explorer testnet.arcscan.app</div>
  </div>
`;

/** The `<arc-faucet>` custom element. */
export class ArcFaucetElement extends HTMLElement {
  private readonly root: ShadowRoot;
  private mode: Mode = 'connect';
  private wallets: Eip6963ProviderDetail[] = [];
  private generated: GeneratedWallet | null = null;
  private busy = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  /** Faucet server base URL — set via the `faucet-url` attribute. */
  get faucetUrl(): string {
    return this.getAttribute('faucet-url') || DEFAULT_FAUCET_URL;
  }

  connectedCallback(): void {
    this.root.innerHTML = `<style>${STYLE}</style>${TEMPLATE}`;
    this.wire();
    this.applyMode();
    void this.refreshWallets();
  }

  private $<T extends HTMLElement>(selector: string): T {
    const node = this.root.querySelector(selector);
    if (!node) throw new Error(`arc-faucet: missing ${selector}`);
    return node as T;
  }

  private wire(): void {
    for (const tab of this.root.querySelectorAll<HTMLButtonElement>('.tab')) {
      tab.addEventListener('click', () => {
        this.mode = (tab.dataset['mode'] as Mode) ?? 'connect';
        this.applyMode();
      });
    }
    this.$('#refresh').addEventListener('click', () => void this.refreshWallets());
    this.$('#wallet').addEventListener('change', () => this.updateClaimEnabled());
    this.$('#gen').addEventListener('click', () => this.generate());
    this.$('#copy-key').addEventListener('click', () => void this.copyKey());
    this.$('#dl-key').addEventListener('click', () => void this.downloadKeystore());
    this.$('#saved').addEventListener('change', () => this.updateClaimEnabled());
    this.$('#addr').addEventListener('input', () => this.updateClaimEnabled());
    this.$('#claim').addEventListener('click', () => void this.claim());
  }

  private applyMode(): void {
    for (const tab of this.root.querySelectorAll<HTMLButtonElement>('.tab')) {
      tab.setAttribute('aria-selected', String(tab.dataset['mode'] === this.mode));
    }
    for (const panel of this.root.querySelectorAll<HTMLElement>('.panel')) {
      panel.hidden = panel.dataset['panel'] !== this.mode;
    }
    this.updateClaimEnabled();
  }

  private updateClaimEnabled(): void {
    let ready = false;
    if (this.mode === 'connect') {
      ready = this.wallets.length > 0;
    } else if (this.mode === 'generate') {
      ready = this.generated !== null && this.$<HTMLInputElement>('#saved').checked;
    } else {
      ready = /^0x[0-9a-fA-F]{40}$/.test(this.$<HTMLInputElement>('#addr').value.trim());
    }
    this.$<HTMLButtonElement>('#claim').disabled = this.busy || !ready;
  }

  private async refreshWallets(): Promise<void> {
    const select = this.$<HTMLSelectElement>('#wallet');
    select.replaceChildren(new Option('Detecting wallets…'));
    select.disabled = true;
    this.wallets = await discoverWallets();
    select.replaceChildren();
    if (this.wallets.length === 0) {
      select.append(new Option('No EVM wallet detected'));
    } else {
      this.wallets.forEach((wallet, index) => {
        select.append(new Option(wallet.info.name, String(index)));
      });
      select.disabled = false;
    }
    this.updateClaimEnabled();
  }

  private generate(): void {
    this.generated = generateWallet();
    this.$('#gen-out').hidden = false;
    this.$('#gen-addr').textContent = this.generated.address;
    this.$('#gen-key').textContent = this.generated.privateKey;
    this.$<HTMLInputElement>('#saved').checked = false;
    this.updateClaimEnabled();
  }

  private async copyKey(): Promise<void> {
    if (!this.generated) return;
    try {
      await navigator.clipboard.writeText(this.generated.privateKey);
      this.setStatus('Private key copied to clipboard.', 'ok');
    } catch {
      this.setStatus('Could not access the clipboard — copy the key manually.', 'err');
    }
  }

  private async downloadKeystore(): Promise<void> {
    if (!this.generated) return;
    const passphrase = prompt('Choose a passphrase to encrypt the keystore JSON:');
    if (!passphrase) return;
    this.setStatus('Encrypting keystore…');
    const json = await new Wallet(this.generated.privateKey).encrypt(passphrase);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `arc-wallet-${this.generated.address.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.setStatus('Encrypted keystore downloaded. Keep it and your passphrase safe.', 'ok');
  }

  private recipient(): Recipient {
    if (this.mode === 'connect') {
      const detail = this.wallets[Number(this.$<HTMLSelectElement>('#wallet').value)];
      if (!detail) throw new Error('Select a wallet first.');
      return { kind: 'connected', provider: detail.provider };
    }
    if (this.mode === 'generate') {
      if (!this.generated) throw new Error('Generate a wallet first.');
      return { kind: 'generated', privateKey: this.generated.privateKey };
    }
    return { kind: 'address', address: this.$<HTMLInputElement>('#addr').value.trim() };
  }

  private async claim(): Promise<void> {
    if (this.busy) return;
    let recipient: Recipient;
    try {
      recipient = this.recipient();
    } catch (err) {
      this.setStatus(err instanceof Error ? err.message : String(err), 'err');
      return;
    }

    this.busy = true;
    this.updateClaimEnabled();
    this.$('#result').replaceChildren();

    try {
      await runClaimFlow({
        recipient,
        faucetBaseUrl: this.faucetUrl,
        onState: (event) => this.render(event),
      });
    } catch {
      // `render` already showed the failure.
    } finally {
      this.busy = false;
      this.updateClaimEnabled();
    }
  }

  private render(event: ClaimStateEvent): void {
    if (event.state === 'confirmed') {
      const tag = event.verified ? 'verified' : 'unverified';
      this.setStatus(`✅ Received ${event.amount ?? ''} USDC (${tag} claim)`, 'ok');
      const link = document.createElement('a');
      link.href = event.explorerUrl ?? '#';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'View transaction on Arc Testnet explorer →';
      const tx = document.createElement('div');
      tx.textContent = `to ${event.address ?? ''}`;
      this.$('#result').replaceChildren(link, tx);
      this.dispatchEvent(
        new CustomEvent('arc-faucet:claim', { detail: event, bubbles: true, composed: true }),
      );
      return;
    }
    if (event.state === 'failed') {
      this.setStatus(`❌ ${event.error ?? 'Something went wrong.'}`, 'err');
      return;
    }
    this.setStatus(STATE_LABELS[event.state]);
  }

  private setStatus(text: string, kind: '' | 'ok' | 'err' = ''): void {
    const status = this.$('#status');
    status.textContent = text;
    status.className = kind;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('arc-faucet')) {
  customElements.define('arc-faucet', ArcFaucetElement);
}

declare global {
  interface HTMLElementTagNameMap {
    'arc-faucet': ArcFaucetElement;
  }
}
