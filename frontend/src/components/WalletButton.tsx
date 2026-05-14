"use client";

import { useEffect, useRef, useState } from "react";
import { useDisconnect } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";

export function WalletButton() {
  const { disconnect } = useDisconnect();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openConnectModal,
        openChainModal,
        authenticationStatus,
        mounted,
      }) => {
        const ready =
          mounted && authenticationStatus !== "loading";
        const connected =
          ready &&
          account &&
          chain &&
          (!authenticationStatus || authenticationStatus === "authenticated");

        return (
          <div
            aria-hidden={!ready}
            style={
              !ready
                ? {
                    opacity: 0,
                    pointerEvents: "none",
                    userSelect: "none",
                  }
                : undefined
            }
          >
            {!connected ? (
              <button
                onClick={openConnectModal}
                type="button"
                className="btn-primary px-4 py-2.5 rounded-xl text-white text-sm font-medium"
              >
                Connect Wallet
              </button>
            ) : chain.unsupported ? (
              <button
                onClick={openChainModal}
                type="button"
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition"
              >
                Wrong network
              </button>
            ) : (
              <div ref={ref} className="relative">
                <button
                  onClick={() => setOpen(!open)}
                  type="button"
                  className="flex items-center gap-2 px-3 py-2 rounded-xl glass text-white text-sm hover:bg-white/10 transition"
                >
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500" />
                  {account.displayName}
                </button>
                {open && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl glass-strong p-2 z-50 animate-in">
                    <p className="px-3 py-2 text-xs text-slate-400 font-mono truncate">
                      {account.address}
                    </p>
                    {account.displayBalance && (
                      <p className="px-3 pb-2 text-xs text-slate-500">
                        {account.displayBalance}
                      </p>
                    )}
                    <button
                      onClick={() => {
                        disconnect();
                        setOpen(false);
                      }}
                      type="button"
                      className="w-full text-left px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-white/5 transition"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}
