import { jsonResponse, preflight } from "@/lib/api";
import { getSummary } from "@/lib/chain";
import { config } from "@/lib/config";

export async function GET() {
  const summary = await getSummary();
  return jsonResponse({
    network: { name: config.network, chain_id: config.chainId, rpc: config.rpc },
    registry: config.registry,
    deployed: summary.ok ? true : summary.missing ? false : null,
    summary: summary.ok ? summary.data : null,
    error: summary.ok || summary.missing ? null : summary.error,
  });
}

export const OPTIONS = preflight;
