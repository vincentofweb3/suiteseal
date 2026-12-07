import { jsonResponse, preflight } from "@/lib/api";
import { config } from "@/lib/config";
import { abciQuery, formatGnot, isAddress, parseUgnot } from "@/lib/core";

interface AccountBody {
  BaseAccount?: { coins?: string; sequence?: string };
}

export async function GET(_request: Request, { params }: { params: Promise<{ address: string }> }) {
  const address = (await params).address;
  if (!isAddress(address)) return jsonResponse({ error: "not a gno.land address" }, { status: 400 });
  try {
    const bytes = await abciQuery(config.rpc, `auth/accounts/${address}`, "", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    const text = new TextDecoder().decode(bytes).trim();
    const body = (text && text !== "null" ? JSON.parse(text) : {}) as AccountBody;
    const ugnot = parseUgnot(body.BaseAccount?.coins);
    return jsonResponse(
      { address, chain_id: config.chainId, ugnot, balance: formatGnot(ugnot), transactions: Number.parseInt(body.BaseAccount?.sequence ?? "0", 10) || 0 },
      { maxAge: 5, stale: 30 },
    );
  } catch (error) {
    return jsonResponse({ error: String((error as Error)?.message ?? error) }, { status: 502 });
  }
}

export const OPTIONS = preflight;
