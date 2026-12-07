"use client";

import { shortAddress } from "@/lib/core";
import { useApp } from "./Providers";

export function ConnectButton() {
  const { wallet, connect } = useApp();
  return (
    <button
      type="button"
      className={`btn btn-dark${wallet ? " connected" : ""}`}
      title={wallet ? `${wallet.address} on ${wallet.chainId}` : "Connect the Adena wallet"}
      onClick={() => connect()}
    >
      {wallet ? shortAddress(wallet.address) : "Connect Adena"}
    </button>
  );
}
