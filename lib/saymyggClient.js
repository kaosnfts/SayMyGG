
import { BrowserProvider, Contract, Interface, parseUnits } from "ethers";

// chainId da Arc Testnet
const ARC_CHAIN_ID = 5042002;

// === ENDEREÇOS / ENVs ===

// USDC da Arc testnet
// 1) tenta ler da env NEXT_PUBLIC_ARC_USDC_ADDRESS
// 2) se não vier nada, usa o endereço hardcoded da Arc testnet
const USDC_ADDRESS =
  process.env.NEXT_PUBLIC_ARC_USDC_ADDRESS ||
  "0x3600000000000000000000000000000000000000";

// Contrato escrow SayMyGG já deployado
const ESCROW_ADDRESS = "0x63F6fa1D9c42604Cb573b361883134eCEea83902";

// Wallet do streamer
const STREAMER_ADDRESS =
  process.env.NEXT_PUBLIC_MERCHANT_ADDRESS ||
  process.env.NEXT_PUBLIC_DONATION_ADDRESS;

// Decimais do USDC (6 na Arc)
const USDC_DECIMALS = Number(process.env.NEXT_PUBLIC_USDC_DECIMALS || "6");

/**
 * Garante que todas as variáveis importantes estão configuradas
 */
function assertEnv() {
  if (!USDC_ADDRESS) {
    throw new Error(
      "Endereço do USDC não configurado. Ajuste NEXT_PUBLIC_ARC_USDC_ADDRESS ou o fallback em lib/saymyggClient.js."
    );
  }
  if (!ESCROW_ADDRESS) {
    throw new Error(
      "ENDEREÇO DO ESCROW não configurado no front (ESCROW_ADDRESS)."
    );
  }
  if (
    ESCROW_ADDRESS.toLowerCase() ===
    "0x0000000000000000000000000000000000000000"
  ) {
    throw new Error(
      "ESCROW_ADDRESS está como zero address. Ajuste para o contrato correto (0x63F6...)."
    );
  }
  if (!STREAMER_ADDRESS) {
    throw new Error(
      "NEXT_PUBLIC_MERCHANT_ADDRESS (ou NEXT_PUBLIC_DONATION_ADDRESS) não configurado no .env / Vercel."
    );
  }
}

/**
 * Conecta a carteira do usuário (MetaMask/Rabby) na Arc Testnet
 */
export async function connectWallet() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error(
      "Carteira Web3 não encontrada. Instale MetaMask ou Rabby e recarregue a página."
    );
  }

  const provider = new BrowserProvider(window.ethereum);

  // Solicita acesso à conta
  const accounts = await provider.send("eth_requestAccounts", []);
  const account = accounts[0];

  // Confere rede
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);

  if (chainId !== ARC_CHAIN_ID) {
    throw new Error(
      "Selecione a rede 'Arc Testnet' na sua carteira (chainId 5042002)."
    );
  }

  return { provider, account };
}

// ABI mínima do token USDC (ERC20)
const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];

// ABI mínima do contrato ArcVoiceEscrow (SayMyGG) já deployado
const SAYMYGG_ABI = [
  "function createRequest(address streamer, uint256 amount, uint64 customDeadline, string text, string voiceId, string extra) external returns (uint256)",
  "event VoiceRequestCreated(uint256 indexed id, address indexed payer, address indexed streamer, uint256 amount, uint64 deadline, string text, string voiceId, string extra)",
];

const SAYMYGG_INTERFACE = new Interface(SAYMYGG_ABI);

/**
 * Cria um pedido de voz no contrato SayMyGG / ArcVoiceEscrow
 *  - Faz approve de USDC se necessário
 *  - Chama createRequest no escrow
 *  - Retorna txHash e id do request (se encontrado no evento)
 */
export async function payWithSayMyGG({
  amountUsd,
  message,
  nickname,
  voiceId,
}) {
  assertEnv();

  // validações básicas
  if (!amountUsd || Number(String(amountUsd).replace(",", ".")) <= 0) {
    throw new Error("Informe um valor maior que zero.");
  }

  if (!message || !message.trim()) {
    throw new Error("Digite a mensagem que será transformada em voz.");
  }

  const safeNickname = (nickname || "").trim();
  const safeVoiceId = (voiceId || "").trim();

  // Normaliza o valor (aceita vírgula ou ponto)
  const normalizedAmount = String(amountUsd).replace(",", ".");
  const amountInUSDC = parseUnits(normalizedAmount, USDC_DECIMALS);

  // Conecta carteira / provider
  const { provider } = await connectWallet();
  const signer = await provider.getSigner();
  const userAddress = await signer.getAddress();

  // 1) Approve do USDC para o contrato ESCROW, se preciso
  const usdc = new Contract(USDC_ADDRESS, ERC20_ABI, signer);
  const currentAllowance = await usdc.allowance(userAddress, ESCROW_ADDRESS);

  if (currentAllowance < amountInUSDC) {
    const approveTx = await usdc.approve(ESCROW_ADDRESS, amountInUSDC);
    await approveTx.wait();
  }

  // 2) Chamada do createRequest no ArcVoiceEscrow
  const escrow = new Contract(ESCROW_ADDRESS, SAYMYGG_ABI, signer);

  const extra = JSON.stringify({ nickname: safeNickname });

  const tx = await escrow.createRequest(
    STREAMER_ADDRESS,
    amountInUSDC,
    0, // usa defaultSlaSeconds do contrato (customDeadline = 0)
    message,
    safeVoiceId,
    extra
  );

  const receipt = await tx.wait();

  // 3) Procura o evento VoiceRequestCreated para extrair o id
  let requestId = null;
  for (const log of receipt.logs || []) {
    try {
      const parsed = SAYMYGG_INTERFACE.parseLog({
        topics: log.topics,
        data: log.data,
      });
      if (parsed.name === "VoiceRequestCreated") {
        requestId = parsed.args.id.toString();
        break;
      }
    } catch {
      // ignora logs de outros contratos
    }
  }

  return {
    userAddress,
    txHash: tx.hash,
    requestId,
  };
}
