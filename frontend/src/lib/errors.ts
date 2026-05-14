import { BaseError, UserRejectedRequestError } from "viem";

const CONTRACT_ERRORS: Record<string, string> = {
  NameTaken: "This username is already taken.",
  AlreadyHasName: "This wallet already has a registered username.",
  NameTooShort: "Username must be at least 3 characters.",
  NameTooLong: "Username must be at most 20 characters.",
  InvalidCharacter:
    "Only lowercase letters, numbers, and underscores are allowed.",
  NotOwner: "Only the owner can transfer this name.",
  ZeroAddress: "Cannot transfer to the zero address.",
};

export function parseContractError(error: unknown): string | null {
  if (!error) return null;

  if (error instanceof BaseError) {
    const rejected = error.walk((e) => e instanceof UserRejectedRequestError);
    if (rejected) return "Transaction was rejected.";
  }

  const msg = error instanceof Error ? error.message : String(error);

  for (const [name, friendly] of Object.entries(CONTRACT_ERRORS)) {
    if (msg.includes(name)) return friendly;
  }

  if (msg.includes("User rejected") || msg.includes("User denied"))
    return "Transaction was rejected.";

  if (msg.toLowerCase().includes("insufficient funds"))
    return "Insufficient balance for gas or value.";

  if (msg.toLowerCase().includes("chain mismatch"))
    return "Wrong network. Please switch to Arc Testnet.";

  return "Transaction failed. Please try again.";
}
