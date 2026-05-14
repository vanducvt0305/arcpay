"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount, useReadContract, useSwitchChain } from "wagmi";
import { parseEther } from "viem";
import { REGISTRY_ADDRESS, REGISTRY_ABI } from "@/config/contract";
import { WalletButton } from "@/components/WalletButton";
import { arcTestnet } from "@/config/wagmi";
import { useSendTx } from "@/hooks/useSendTx";
import { parseContractError } from "@/lib/errors";
import Link from "next/link";

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

export default function PayPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: resolvedAddress, isLoading: isResolving } = useReadContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "resolve",
    args: [username],
  });

  const { data: myName } = useReadContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "reverseLookup",
    args: [address!],
    query: { enabled: !!address },
  });

  const {
    send,
    hash: txHash,
    isSigning,
    isConfirming,
    isPending,
    isSuccess,
    error: txError,
    wrongChain,
  } = useSendTx();

  const found = resolvedAddress && resolvedAddress !== ZERO_ADDR;
  const isSelf = address?.toLowerCase() === resolvedAddress?.toLowerCase();
  const payErrorMessage = parseContractError(txError);

  async function handleSend() {
    if (!amount || !found) return;
    try {
      await send({
        address: REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "pay",
        args: [username],
        value: parseEther(amount),
      });
    } catch {
      // Surfaced via payErrorMessage
    }
  }

  if (isResolving) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400">
          <svg
            className="w-5 h-5 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          Looking up @{username}...
        </div>
      </main>
    );
  }

  if (!found) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="glass-strong rounded-2xl p-10 text-center max-w-md animate-in">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Not Found</h1>
          <p className="text-slate-400 mb-6">
            @{username} is not registered on ArcPay
          </p>
          <Link
            href="/"
            className="text-indigo-400 hover:text-indigo-300 text-sm transition"
          >
            ← Back to home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <>
      {/* Navbar */}
      <nav className="fixed top-0 inset-x-0 z-50 glass">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
              A
            </div>
            <span className="text-lg font-semibold text-white">ArcPay</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/activity"
              className="text-sm text-slate-400 hover:text-white transition"
            >
              Explorer
            </Link>
            {isConnected && myName && (
              <span className="text-sm text-indigo-300 font-medium">
                @{myName}
              </span>
            )}
            <WalletButton />
          </div>
        </div>
      </nav>

      <main className="flex-1 flex flex-col items-center px-4 pt-28 pb-16">
        {/* Search bar */}
        <div className="w-full max-w-md mb-6 animate-in">
          <div className="glass-strong rounded-2xl p-2 flex items-center gap-2">
            <div className="flex-1 flex items-center gap-3 pl-4">
              <svg
                className="w-4 h-4 text-slate-500 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Search another user..."
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    router.push(`/pay/${searchQuery}`);
                  }
                }}
                className="w-full py-2.5 bg-transparent text-white placeholder-slate-500 focus:outline-none"
              />
            </div>
            <button
              onClick={() => searchQuery.trim() && router.push(`/pay/${searchQuery}`)}
              disabled={!searchQuery.trim()}
              className="btn-primary px-6 py-2.5 rounded-xl text-white text-sm font-medium disabled:opacity-30"
            >
              Go
            </button>
          </div>
        </div>

        <div className="w-full max-w-md animate-in">
          {/* Recipient card */}
          <div className="glass-strong rounded-2xl p-8 glow-sm">
            {/* Avatar + name */}
            <div className="text-center mb-8">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-3xl font-bold mx-auto mb-4">
                {username[0]?.toUpperCase()}
              </div>
              <h1 className="text-2xl font-bold text-white">@{username}</h1>
              <p className="text-sm text-slate-500 font-mono mt-1 break-all">
                {resolvedAddress}
              </p>
            </div>

            {/* Success state */}
            {isSuccess && (
              <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center animate-in mb-6">
                <svg
                  className="w-10 h-10 text-emerald-400 mx-auto mb-3"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="text-emerald-400 font-medium mb-1">
                  Payment sent!
                </p>
                <p className="text-sm text-slate-400">
                  {amount} USDC → @{username}
                </p>
                <a
                  href={`https://testnet.arcscan.app/tx/${txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-indigo-400 hover:text-indigo-300 mt-2 inline-block transition"
                >
                  View on Explorer →
                </a>
              </div>
            )}

            {/* Payment form */}
            {!isSuccess && (
              <>
                <div className="mb-4">
                  <label className="text-xs text-slate-500 uppercase tracking-wider mb-2 block">
                    Amount
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      min="0"
                      step="0.01"
                      className="w-full pl-4 pr-20 py-4 rounded-xl input-dark text-white text-2xl font-medium"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">
                      USDC
                    </span>
                  </div>
                </div>

                <div className="mb-6">
                  <label className="text-xs text-slate-500 uppercase tracking-wider mb-2 block">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="What's this for?"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl input-dark text-white text-sm"
                  />
                </div>

                {payErrorMessage && (
                  <div className="mb-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    {payErrorMessage}
                  </div>
                )}

                {!isConnected ? (
                  <div className="flex justify-center">
                    <WalletButton />
                  </div>
                ) : wrongChain ? (
                  <button
                    onClick={() => switchChain({ chainId: arcTestnet.id })}
                    className="w-full py-4 rounded-xl font-semibold text-lg text-white bg-amber-600 hover:bg-amber-500 transition"
                  >
                    Switch to Arc Testnet
                  </button>
                ) : isSelf ? (
                  <div className="text-center p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-sm">
                    This is your own payment page
                  </div>
                ) : (
                  <button
                    onClick={handleSend}
                    disabled={
                      !amount || parseFloat(amount) <= 0 || isPending
                    }
                    className="w-full btn-primary py-4 rounded-xl text-white font-semibold text-lg"
                  >
                    {isPending ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg
                          className="w-5 h-5 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                          />
                        </svg>
                        {isConfirming ? "Confirming..." : isSigning ? "Sign in wallet..." : "Sending..."}
                      </span>
                    ) : (
                      `Send ${amount || "0"} USDC`
                    )}
                  </button>
                )}
              </>
            )}
          </div>

          {/* Share hint for owner */}
          {isSelf && (
            <div className="mt-6 glass rounded-xl p-4 text-center animate-in">
              <p className="text-sm text-slate-400 mb-2">
                Share your payment link
              </p>
              <CopyLink username={username} />
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function CopyLink({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);
  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/pay/${username}`
      : `/pay/${username}`;

  function handleCopy() {
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm hover:bg-indigo-500/20 transition"
    >
      <span className="font-mono truncate max-w-[250px]">{link}</span>
      {copied ? (
        <svg
          className="w-4 h-4 text-emerald-400 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 13l4 4L19 7"
          />
        </svg>
      ) : (
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
      )}
    </button>
  );
}
