"use client";

import { useEffect, useState } from "react";
import { useAccount, useBalance, useReadContract, useSwitchChain } from "wagmi";
import Link from "next/link";
import { WalletButton } from "@/components/WalletButton";
import { REGISTRY_ADDRESS, REGISTRY_ABI } from "@/config/contract";
import { arcTestnet } from "@/config/wagmi";
import { useSendTx } from "@/hooks/useSendTx";
import { parseContractError } from "@/lib/errors";

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

export default function Home() {
  const { address, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const [searchQuery, setSearchQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [registerName, setRegisterName] = useState("");

  const { data: resolvedAddress, refetch: refetchResolve } = useReadContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "resolve",
    args: [searchQuery],
    query: { enabled: false },
  });

  const { data: myName, refetch: refetchMyName } = useReadContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: "reverseLookup",
    args: [address!],
    query: { enabled: !!address },
  });

  const { data: balance } = useBalance({
    address,
    chainId: arcTestnet.id,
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
    reset: resetWrite,
    wrongChain,
  } = useSendTx();

  useEffect(() => {
    resetWrite();
    setRegisterName("");
  }, [address, resetWrite]);

  useEffect(() => {
    if (isSuccess) refetchMyName();
  }, [isSuccess, refetchMyName]);

  const hasNoGas = balance && balance.value === BigInt(0);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setSearched(true);
    await refetchResolve();
  }

  async function handleRegister() {
    if (!registerName.trim()) return;
    resetWrite();
    try {
      await send({
        address: REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "register",
        args: [registerName.toLowerCase()],
      });
    } catch {
      // Surfaced via txError below
    }
  }

  const found = resolvedAddress && resolvedAddress !== ZERO_ADDR;
  const notFound = searched && resolvedAddress === ZERO_ADDR;
  const errorMessage = parseContractError(txError);

  return (
    <>
      {/* Navbar */}
      <nav className="fixed top-0 inset-x-0 z-50 glass">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
              A
            </div>
            <span className="text-lg font-semibold text-white">ArcPay</span>
          </div>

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

      <main className="flex-1 flex flex-col items-center pt-32 px-4 pb-16">
        {/* Hero */}
        <section className="text-center mb-12 animate-in">
          <h1 className="text-5xl sm:text-6xl font-bold mb-4 bg-gradient-to-r from-white via-indigo-200 to-purple-300 bg-clip-text text-transparent">
            Your identity on Arc
          </h1>
          <p className="text-lg text-slate-400 max-w-md mx-auto">
            Register a username, share it with anyone, and receive USDC
            instantly on Arc Testnet.
          </p>
        </section>

        {/* Search */}
        <section className="w-full max-w-xl mb-16 animate-in">
          <div className="glass-strong rounded-2xl p-2 glow-sm flex items-center gap-2">
            <div className="flex-1 flex items-center gap-3 pl-4">
              <svg
                className="w-5 h-5 text-slate-500 shrink-0"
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
                placeholder="Search a username..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                  setSearched(false);
                }}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="w-full py-3 bg-transparent text-white placeholder-slate-500 focus:outline-none text-lg"
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={!searchQuery.trim()}
              className="btn-primary px-8 py-3 rounded-xl text-white font-medium disabled:opacity-30"
            >
              Search
            </button>
          </div>

          {/* Search result */}
          {found && (
            <div className="mt-4 glass-strong rounded-2xl p-5 animate-in">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold">
                  {searchQuery[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="text-white font-semibold text-lg">
                    @{searchQuery}
                  </p>
                  <p className="text-xs text-slate-500">Registered on Arc Testnet</p>
                </div>
              </div>
              <div className="bg-black/30 rounded-xl px-4 py-3">
                <p className="text-xs text-slate-500 mb-1">Wallet Address</p>
                <p className="font-mono text-sm text-indigo-300 break-all">
                  {resolvedAddress}
                </p>
              </div>
              <Link
                href={`/pay/${searchQuery}`}
                className="mt-4 btn-primary w-full py-3 rounded-xl text-white font-medium inline-flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Send USDC to @{searchQuery}
              </Link>
            </div>
          )}

          {notFound && (
            <div className="mt-4 glass-strong rounded-2xl p-5 text-center animate-in">
              <p className="text-slate-400">
                <span className="text-white font-medium">@{searchQuery}</span>{" "}
                is not registered yet
              </p>
              {isConnected && !myName && (
                <button
                  onClick={() => setRegisterName(searchQuery)}
                  className="mt-3 text-sm text-indigo-400 hover:text-indigo-300 transition"
                >
                  Claim this username →
                </button>
              )}
            </div>
          )}
        </section>

        {/* Register Card */}
        {isConnected && !myName && (
          <section className="w-full max-w-xl animate-in">
            <div className="glass-strong rounded-2xl p-8 glow-sm">
              <h2 className="text-xl font-semibold text-white mb-1">
                Claim your username
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                3–20 characters, lowercase letters, numbers, and underscores only.
              </p>

              {wrongChain && (
                <div className="mb-4">
                  <button
                    onClick={() => switchChain({ chainId: arcTestnet.id })}
                    className="w-full py-3 rounded-xl font-medium text-white bg-amber-600 hover:bg-amber-500 transition"
                  >
                    Switch to Arc Testnet
                  </button>
                </div>
              )}

              {!wrongChain && hasNoGas && (
                <div className="mb-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm">
                  Your wallet has 0 USDC on Arc Testnet. You need gas to register.
                </div>
              )}

              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 text-lg">
                    @
                  </span>
                  <input
                    type="text"
                    placeholder="your_name"
                    value={registerName}
                    onChange={(e) =>
                      setRegisterName(
                        e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                      )
                    }
                    maxLength={20}
                    className="w-full pl-9 pr-4 py-3.5 rounded-xl input-dark text-white text-lg"
                  />
                </div>
                <button
                  onClick={handleRegister}
                  disabled={
                    isPending || registerName.length < 3 || !!hasNoGas || wrongChain
                  }
                  className="btn-success px-8 py-3.5 rounded-xl text-white font-medium"
                >
                  {isPending ? (
                    <span className="flex items-center gap-2">
                      <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      {isConfirming ? "Confirming" : isSigning ? "Sign in wallet" : "Registering"}
                    </span>
                  ) : (
                    "Register"
                  )}
                </button>
              </div>

              {isPending && (
                <div className="mt-4 flex items-center justify-between">
                  {txHash && (
                    <a
                      href={`https://testnet.arcscan.app/tx/${txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-indigo-400 hover:text-indigo-300 transition truncate"
                    >
                      View on Explorer: {txHash.slice(0, 10)}...
                    </a>
                  )}
                  <button
                    onClick={resetWrite}
                    className="text-xs text-slate-500 hover:text-slate-300 transition ml-auto"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {isSuccess && (
                <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm animate-in">
                  Username registered successfully!
                </div>
              )}

              {errorMessage && (
                <div className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-in">
                  {errorMessage}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Already registered */}
        {isConnected && myName && (
          <section className="w-full max-w-xl animate-in">
            <div className="glass-strong rounded-2xl p-8 glow-sm text-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4">
                {myName[0]?.toUpperCase()}
              </div>
              <p className="text-2xl font-bold text-white mb-1">@{myName}</p>
              <p className="text-sm text-slate-400 mb-4">Your registered username</p>
              <div className="bg-black/30 rounded-xl px-4 py-3 inline-block mb-6">
                <p className="font-mono text-sm text-indigo-300 break-all">
                  {address}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href={`/pay/${myName}`}
                  className="btn-primary px-6 py-3 rounded-xl text-white font-medium inline-flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  View Payment Page
                </Link>
                <CopyLinkButton username={myName} />
              </div>
            </div>
          </section>
        )}

        {/* Footer info */}
        <footer className="mt-auto pt-16 pb-8 text-center">
          <p className="text-xs text-slate-600">
            Powered by Arc Testnet — Contract{" "}
            <a
              href={`https://testnet.arcscan.app/address/${REGISTRY_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-500/60 hover:text-indigo-400 transition"
            >
              {REGISTRY_ADDRESS?.slice(0, 6)}...{REGISTRY_ADDRESS?.slice(-4)}
            </a>
          </p>
        </footer>
      </main>
    </>
  );
}

function CopyLinkButton({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    const link =
      typeof window !== "undefined"
        ? `${window.location.origin}/pay/${username}`
        : `/pay/${username}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      onClick={handleCopy}
      className="px-6 py-3 rounded-xl glass text-white font-medium inline-flex items-center justify-center gap-2 hover:bg-white/10 transition"
    >
      {copied ? (
        <>
          <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Copied!
        </>
      ) : (
        <>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy Link
        </>
      )}
    </button>
  );
}
