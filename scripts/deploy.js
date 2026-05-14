import { ethers } from "ethers";
import { readFileSync } from "fs";
import "dotenv/config";

const artifact = JSON.parse(
  readFileSync("artifacts/contracts/ArcPayRegistry.sol/ArcPayRegistry.json", "utf8")
);

const provider = new ethers.JsonRpcProvider("https://rpc.testnet.arc.network/");
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

console.log("Deploying from:", wallet.address);
const balance = await provider.getBalance(wallet.address);
console.log("Balance:", ethers.formatEther(balance), "USDC");

const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);

console.log("Sending deploy tx...");
const registry = await factory.deploy({
  gasLimit: 1_000_000,
  maxFeePerGas: ethers.parseUnits("50", "gwei"),
  maxPriorityFeePerGas: ethers.parseUnits("2", "gwei"),
});

console.log("Tx hash:", registry.deploymentTransaction().hash);
console.log("Waiting for confirmation...");
await registry.waitForDeployment();
console.log("ArcPayRegistry deployed to:", await registry.getAddress());
