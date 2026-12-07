"use server";

import { updateTag } from "next/cache";
import { REGISTRY_TAG } from "@/lib/chain";

export async function refreshRegistry(): Promise<void> {
  updateTag(REGISTRY_TAG);
}
