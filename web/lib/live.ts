import { config } from "./config.ts";

export interface ChainStatus {
  chainId: string;
  height: number;
  time: string;
}

export async function getChainStatus(): Promise<ChainStatus | null> {
  try {
    const response = await fetch(`${config.rpc.replace(/\/+$/, "")}/status`, {
      next: { revalidate: 4 },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const info = body?.result?.sync_info;
    const height = Number.parseInt(String(info?.latest_block_height ?? ""), 10);
    if (!Number.isFinite(height)) return null;
    return { chainId: String(body?.result?.node_info?.network ?? config.chainId), height, time: String(info?.latest_block_time ?? "") };
  } catch {
    return null;
  }
}
