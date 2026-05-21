# Arc Testnet Faucet Policy

This document describes how the ARCtestnetUI faucet dispenses Arc Testnet USDC, the limits it
enforces, the data it handles, and why a faucet cannot be a truly unlimited, credential-free
"click a button" tap.

> **Testnet only.** Arc Testnet USDC has **no monetary value**. It exists solely for development
> and testing. Nothing in this project touches mainnet or real funds.

---

## Who can claim

Anyone — there is **no sign-up, no API key, and no personal information** required. The widget
offers three recipient modes:

- **Connect a wallet** — sign one free `personal_sign` message to prove address control.
  *Verified claim.*
- **Generate a wallet** — a keypair is created in your browser; the app signs with it locally.
  *Verified claim.* The private key never leaves your browser (see "Data handling").
- **Enter an address** — paste any address; no signature. *Unverified claim*, accepted only
  when the operator enables `ALLOW_UNVERIFIED_CLAIMS`, and gated by rate limiting alone.

A signature costs no gas, is not a payment, and authorizes no transfer of your funds — it only
proves address control so the faucet cannot be farmed against addresses you do not own.

## What a claim grants

Each successful claim sends `FAUCET_AMOUNT_USDC` (default **0.5 USDC**) from the operator's
treasury wallet to the address recovered from your signature.

## Limits enforced

| Limit | Default | Why |
|---|---|---|
| Per-address cooldown (`CLAIM_COOLDOWN_MS`) | 24 hours | One address cannot repeatedly drain the treasury. |
| Challenge validity (`NONCE_TTL_MS`) | 5 minutes | Signed challenges expire so old ones cannot be reused later. |
| Single-use nonces | always | Each challenge can be claimed once — replay protection. |
| Per-IP rate limit (`IP_RATE_LIMIT_*`) | 20 requests / 15 min | Blunts automated nonce harvesting and floods. |
| Treasury balance check | always | A claim that the treasury cannot cover fails cleanly instead of broadcasting. |

These limits are configurable by the operator in `packages/faucet-server/.env`.

## Why limits exist — "why not just a button?"

A faucet pays out of a **finite, pre-funded treasury wallet**. If it dispensed tokens to anyone,
with no proof of address ownership and no rate limits, automated bots would empty it within
minutes and no one else could test. The limits above keep a shared resource usable for everyone.

The supply is also gated **upstream**, before this faucet ever sees a token:

- The treasury is funded from **[Circle's official faucet](https://faucet.circle.com)**, which
  limits roughly **20 USDC per address per 2 hours per chain** and applies bot protection.
- Circle's programmatic faucet API (`POST /v1/faucet/drips`) requires a **Circle account
  upgraded to mainnet** (a paid API key). It is not an open, anonymous endpoint.

So there is no infinite, credential-free tap anywhere in the chain. As an *end user of this app*
you still get a one-click experience — the constraints live on the token *supply* side, which
the operator manages.

## Data handling

The faucet server is intentionally minimal and stores **no personal data and nothing on disk**:

- **Challenge nonces** — held in memory only, single-use, and evicted on expiry.
- **Last-claim timestamps** — an in-memory map of `address -> time` used solely to enforce the
  per-address cooldown.
- **No PII, no accounts, no analytics, no persistence.** Restarting the server clears all of the
  above. Public blockchain data (the resulting transaction) is, of course, public on Arc.

**Participant private keys are never handled by any server.** When you choose "generate a
wallet", the keypair is created entirely in your browser with viem. The private key is shown
only to you (copy it, or download a passphrase-encrypted keystore) and is used to sign locally.
It is never transmitted, logged, or stored — the faucet API only ever receives an *address* and
an optional *signature*.

Standard server access logs may record IP addresses for rate limiting and abuse handling, per
the operator's hosting setup.

## Operator responsibilities

If you deploy this faucet you are the operator and you must:

- Keep the **treasury wallet funded** with Arc Testnet USDC from
  [faucet.circle.com](https://faucet.circle.com).
- Protect `TREASURY_PRIVATE_KEY` — keep it in `.env` only, never commit or log it, and rotate it
  immediately if it is ever exposed.
- Tune the limits above to match the size of your treasury and expected usage.

## Abuse

The per-address and per-IP limits are the first line of defense. Operators may additionally
block addresses or IPs, lower the dispensed amount, or pause the faucet at any time. Testnet
tokens carry no value, so abuse harms only other testers' access — please claim only what you
need.

## Disclaimer

This software is provided "as is" under the [MIT License](./LICENSE), without warranty. Arc
Testnet, Circle's faucet, and their policies are operated by third parties and may change at any
time; the limits quoted here for Circle's faucet are indicative, not authoritative — always
check [faucet.circle.com](https://faucet.circle.com) and the
[Arc documentation](https://docs.arc.network) for current terms.
