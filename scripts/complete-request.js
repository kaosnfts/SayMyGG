const hre = require("hardhat");
require("dotenv").config();

/**
 * Uso:
 *  npx hardhat run scripts/complete-request.js --network arcTestnet --request 1 --audio-uri "https://meu-cdn/audio1.mp3"
 */
async function main() {
  const argv = require("minimist")(process.argv.slice(2));
  const id = argv.request || argv.id;
  const audioUri = argv["audio-uri"] || argv.audio || "";

  if (!id) {
    throw new Error("Passe --request <id>");
  }

  const escrowAddress = process.env.ESCROW_CONTRACT_ADDRESS;
  if (!escrowAddress) {
    throw new Error("ESCROW_CONTRACT_ADDRESS nao definido");
  }

  const [signer] = await hre.ethers.getSigners();
  const escrow = await hre.ethers.getContractAt(
    "ArcVoiceEscrow",
    escrowAddress,
    signer
  );

  console.log("Completando request", id, "com audioUri:", audioUri);
  const tx = await escrow.completeRequest(BigInt(id), audioUri);
  await tx.wait();
  console.log("OK, request completado.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
