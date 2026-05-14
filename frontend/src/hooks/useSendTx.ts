"use client";

import {
  useAccount,
  useChainId,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { arcTestnet, ARC_MAX_FEE, ARC_PRIORITY_FEE } from "@/config/wagmi";

type WriteAsync = ReturnType<typeof useWriteContract>["writeContractAsync"];

export function useSendTx() {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();

  const {
    writeContractAsync,
    data: hash,
    isPending: isSigning,
    error: writeError,
    reset,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash,
    chainId: arcTestnet.id,
  });

  const wrongChain = isConnected && chainId !== arcTestnet.id;

  const send = (async (variables, options) => {
    if (chainId !== arcTestnet.id) {
      await switchChainAsync({ chainId: arcTestnet.id });
    }
    // Internal forwarding: caller-facing generics already validated via the
    // outer `WriteAsync` cast. TS can't follow the union narrowing here, so we
    // erase the intermediate type before forwarding.
    //
    // Arc Testnet RPC returns ~0.001 gwei from eth_maxPriorityFeePerGas, so
    // we default to explicit EIP-1559 fees that validators will actually pick
    // up. Caller can still override either field.
    const v = variables as Record<string, unknown>;
    return (
      writeContractAsync as unknown as (v: unknown, o?: unknown) => Promise<`0x${string}`>
    )(
      {
        maxFeePerGas: ARC_MAX_FEE,
        maxPriorityFeePerGas: ARC_PRIORITY_FEE,
        ...v,
        chainId: arcTestnet.id,
      },
      options,
    );
  }) as WriteAsync;

  return {
    send,
    hash,
    isSwitching,
    isSigning,
    isConfirming,
    isPending: isSwitching || isSigning || isConfirming,
    isSuccess,
    error: writeError ?? receiptError ?? null,
    reset,
    wrongChain,
  };
}
