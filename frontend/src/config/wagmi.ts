"use client";

import { cookieStorage, createStorage, http } from "wagmi";
import { defineChain, parseGwei } from "viem";
import { getDefaultConfig } from "@rainbow-me/rainbowkit";

export const arcTestnet = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc.testnet.arc.network/"] },
  },
  blockExplorers: {
    default: { name: "ArcScan", url: "https://testnet.arcscan.app" },
  },
  testnet: true,
  // Arc Testnet RPC returns ~0.001 gwei from eth_maxPriorityFeePerGas, which
  // is too low for validators to include the tx. Hint viem's estimator to use
  // 2 gwei minimum.
  fees: {
    defaultPriorityFee: parseGwei("2"),
  },
});

export const ARC_MAX_FEE = parseGwei("50");
export const ARC_PRIORITY_FEE = parseGwei("2");

const projectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID;
if (!projectId) {
  throw new Error(
    "NEXT_PUBLIC_WC_PROJECT_ID is not set. Get one at https://cloud.reown.com",
  );
}

export const config = getDefaultConfig({
  appName: "ArcPay",
  appDescription: "Username registry & instant USDC payments on Arc Testnet",
  appUrl: "https://arcpay.app",
  appIcon: "https://arcpay.app/icon.png",
  projectId,
  chains: [arcTestnet],
  transports: {
    [arcTestnet.id]: http(undefined, { batch: true }),
  },
  ssr: true,
  storage: createStorage({ storage: cookieStorage }),
});
