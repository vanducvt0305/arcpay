"use client";

import { useEffect, useState } from "react";
import { createPublicClient, http } from "viem";
import { arcTestnet } from "@/config/wagmi";
import { REGISTRY_ADDRESS, REGISTRY_ABI } from "@/config/contract";
import Link from "next/link";
import { ConnectKitButton } from "connectkit";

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

const client = createPublicClient({
  chain: arcTestnet,
  transport: http(),
});

export default function ActivityPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchActivity();
  }, []);

  async function getLogsInChunks(
    eventName: "NameRegistered" | "NameTransferred",
    fromBlock: bigint,
    toBlock: bigint,
  ) {
    const CHUNK = 9999n;
    const allLogs: Awaited<ReturnType<typeof client.getContractEvents>>= [];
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

      // Find the deploy block by doing a binary search, or just scan last 50k in chunks
      const fromBlock = currentBlock > 50000n ? currentBlock - 50000n : 0n;

      const [regLogs, transferLogs] = await Promise.all([
        getLogsInChunks("NameRegistered", fromBlock, currentBlock),
        getLogsInChunks("NameTransferred", fromBlock, currentBlock),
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

      // Fetch timestamps
      const blockNumbers = [...new Set(items.map((i) => i.blockNumber))];
      const blockMap = new Map<bigint, number>();

      await Promise.all(
        blockNumbers.map(async (bn) => {
          try {
            const block = await client.getBlock({ blockNumber: bn });
            blockMap.set(bn, Number(block.timestamp));
          } catch {
            // skip
          }
        })
      );

      for (const item of items) {
        item.timestamp = blockMap.get(item.blockNumber);
      }

      items.sort((a, b) => Number(b.blockNumber - a.blockNumber));
      setActivities(items);
    } catch (e: unknown) {
      console.error(e);
      setError("Failed to fetch activity");
    } finally {
      setLoading(false);
    }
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
              href="/"
              className="text-sm text-slate-400 hover:text-white transition"
            >
              Home
            </Link>
            <ConnectKitButton />
          </div>
        </div>
      </nav>

      <main className="flex-1 flex flex-col items-center pt-28 px-4 pb-16">
        <section className="w-full max-w-3xl animate-in">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-white">Activity</h1>
              <p className="text-slate-400 text-sm mt-1">
                Recent transactions on ArcPay
              </p>
            </div>
            <button
              onClick={fetchActivity}
              disabled={loading}
              className="px-4 py-2 rounded-lg glass text-sm text-slate-300 hover:text-white hover:bg-white/10 transition"
            >
              {loading ? (
                <svg
                  className="w-4 h-4 animate-spin"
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
              ) : (
                "Refresh"
              )}
            </button>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm mb-6">
              {error}
            </div>
          )}

          {loading && activities.length === 0 ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="glass-strong rounded-xl p-5 animate-pulse"
                >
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
          ) : activities.length === 0 ? (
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
              <p className="text-slate-500">No activity yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activities.map((item, i) => (
                <ActivityCard key={`${item.txHash}-${i}`} item={item} />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function ActivityCard({ item }: { item: ActivityItem }) {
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
    <a
      href={`https://testnet.arcscan.app/tx/${item.txHash}`}
      target="_blank"
      rel="noopener noreferrer"
      className="block glass-strong rounded-xl p-5 hover:bg-white/[0.04] transition group"
    >
      <div className="flex items-center gap-4">
        {/* Icon */}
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

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/5 text-slate-300">
              {icon.label}
            </span>
            {item.name && (
              <span className="text-white font-semibold">@{item.name}</span>
            )}
            {item.value && (
              <span className="text-white font-semibold">
                {item.value} USDC
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {item.type === "register" && item.to && (
              <span>by {shortAddr(item.to)}</span>
            )}
            {item.type === "transfer" && (
              <span>
                {shortAddr(item.from!)} → {shortAddr(item.to!)}
              </span>
            )}
            {item.type === "payment" && (
              <span>
                {shortAddr(item.from!)} → {shortAddr(item.to!)}
              </span>
            )}
            {timeAgo && (
              <>
                <span className="text-slate-700">·</span>
                <span>{timeAgo}</span>
              </>
            )}
          </div>
        </div>

        {/* Arrow */}
        <svg
          className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition shrink-0"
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
      </div>
    </a>
  );
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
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
