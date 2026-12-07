"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { refreshRegistry } from "@/app/actions";
import { config } from "@/lib/config";
import { gnowebLink, summarizeAbciLog, type Tone } from "@/lib/core";

interface AdenaResponse<T = Record<string, unknown>> {
  status: "success" | "failure" | string;
  type?: string;
  message?: string;
  data?: T;
}

interface AdenaWallet {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<{ address: string; chainId: string }>>;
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

interface Wallet {
  address: string;
  chainId: string;
}

interface AppContextValue {
  toast: (message: string, tone?: Tone, link?: ToastItem["link"]) => void;
  wallet: Wallet | null;
  connect: () => Promise<Wallet | null>;
  callRealm: (func: string, args: string[]) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside <Providers>");
  return value;
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((message: string, tone: Tone = "info", link?: ToastItem["link"]) => {
    const id = nextId.current++;
    setToasts((items) => [...items, { id, message, tone, link }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 7000);
  }, []);

  const connect = useCallback(async (): Promise<Wallet | null> => {
    const adena = window.adena;
    if (!adena) {
      toast("Adena is not installed in this browser.", "warn", { href: "https://adena.app", text: "Get Adena" });
      return null;
    }
    try {
      const established = await adena.AddEstablish("SuiteSeal");
      if (established.status !== "success" && established.type !== "ALREADY_CONNECTED") {
        toast(established.message || "The connection was not approved.", "warn");
        return null;
      }
      const account = await adena.GetAccount();
      if (account.status !== "success" || !account.data) {
        toast(account.message || "Could not read the Adena account.", "warn");
        return null;
      }
      const next = { address: account.data.address, chainId: account.data.chainId };
      setWallet(next);
      if (next.chainId !== config.chainId) {
        toast(`Adena is on ${next.chainId}. It will switch to ${config.chainId} when you sign.`, "info");
      }
      return next;
    } catch (error) {
      toast(String((error as Error)?.message ?? error), "bad");
      return null;
    }
  }, [toast]);

  const callRealm = useCallback(
    async (func: string, args: string[]): Promise<boolean> => {
      const current = wallet || (await connect());
      const adena = window.adena;
      if (!current || !adena) return false;
      try {
        const response = await adena.DoContract({
          messages: [{ type: "/vm.m_call", value: { caller: current.address, send: "", pkg_path: config.registry, func, args } }],
          memo: "suiteseal",
          gasFee: Number.parseInt(config.gasFee, 10) || 10000,
          gasWanted: Number.parseInt(config.gasWanted, 10) || 100000000,
          networkInfo: { chainId: config.chainId, rpcUrl: config.rpc },
        });
        if (response.status === "success") {
          const link = gnowebLink(config, config.registry);
          toast(`${func} recorded${response.data?.height ? ` at block ${response.data.height}` : ""}.`, "good", link ? { href: link, text: "Open the registry" } : undefined);
          await refreshRegistry();
          router.refresh();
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
    [wallet, connect, toast, router],
  );

  const value = useMemo(() => ({ toast, wallet, connect, callRealm }), [toast, wallet, connect, callRealm]);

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
