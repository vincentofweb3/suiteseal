import { cache } from "react";
import { config } from "./config.ts";
import {
  fetchPackage,
  isNotFound,
  isPkgPath,
  renderJSON,
  sourceHash,
  summarizeFiles,
  type FetchInit,
  type FileSummary,
  type PackageState,
  type RegistrySummary,
  type RequestEntry,
  type Seal,
} from "./core.ts";

export const REGISTRY_TAG = "registry";
export const SOURCE_TAG = "source";

const LIVE: FetchInit = { next: { revalidate: 30, tags: [REGISTRY_TAG] } };
const SOURCE: FetchInit = { next: { revalidate: 3600, tags: [SOURCE_TAG] } };

export type Loaded<T> = { ok: true; data: T } | { ok: false; missing: boolean; error: string };

async function load<T>(run: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    return { ok: false, missing: isNotFound(error), error: String((error as Error)?.message ?? error) };
  }
}

export interface SourceInfo {
  pkgPath: string;
  hash: string;
  files: FileSummary[];
  bytes: number;
  testFiles: number;
}

export const getSummary = cache(() =>
  load(async () => (await renderJSON<RegistrySummary>(config.rpc, config.registry, "json", LIVE)) as RegistrySummary),
);

export const getRequests = cache(() =>
  load(async () => (await renderJSON<RequestEntry[]>(config.rpc, config.registry, "json/requests", LIVE)) || []),
);

export const getPackageState = cache((pkgPath: string) =>
  load(async () => {
    if (!isPkgPath(pkgPath)) throw new Error("not a package path");
    return renderJSON<PackageState>(config.rpc, config.registry, `json/pkg/${pkgPath}`, LIVE);
  }),
);

export const getSeal = cache((id: number) =>
  load(async () => {
    if (!Number.isInteger(id) || id < 1) return null;
    return renderJSON<Seal>(config.rpc, config.registry, `json/seal/${id}`, LIVE);
  }),
);

export const getSource = cache((pkgPath: string) =>
  load(async (): Promise<SourceInfo> => {
    if (!isPkgPath(pkgPath)) throw new Error("not a package path");
    const files = await fetchPackage(config.rpc, pkgPath, { init: SOURCE, concurrency: 6 });
    const summaries = await summarizeFiles(files);
    return {
      pkgPath,
      hash: await sourceHash(files),
      files: summaries,
      bytes: summaries.reduce((sum, file) => sum + file.bytes, 0),
      testFiles: summaries.filter((file) => file.test).length,
    };
  }),
);
