import { jsonResponse, preflight } from "@/lib/api";
import { getRequests } from "@/lib/chain";
import { config } from "@/lib/config";

export async function GET() {
  const requests = await getRequests();
  return jsonResponse({
    registry: config.registry,
    deployed: requests.ok ? true : requests.missing ? false : null,
    requests: requests.ok ? requests.data : [],
    error: requests.ok || requests.missing ? null : requests.error,
  });
}

export const OPTIONS = preflight;
