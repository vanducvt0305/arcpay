"use client";

import { useEffect, useState } from "react";
import { createPublicClient, http } from "viem";
import { arcTestnet } from "@/config/wagmi";
import { REGISTRY_ADDRESS, REGISTRY_ABI } from "@/config/contract";
import Link from "next/link";
import { WalletButton } from "@/components/WalletButton";

interface ActivityItem {
  type: "register" | "transfer" | "payment";
  txHash: string;
  blockNumber: bigint;
  timestamp?: number;
  name?: string;
  from?: string;
  to?: string;
  value?: string;
}

const PAGE_SIZE = 10;

const client = createPublicClient({
  chain: arcTestnet,
  transport: http(),
});

export default function ActivityPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [nameMap, setNameMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchActivity();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  async function getLogsInChunks(
    eventName: "NameRegistered" | "NameTransferred" | "Payment",
    fromBlock: bigint,
    toBlock: bigint,
  ) {
    const CHUNK = 9999n;
    const allLogs: Awaited<ReturnType<typeof client.getContractEvents>> = [];
    let start = fromBlock;
    while (start <= toBlock) {
      const end = start + CHUNK > toBlock ? toBlock : start + CHUNK;
      const logs = await client.getContractEvents({
        address: REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        eventName,
        fromBlock: start,
        toBlock: end,
      });
      allLogs.push(...logs);
      start = end + 1n;
    }
    return allLogs;
  }

  async function fetchActivity() {
    try {
      setLoading(true);
      setError("");
      const currentBlock = await client.getBlockNumber();
      const fromBlock = currentBlock > 50000n ? currentBlock - 50000n : 0n;

      const [regLogs, transferLogs, paymentLogs] = await Promise.all([
        getLogsInChunks("NameRegistered", fromBlock, currentBlock),
        getLogsInChunks("NameTransferred", fromBlock, currentBlock),
        getLogsInChunks("Payment", fromBlock, currentBlock),
      ]);

      const items: ActivityItem[] = [];

      for (const log of regLogs) {
        const l = log as unknown as {
          transactionHash: string;
          blockNumber: bigint;
          args: { name?: string; owner?: string };
        };
        items.push({
          type: "register",
          txHash: l.transactionHash,
          blockNumber: l.blockNumber,
          name: l.args.name,
          to: l.args.owner,
        });
      }

      for (const log of transferLogs) {
        const l = log as unknown as {
          transactionHash: string;
          blockNumber: bigint;
          args: { name?: string; from?: string; to?: string };
        };
        items.push({
          type: "transfer",
          txHash: l.transactionHash,
          blockNumber: l.blockNumber,
          name: l.args.name,
          from: l.args.from,
          to: l.args.to,
        });
      }

      for (const log of paymentLogs) {
        const l = log as unknown as {
          transactionHash: string;
          blockNumber: bigint;
          args: { from?: string; to?: string; name?: string; amount?: bigint };
        };
        const amt = l.args.amount ?? 0n;
        items.push({
          type: "payment",
          txHash: l.transactionHash,
          blockNumber: l.blockNumber,
          name: l.args.name,
          from: l.args.from,
          to: l.args.to,
          value: formatUsdc(amt),
        });
      }

      const blockNumbers = [...new Set(items.map((i) => i.blockNumber))];
      const blockMap = new Map<bigint, number>();
      await Promise.all(
        blockNumbers.map(async (bn) => {
          try {
            const block = await client.getBlock({ blockNumber: bn });
            blockMap.set(bn, Number(block.timestamp));
          } catch {}
        }),
      );
      for (const item of items) {
        item.timestamp = blockMap.get(item.blockNumber);
      }

      const allAddrs = new Set<string>();
      for (const item of items) {
        if (item.from) allAddrs.add(item.from);
        if (item.to) allAddrs.add(item.to);
      }
      const resolved = new Map<string, string>();
      await Promise.all(
        [...allAddrs].map(async (addr) => {
          try {
            const name = await client.readContract({
              address: REGISTRY_ADDRESS,
              abi: REGISTRY_ABI,
              functionName: "reverseLookup",
              args: [addr as `0x${string}`],
            });
            if (name) resolved.set(addr, name as string);
          } catch {}
        }),
      );
      setNameMap(resolved);

      items.sort((a, b) => Number(b.blockNumber - a.blockNumber));
      setActivities(items);
    } catch (e: unknown) {
      console.error(e);
      setError("Failed to fetch activity");
    } finally {
      setLoading(false);
    }
  }

  function matchesSearch(item: ActivityItem): boolean {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    if (item.name?.toLowerCase().includes(q)) return true;
    if (item.from?.toLowerCase().includes(q)) return true;
    if (item.to?.toLowerCase().includes(q)) return true;
    for (const [addr, name] of nameMap) {
      if (name.toLowerCase().includes(q)) {
        if (item.from?.toLowerCase() === addr.toLowerCase()) return true;
        if (item.to?.toLowerCase() === addr.toLowerCase()) return true;
      }
    }
    return false;
  }

  const filtered = activities.filter(matchesSearch);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
              href="/"
              className="text-sm text-slate-400 hover:text-white transition"
            >
              Home
            </Link>
            <WalletButton />
          </div>
        </div>
      </nav>

      <main className="flex-1 flex flex-col items-center pt-32 px-4 pb-16">
        <section className="text-center mb-10 animate-in">
          <h1 className="text-5xl sm:text-6xl font-bold mb-4 bg-gradient-to-r from-white via-indigo-200 to-purple-300 bg-clip-text text-transparent">
            ArcPay Explorer
          </h1>
          <p className="text-lg text-slate-400">
            All registrations and payments on ArcPay
          </p>
        </section>

        <section className="w-full max-w-3xl animate-in">
          {/* Search + Refresh */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 glass-strong rounded-xl p-2 flex items-center gap-3">
              <svg
                className="w-4 h-4 text-slate-500 shrink-0 ml-3"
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
                placeholder="Filter by username or wallet address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full py-1.5 bg-transparent text-white placeholder-slate-500 focus:outline-none text-sm"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-slate-500 hover:text-slate-300 transition mr-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <button
              onClick={fetchActivity}
              disabled={loading}
              className="px-4 py-3 rounded-xl glass text-sm text-slate-300 hover:text-white hover:bg-white/10 transition shrink-0"
            >
              {loading ? (
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                "Refresh"
              )}
            </button>
          </div>

          {/* Filter info */}
          {searchQuery && (
            <p className="text-xs text-slate-500 mb-4">
              Showing {filtered.length} result{filtered.length !== 1 ? "s" : ""} for &quot;{searchQuery}&quot;
            </p>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm mb-6">
              {error}
            </div>
          )}

          {loading && activities.length === 0 ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="glass-strong rounded-xl p-5 animate-pulse">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-white/5" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-white/5 rounded w-48" />
                      <div className="h-3 bg-white/5 rounded w-32" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="glass-strong rounded-2xl p-12 text-center">
              <svg
                className="w-12 h-12 text-slate-600 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
              <p className="text-slate-500">
                {searchQuery ? "No matching activity found" : "No activity yet"}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {paginated.map((item, i) => (
                  <ActivityCard key={`${item.txHash}-${i}`} item={item} nameMap={nameMap} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-2 rounded-lg glass text-sm text-slate-300 hover:text-white hover:bg-white/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    ← Prev
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                    .reduce<(number | "...")[]>((acc, p, idx, arr) => {
                      if (idx > 0 && p - arr[idx - 1] > 1) acc.push("...");
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, i) =>
                      p === "..." ? (
                        <span key={`dots-${i}`} className="px-2 text-slate-600">...</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => setPage(p)}
                          className={`w-10 h-10 rounded-lg text-sm font-medium transition ${
                            p === page
                              ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                              : "glass text-slate-400 hover:text-white hover:bg-white/10"
                          }`}
                        >
                          {p}
                        </button>
                      ),
                    )}

                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-2 rounded-lg glass text-sm text-slate-300 hover:text-white hover:bg-white/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}

function addrName(addr: string, nameMap: Map<string, string>) {
  return nameMap.get(addr) || null;
}

function UserLink({ addr, nameMap }: { addr: string; nameMap: Map<string, string> }) {
  const name = addrName(addr, nameMap);
  if (name) {
    return (
      <Link
        href={`/pay/${name}`}
        className="hover:underline underline-offset-2"
        onClick={(e) => e.stopPropagation()}
      >
        @{name}
      </Link>
    );
  }
  return <span>{shortAddr(addr)}</span>;
}

function ActivityCard({ item, nameMap }: { item: ActivityItem; nameMap: Map<string, string> }) {
  const icon = {
    register: {
      bg: "from-emerald-500 to-green-600",
      label: "Registered",
      svg: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
        />
      ),
    },
    transfer: {
      bg: "from-blue-500 to-cyan-600",
      label: "Transferred",
      svg: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
        />
      ),
    },
    payment: {
      bg: "from-purple-500 to-pink-600",
      label: "Payment",
      svg: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      ),
    },
  }[item.type];

  const timeAgo = item.timestamp ? formatTimeAgo(item.timestamp) : "";

  return (
    <div className="glass-strong rounded-xl p-5 hover:bg-white/[0.04] transition">
      <div className="flex items-center gap-4">
        <div
          className={`w-10 h-10 rounded-full bg-gradient-to-br ${icon.bg} flex items-center justify-center shrink-0`}
        >
          <svg
            className="w-5 h-5 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            {icon.svg}
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/5 text-slate-300">
              {icon.label}
            </span>
            {item.type === "payment" && (
              <>
                <span className="text-indigo-300 font-semibold">
                  <UserLink addr={item.from!} nameMap={nameMap} />
                </span>
                <span className="text-slate-500">→</span>
                <span className="text-emerald-300 font-semibold">
                  <UserLink addr={item.to!} nameMap={nameMap} />
                </span>
                <span className="text-white font-semibold">{item.value} USDC</span>
              </>
            )}
            {item.type === "register" && item.name && (
              <span className="text-white font-semibold">
                <Link href={`/pay/${item.name}`} className="hover:underline underline-offset-2">
                  @{item.name}
                </Link>
              </span>
            )}
            {item.type === "transfer" && item.name && (
              <span className="text-white font-semibold">
                <Link href={`/pay/${item.name}`} className="hover:underline underline-offset-2">
                  @{item.name}
                </Link>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {item.type === "register" && item.to && (
              <span>by <span className="text-slate-300"><UserLink addr={item.to} nameMap={nameMap} /></span></span>
            )}
            {item.type === "transfer" && (
              <span>
                <span className="text-slate-300"><UserLink addr={item.from!} nameMap={nameMap} /></span>
                {" → "}
                <span className="text-slate-300"><UserLink addr={item.to!} nameMap={nameMap} /></span>
              </span>
            )}
            {item.type === "payment" && (
              <span>by <span className="text-indigo-300"><UserLink addr={item.from!} nameMap={nameMap} /></span></span>
            )}
            {timeAgo && (
              <>
                <span className="text-slate-700">·</span>
                <span>{timeAgo}</span>
              </>
            )}
          </div>
        </div>

        <a
          href={`https://testnet.arcscan.app/tx/${item.txHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-9 h-9 rounded-lg glass flex items-center justify-center text-slate-500 hover:text-indigo-300 hover:bg-white/10 transition shrink-0"
          title="View on ArcScan"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </a>
      </div>
    </div>
  );
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function formatUsdc(wei: bigint): string {
  const whole = wei / 10n ** 18n;
  const frac = wei % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").slice(0, 4).replace(/0+$/, "");
  return fracStr ? `${whole}.${fracStr}` : whole.toString();
}

function formatTimeAgo(timestamp: number) {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;

  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(timestamp * 1000).toLocaleDateString();
}
