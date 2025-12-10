const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const usdcAddress =
    process.env.USDC_TOKEN_ADDRESS ||
    "0x3600000000000000000000000000000000000000"; // USDC Arc testnet

  const platformFeeBps = Number(process.env.PLATFORM_FEE_BPS || "500"); // 5%
  const feeRecipient = process.env.FEE_RECIPIENT;
  if (!feeRecipient) {
    throw new Error("FEE_RECIPIENT nao definido no .env");
  }

  // minAmount = 0.02 USDC => 0.02 * 10^6 = 20000
  const minAmount = hre.ethers.parseUnits("0.02", 6);
  const defaultSlaSeconds = Number(
    process.env.DEFAULT_SLA_SECONDS || 15 * 60
  );

  const ArcVoiceEscrow = await hre.ethers.getContractFactory("ArcVoiceEscrow");
  const escrow = await ArcVoiceEscrow.deploy(
    usdcAddress,
    platformFeeBps,
    feeRecipient,
    minAmount,
    defaultSlaSeconds
  );

  await escrow.waitForDeployment();
  const addr = await escrow.getAddress();
  console.log("ArcVoiceEscrow deployado em:", addr);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
