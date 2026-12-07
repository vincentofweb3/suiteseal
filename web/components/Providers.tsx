"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { refreshRegistry } from "@/app/actions";
import { config } from "@/lib/config";
import { formatGnot, gnowebLink, parseUgnot, summarizeAbciLog, type Tone } from "@/lib/core";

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
    networkInfo?: { chainId: string; rpcUrl: string };
  }): Promise<AdenaResponse<{ hash?: string; height?: string | number; log?: string; error?: { message?: string } }>>;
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

interface AppContextValue {
  toast: (message: string, tone?: Tone, link?: ToastItem["link"]) => void;
  wallet: Wallet | null;
  balance: string | null;
  adena: AdenaPresence;
  connecting: boolean;
  walletOpen: boolean;
  openWallet: () => void;
  closeWallet: () => void;
  connect: () => Promise<Wallet | null>;
  disconnect: () => void;
  callRealm: (func: string, args: string[]) => Promise<boolean>;
}

const REMEMBER_KEY = "suiteseal.wallet";
const DETECT_DELAYS = [0, 250, 800, 2000];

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

function accepted(response: AdenaResponse): boolean {
  return response.status === "success" || response.type === "ALREADY_CONNECTED" || response.code === 4001;
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [adena, setAdena] = useState<AdenaPresence>("checking");
  const [connecting, setConnecting] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const nextId = useRef(1);
  const listening = useRef(false);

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
    const timers = DETECT_DELAYS.map((delay, index) =>
      setTimeout(async () => {
        if (cancelled) return;
        const provider = window.adena;
        if (!provider) {
          if (index === DETECT_DELAYS.length - 1) setAdena((state) => (state === "present" ? state : "missing"));
          return;
        }
        setAdena("present");
        if (!remembered() || listening.current) return;
        listen(provider);
        const account = await provider.GetAccount().catch(() => null);
        if (cancelled) return;
        if (account?.status === "success" && account.data) adopt(account.data);
        else remember(false);
      }, delay),
    );
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [adopt, listen]);

  const openWallet = useCallback(() => setWalletOpen(true), []);
  const closeWallet = useCallback(() => setWalletOpen(false), []);

  const connect = useCallback(async (): Promise<Wallet | null> => {
    const provider = window.adena;
    if (!provider) {
      setAdena("missing");
      setWalletOpen(true);
      return null;
    }
    setAdena("present");
    setConnecting(true);
    try {
      const established = await provider.AddEstablish("SuiteSeal");
      if (!accepted(established)) {
        toast(established.message || "The connection was not approved in Adena.", "warn");
        return null;
      }
      const account = await provider.GetAccount();
      if (account.status !== "success" || !account.data) {
        toast(account.message || "Could not read the Adena account.", "warn");
        return null;
      }
      adopt(account.data);
      listen(provider);
      remember(true);
      setWalletOpen(false);
      if (account.data.chainId !== config.chainId) {
        toast(`Adena is on ${account.data.chainId}. It switches to ${config.chainId} when you sign.`, "info");
      } else {
        toast("Wallet connected.", "good");
      }
      return { address: account.data.address, chainId: account.data.chainId };
    } catch (error) {
      toast(String((error as Error)?.message ?? error), "bad");
      return null;
    } finally {
      setConnecting(false);
    }
  }, [toast, adopt, listen]);

  const disconnect = useCallback(() => {
    remember(false);
    setWallet(null);
    setBalance(null);
    toast("Disconnected. Remove SuiteSeal from Adena's connected apps to revoke it fully.", "info");
  }, [toast]);

  const callRealm = useCallback(
    async (func: string, args: string[]): Promise<boolean> => {
      const current = wallet || (await connect());
      const provider = window.adena;
      if (!current || !provider) return false;
      try {
        const response = await provider.DoContract({
          messages: [{ type: "/vm.m_call", value: { caller: current.address, send: "", pkg_path: config.registry, func, args } }],
          memo: "suiteseal",
          gasFee: Number.parseInt(config.gasFee, 10) || 30000,
          gasWanted: Number.parseInt(config.gasWanted, 10) || 30000000,
          networkInfo: { chainId: config.chainId, rpcUrl: config.rpc },
        });
        if (response.status === "success") {
          const link = gnowebLink(config, config.registry);
          toast(`${func} recorded${response.data?.height ? ` at block ${response.data.height}` : ""}.`, "good", link ? { href: link, text: "Open the registry" } : undefined);
          await refreshRegistry();
          router.refresh();
          void refreshBalance(current.address);
          return true;
        }
        const detail = response.data?.log ? summarizeAbciLog(response.data.log) : response.data?.error?.message || response.message;
        toast(detail || "The transaction failed.", "bad");
        return false;
      } catch (error) {
        toast(String((error as Error)?.message ?? error), "bad");
        return false;
      }
    },
    [wallet, connect, toast, router, refreshBalance],
  );

  const value = useMemo(
    () => ({ toast, wallet, balance, adena, connecting, walletOpen, openWallet, closeWallet, connect, disconnect, callRealm }),
    [toast, wallet, balance, adena, connecting, walletOpen, openWallet, closeWallet, connect, disconnect, callRealm],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="assertive">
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
