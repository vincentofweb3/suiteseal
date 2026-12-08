"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { refreshRegistry } from "@/app/actions";
import { config } from "@/lib/config";
import { formatGnot, gnowebLink, parseUgnot, summarizeAbciLog, walletAccepted, walletProblem, type Tone } from "@/lib/core";

interface AdenaResponse<T = Record<string, unknown>> {
  code?: number;
  status: "success" | "failure" | string;
  type?: string;
  message?: string;
  data?: T;
}

interface AdenaAccount {
  address: string;
  chainId: string;
  coins?: string;
  sequence?: string;
}

interface AdenaWallet {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<AdenaAccount>>;
  On?(event: "changedAccount" | "changedNetwork", listener: (value: string) => void): void;
  DoContract(request: {
    messages: Array<{ type: string; value: Record<string, unknown> }>;
    memo?: string;
    gasFee?: number;
    gasWanted?: number;
    commit?: boolean;
    networkInfo?: { chainId: string; rpcUrl: string };
  }): Promise<AdenaResponse<{ hash?: string; height?: string | number; log?: string; error?: string | { message?: string } | null }>>;
}

declare global {
  interface Window {
    adena?: AdenaWallet;
  }
}

interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  link?: { href: string; text: string };
}

export interface Wallet {
  address: string;
  chainId: string;
}

export type AdenaPresence = "checking" | "missing" | "present";

export type CallResult = { ok: true } | { ok: false; error: string };

interface AppContextValue {
  toast: (message: string, tone?: Tone, link?: ToastItem["link"]) => void;
  wallet: Wallet | null;
  balance: string | null;
  adena: AdenaPresence;
  connecting: boolean;
  walletOpen: boolean;
  walletError: string | null;
  openWallet: () => void;
  closeWallet: () => void;
  recheck: () => void;
  connect: () => Promise<Wallet | null>;
  disconnect: () => void;
  callRealm: (func: string, args: string[]) => Promise<CallResult>;
}

const REMEMBER_KEY = "suiteseal.wallet";
const DETECT_EVERY_MS = 300;
const DETECT_FOR_MS = 10_000;
const CONNECT_TIMEOUT_MS = 120_000;
const NOT_VISIBLE =
  "Adena is not visible on this page. If you just installed or enabled it, reload the page. In Brave or Chrome, check that the extension is allowed to run on this site.";
const NO_ANSWER = "Adena did not answer. Click the Adena icon in the browser toolbar, unlock it, then try again.";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside <Providers>");
  return value;
}

function remembered(): boolean {
  try {
    return window.localStorage.getItem(REMEMBER_KEY) === "adena";
  } catch {
    return false;
  }
}

function remember(on: boolean) {
  try {
    if (on) window.localStorage.setItem(REMEMBER_KEY, "adena");
    else window.localStorage.removeItem(REMEMBER_KEY);
  } catch {}
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [adena, setAdena] = useState<AdenaPresence>("checking");
  const [connecting, setConnecting] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const nextId = useRef(1);
  const listening = useRef(false);
  const toastLayer = useRef<HTMLDivElement>(null);

  const toast = useCallback((message: string, tone: Tone = "info", link?: ToastItem["link"]) => {
    const id = nextId.current++;
    setToasts((items) => [...items, { id, message, tone, link }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 7000);
  }, []);

  const refreshBalance = useCallback(async (address: string) => {
    try {
      const response = await fetch(`/api/account/${address}`, { cache: "no-store" });
      if (!response.ok) return;
      const body = (await response.json()) as { balance?: string };
      if (body.balance) setBalance(body.balance);
    } catch {}
  }, []);

  const adopt = useCallback(
    (account: AdenaAccount) => {
      setWallet({ address: account.address, chainId: account.chainId });
      if (account.coins !== undefined) setBalance(formatGnot(parseUgnot(account.coins)));
      void refreshBalance(account.address);
    },
    [refreshBalance],
  );

  const listen = useCallback(
    (provider: AdenaWallet) => {
      if (listening.current || typeof provider.On !== "function") return;
      listening.current = true;
      provider.On("changedAccount", async () => {
        const account = await provider.GetAccount().catch(() => null);
        if (account?.status === "success" && account.data) adopt(account.data);
        else setWallet(null);
      });
      provider.On("changedNetwork", (chainId) => {
        setWallet((current) => (current ? { ...current, chainId } : current));
      });
    },
    [adopt],
  );

  useEffect(() => {
    let cancelled = false;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      if (cancelled) return;
      const provider = window.adena;
      if (!provider) {
        if (Date.now() - started >= DETECT_FOR_MS) setAdena((state) => (state === "present" ? state : "missing"));
        else timer = setTimeout(look, DETECT_EVERY_MS);
        return;
      }
      setAdena("present");
      if (!remembered()) return;
      listen(provider);
      const account = await withTimeout(provider.GetAccount(), 15_000).catch(() => null);
      if (cancelled) return;
      if (account?.status === "success" && account.data) adopt(account.data);
      else remember(false);
    };
    void look();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [adopt, listen]);

  useEffect(() => {
    const layer = toastLayer.current;
    if (!layer || typeof layer.showPopover !== "function") return;
    try {
      const open = layer.matches(":popover-open");
      if (!toasts.length) {
        if (open) layer.hidePopover();
        return;
      }
      if (open && document.querySelector("dialog[open]")) layer.hidePopover();
      if (!layer.matches(":popover-open")) layer.showPopover();
    } catch {}
  }, [toasts]);

  const fail = useCallback((message: string) => {
    setWalletError(message);
    setWalletOpen(true);
  }, []);

  const connect = useCallback(async (): Promise<Wallet | null> => {
    const provider = window.adena;
    if (!provider) {
      setAdena((state) => (state === "checking" ? state : "missing"));
      setWalletError(null);
      setWalletOpen(true);
      return null;
    }
    setAdena("present");
    setWalletError(null);
    setConnecting(true);
    try {
      const established = await withTimeout(provider.AddEstablish("SuiteSeal"), CONNECT_TIMEOUT_MS);
      if (!established) {
        fail(NO_ANSWER);
        return null;
      }
      if (!walletAccepted(established)) {
        fail(walletProblem(established));
        return null;
      }
      const account = await withTimeout(provider.GetAccount(), 30_000);
      if (!account) {
        fail(NO_ANSWER);
        return null;
      }
      if (account.status !== "success" || !account.data) {
        fail(walletProblem(account));
        return null;
      }
      adopt(account.data);
      listen(provider);
      remember(true);
      setWalletOpen(false);
      if (account.data.chainId !== config.chainId) {
        toast(`Connected. Adena is on ${account.data.chainId}; it switches to ${config.chainId} when you sign.`, "info");
      } else {
        toast("Wallet connected.", "good");
      }
      return { address: account.data.address, chainId: account.data.chainId };
    } catch (error) {
      fail(String((error as Error)?.message ?? error));
      return null;
    } finally {
      setConnecting(false);
    }
  }, [toast, adopt, listen, fail]);

  const openWallet = useCallback(() => {
    if (window.adena) {
      void connect();
      return;
    }
    setWalletError(null);
    setWalletOpen(true);
  }, [connect]);

  const closeWallet = useCallback(() => {
    setWalletOpen(false);
    setWalletError(null);
  }, []);

  const recheck = useCallback(() => {
    if (window.adena) {
      setAdena("present");
      void connect();
      return;
    }
    setAdena("missing");
    setWalletError(NOT_VISIBLE);
  }, [connect]);

  const disconnect = useCallback(() => {
    remember(false);
    setWallet(null);
    setBalance(null);
    toast("Disconnected. Remove SuiteSeal from Adena's connected apps to revoke it fully.", "info");
  }, [toast]);

  const callRealm = useCallback(
    async (func: string, args: string[]): Promise<CallResult> => {
      const current = wallet || (await connect());
      const provider = window.adena;
      if (!current || !provider) return { ok: false, error: "Connect a wallet to sign, or use Other ways to sign." };
      try {
        const response = await withTimeout(
          provider.DoContract({
            messages: [{ type: "/vm.m_call", value: { caller: current.address, send: "", pkg_path: config.registry, func, args } }],
            memo: "suiteseal",
            gasFee: Number.parseInt(config.gasFee, 10) || 30000,
            gasWanted: Number.parseInt(config.gasWanted, 10) || 30000000,
            commit: true,
            networkInfo: { chainId: config.chainId, rpcUrl: config.rpc },
          }),
          CONNECT_TIMEOUT_MS,
        );
        if (!response) return { ok: false, error: NO_ANSWER };
        if (response.status === "success") {
          const link = gnowebLink(config, config.registry);
          toast(`${func} recorded${response.data?.height ? ` at block ${response.data.height}` : ""}.`, "good", link ? { href: link, text: "Open the registry" } : undefined);
          await refreshRegistry();
          router.refresh();
          void refreshBalance(current.address);
          return { ok: true };
        }
        const error = response.data?.error;
        const detail = response.data?.log
          ? summarizeAbciLog(response.data.log)
          : (typeof error === "string" ? error : error?.message) || walletProblem(response);
        return { ok: false, error: detail };
      } catch (error) {
        return { ok: false, error: String((error as Error)?.message ?? error) };
      }
    },
    [wallet, connect, toast, router, refreshBalance],
  );

  const value = useMemo(
    () => ({ toast, wallet, balance, adena, connecting, walletOpen, walletError, openWallet, closeWallet, recheck, connect, disconnect, callRealm }),
    [toast, wallet, balance, adena, connecting, walletOpen, walletError, openWallet, closeWallet, recheck, connect, disconnect, callRealm],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="assertive" popover="manual" ref={toastLayer}>
        {toasts.map((item) => (
          <div key={item.id} className={`toast toast-${item.tone}`} role="status">
            <span>{item.message}</span>
            {item.link ? (
              <a className="toast-link" href={item.link.href} target="_blank" rel="noopener noreferrer">
                {item.link.text} ↗
              </a>
            ) : null}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
