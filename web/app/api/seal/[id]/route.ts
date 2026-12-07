import { jsonResponse, preflight } from "@/lib/api";
import { getSeal } from "@/lib/chain";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) return jsonResponse({ error: "a seal id is a positive integer" }, { status: 400 });
  const seal = await getSeal(id);
  if (!seal.ok) return jsonResponse({ error: seal.missing ? "the registry is not deployed" : seal.error }, { status: seal.missing ? 404 : 502 });
  if (!seal.data) return jsonResponse({ error: `seal ${id} does not exist` }, { status: 404 });
  return jsonResponse(seal.data);
}

export const OPTIONS = preflight;
