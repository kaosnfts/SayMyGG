require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const ARC_RPC_URL =
  process.env.ARC_RPC_URL || "https://rpc.testnet.arc.network"; // endpoint oficial testnet

module.exports = {
  solidity: "0.8.20",
  networks: {
    arcTestnet: {
      url: ARC_RPC_URL,
      chainId: 5042002, // Arc Testnet
      accounts: process.env.DEPLOYER_PRIVATE_KEY
        ? [process.env.DEPLOYER_PRIVATE_KEY]
        : [],
    },
  },
};
