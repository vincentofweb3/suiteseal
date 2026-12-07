import type { NetworkConfig } from "./core.ts";

export interface SiteConfig extends NetworkConfig {
  repo: string;
  siteUrl: string;
  examples: string[];
}

function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const config: SiteConfig = {
  network: process.env.NEXT_PUBLIC_SUITESEAL_NETWORK || "Onyx testnet",
  chainId: process.env.NEXT_PUBLIC_SUITESEAL_CHAIN_ID || "onyx-1",
  rpc: process.env.NEXT_PUBLIC_SUITESEAL_RPC || "https://rpc.onyx.testnets.gno.land:443",
  gnoweb: process.env.NEXT_PUBLIC_SUITESEAL_GNOWEB || "https://onyx.testnets.gno.land",
  registry: process.env.NEXT_PUBLIC_SUITESEAL_REGISTRY || "gno.land/r/nym-suiteseal001/suiteseal/v0",
  gasWanted: process.env.NEXT_PUBLIC_SUITESEAL_GAS_WANTED || "100000000",
  gasFee: process.env.NEXT_PUBLIC_SUITESEAL_GAS_FEE || "100000ugnot",
  repo: process.env.NEXT_PUBLIC_SUITESEAL_REPO || "https://github.com/vincentofweb3/suiteseal",
  siteUrl: siteUrl(),
  examples: ["gno.land/p/nt/avl/v0", "gno.land/p/nt/grc20/v0", "gno.land/p/nt/ufmt/v0", "gno.land/r/gnoland/blog"],
};
