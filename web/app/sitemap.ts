import type { MetadataRoute } from "next";
import { config } from "@/lib/config";
import { getScan } from "@/lib/scan";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const scan = await getScan();
  const pages = ["", "/health", "/developers"].map((path) => ({ url: `${config.siteUrl}${path}`, changeFrequency: "daily" as const }));
  const packages = (scan?.packages ?? [])
    .filter((entry) => entry.result === "pass" || entry.result === "fail")
    .slice(0, 5000)
    .map((entry) => ({ url: `${config.siteUrl}/pkg/${entry.pkg_path}`, changeFrequency: "weekly" as const }));
  return [...pages, ...packages];
}
