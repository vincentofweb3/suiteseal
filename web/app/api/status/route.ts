import { jsonResponse, preflight } from "@/lib/api";
import { config } from "@/lib/config";
import { getChainStatus } from "@/lib/live";

export async function GET() {
  const status = await getChainStatus();
  if (!status) return jsonResponse({ network: config.network, chain_id: config.chainId, error: "the RPC did not answer" }, { status: 502 });
  return jsonResponse({ network: config.network, chain_id: status.chainId, height: status.height, time: status.time }, { maxAge: 4, stale: 10 });
}

export const OPTIONS = preflight;
