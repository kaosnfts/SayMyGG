const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const escrowAddress = process.env.ESCROW_CONTRACT_ADDRESS;
  if (!escrowAddress) {
    throw new Error("ESCROW_CONTRACT_ADDRESS nao definido");
  }

  const streamer = process.env.STREAMER_ADDRESS; // sua carteira da live
  if (!streamer) {
    throw new Error("STREAMER_ADDRESS nao definido");
  }

  const processorEnv = process.env.PROCESSOR_ADDRESS;
  const [defaultSigner] = await hre.ethers.getSigners();
  const processor = processorEnv || (await defaultSigner.getAddress());

  const escrow = await hre.ethers.getContractAt(
    "ArcVoiceEscrow",
    escrowAddress,
    defaultSigner
  );

  console.log("Configurando streamer e processor...");
  const tx1 = await escrow.setStreamer(streamer, true);
  await tx1.wait();
  console.log("Streamer habilitado:", streamer);

  const tx2 = await escrow.setProcessor(processor, true);
  await tx2.wait();
  console.log("Processor habilitado:", processor);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
