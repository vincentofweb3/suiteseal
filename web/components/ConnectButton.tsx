"use client";

import { useEffect, useRef, useState } from "react";
import { config } from "@/lib/config";
import { addressHue, gnowebLink, shortAddress } from "@/lib/core";
import { useApp } from "./Providers";

const ADENA_SITE = "https://adena.app";
const FAUCET = "https://faucet.gno.land";

function WalletGlyph() {
  return (
    <svg className="wallet-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a1 1 0 0 1 1 1v2" />
      <rect x="3.5" y="7.5" width="17" height="12" rx="2.5" />
      <circle cx="16.5" cy="13.5" r="1.3" />
    </svg>
  );
}

function Avatar({ address, size = 22 }: { address: string; size?: number }) {
  const hue = addressHue(address);
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, background: `conic-gradient(from ${hue}deg, hsl(${hue} 70% 55%), hsl(${(hue + 120) % 360} 70% 55%), hsl(${(hue + 240) % 360} 70% 55%), hsl(${hue} 70% 55%))` }}
    />
  );
}

function WalletDialog() {
  const { adena, connecting, walletOpen, walletError, closeWallet, connect, recheck } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (walletOpen && !element.open) element.showModal();
    if (!walletOpen && element.open) element.close();
  }, [walletOpen]);

  const label = adena === "present" ? "Detected" : adena === "missing" ? "Not detected" : "Looking…";

  return (
    <dialog ref={dialog} className="dialog wallet-dialog" onClose={closeWallet} aria-labelledby="wallet-title">
      <div className="dialog-head">
        <h3 id="wallet-title">Connect a wallet</h3>
        <button className="icon-btn" type="button" aria-label="Close" onClick={closeWallet}>
          ✕
        </button>
      </div>
      <div className="dialog-body">
        {walletError ? (
          <p className="callout callout-warn" role="alert">
            {walletError}
          </p>
        ) : null}
        <p>
          Browsing, inspecting packages and copying badges need no wallet. A wallet only signs what you add to the registry on {config.network}: a seal, a confirmation, a
          dispute or a request.
        </p>
        <div className={`wallet-option wallet-${adena}`}>
          <span className="wallet-icon">
            <WalletGlyph />
          </span>
          <span className="wallet-text">
            <strong>Adena</strong>
            <span>The browser extension wallet for Gno.land</span>
          </span>
          <span className={`wallet-state state-${adena}`}>{label}</span>
          {adena === "missing" ? (
            <a className="btn btn-seal btn-sm" href={ADENA_SITE} target="_blank" rel="noopener noreferrer">
              Install ↗
            </a>
          ) : (
            <button className="btn btn-seal btn-sm" type="button" disabled={connecting || adena === "checking"} onClick={() => connect()}>
              {connecting ? "Waiting…" : adena === "checking" ? "Looking…" : walletError ? "Try again" : "Connect"}
            </button>
          )}
        </div>
        {connecting ? (
          <p className="callout callout-info small" role="status">
            A small Adena window opens next to this one. Approve SuiteSeal there. If you do not see it, click the Adena icon in the browser toolbar.
          </p>
        ) : null}
        {adena === "missing" ? (
          <p className="muted small">
            Already installed?{" "}
            <button className="link-btn" type="button" onClick={recheck}>
              Check again
            </button>
            . Adena adds itself to a page when the page loads, so reload after installing or enabling it.
          </p>
        ) : null}
        <ul className="wallet-facts">
          <li>
            <strong>Cost.</strong> Up to {Number.parseInt(config.gasFee, 10) / 1_000_000} GNOT of gas per action, plus a storage deposit for the bytes it writes.
            Test GNOT has no value.
          </li>
          <li>
            <strong>No wallet?</strong> Every action also offers a prefilled gnoweb link and a <code>gnokey</code> command.
          </li>
          <li>
            <strong>Need test GNOT?</strong>{" "}
            <a href={FAUCET} target="_blank" rel="noopener noreferrer">
              Gno.land faucet ↗
            </a>
          </li>
        </ul>
      </div>
      <div className="dialog-foot">
        <button className="btn btn-ghost" type="button" onClick={closeWallet}>
          Keep browsing
        </button>
      </div>
    </dialog>
  );
}

function WalletMenu({ onClose }: { onClose: () => void }) {
  const { wallet, balance, disconnect } = useApp();
  const [copied, setCopied] = useState(false);
  if (!wallet) return null;
  const leaderboard = gnowebLink(config, config.registry, "verifiers");
  const wrongChain = wallet.chainId !== config.chainId;
  return (
    <div className="wallet-menu" role="menu">
      <div className="wallet-menu-head">
        <Avatar address={wallet.address} size={36} />
        <div>
          <strong>Adena</strong>
          <code className="wallet-address">{wallet.address}</code>
        </div>
      </div>
      <dl className="wallet-menu-facts">
        <div>
          <dt>Balance</dt>
          <dd>{balance ?? "…"}</dd>
        </div>
        <div>
          <dt>Network</dt>
          <dd className={wrongChain ? "warn-text" : undefined}>{wallet.chainId}</dd>
        </div>
      </dl>
      {wrongChain ? <p className="callout callout-warn small">Adena switches to {config.chainId} when you sign.</p> : null}
      <div className="wallet-menu-actions">
        <button
          type="button"
          role="menuitem"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(wallet.address);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            } catch {}
          }}
        >
          {copied ? "Copied ✓" : "Copy address"}
        </button>
        {leaderboard ? (
          <a role="menuitem" href={leaderboard} target="_blank" rel="noopener noreferrer" onClick={onClose}>
            Verifier leaderboard ↗
          </a>
        ) : null}
        <button
          type="button"
          role="menuitem"
          className="danger"
          onClick={() => {
            onClose();
            disconnect();
          }}
        >
          Disconnect
        </button>
      </div>
    </div>
  );
}

export function ConnectButton() {
  const { wallet, connecting, openWallet } = useApp();
  const [menu, setMenu] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const away = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);

  return (
    <div className="wallet" ref={root}>
      {wallet ? (
        <button type="button" className="btn wallet-chip" aria-haspopup="menu" aria-expanded={menu} title={wallet.address} onClick={() => setMenu((open) => !open)}>
          <Avatar address={wallet.address} />
          <span className="mono">{shortAddress(wallet.address)}</span>
          <span className="chevron" aria-hidden="true">
            ▾
          </span>
        </button>
      ) : (
        <button type="button" className="btn btn-dark wallet-connect" disabled={connecting} onClick={openWallet}>
          {connecting ? <span className="spinner spinner-inverse" aria-hidden="true" /> : <WalletGlyph />}
          <span>{connecting ? "Approve in Adena…" : "Connect wallet"}</span>
        </button>
      )}
      {menu && wallet ? <WalletMenu onClose={() => setMenu(false)} /> : null}
      <WalletDialog />
    </div>
  );
}
