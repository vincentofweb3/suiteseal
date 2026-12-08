"use client";

import type { Seal } from "@/lib/core";
import { ActionButton } from "./Actions";
import { useApp } from "./Providers";

export function SealActions({ seal, digest }: { seal: Seal; digest: string | null }) {
  const { wallet } = useApp();
  const matches = digest ? seal.source_hash === digest : null;
  if (wallet?.address === seal.sealer) {
    return (
      <div className="row gap actions">
        <span className="muted small own-seal">You sealed this, so others confirm it. If the result was wrong, withdraw it.</span>
        <ActionButton label="Withdraw" action={{ kind: "withdraw", pkgPath: seal.pkg_path, sealId: seal.id }} />
      </div>
    );
  }
  return (
    <div className="row gap actions">
      {matches === false ? null : (
        <ActionButton
          variant="dark"
          label="Confirm"
          action={{ kind: "confirm", pkgPath: seal.pkg_path, sealId: seal.id, sealHash: seal.source_hash, sealTests: seal.test_count, digest }}
        />
      )}
      <ActionButton variant={matches === false ? "dark" : "ghost"} label="Dispute" action={{ kind: "dispute", pkgPath: seal.pkg_path, sealId: seal.id }} />
    </div>
  );
}
