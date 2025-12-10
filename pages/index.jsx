import { useEffect, useRef, useState } from "react";
import { connectWallet, payWithSayMyGG } from "../lib/saymyggClient";

const EXPLORER_BASE = "https://testnet.arcscan.app";

// === SEUS CONTATOS ===
const DISCORD_USERNAME = "kaosnft1";
const DISCORD_URL = "https://discord.com/users/kaosnft1";

const TWITTER_HANDLE = "@KaosNFTs";
const TWITTER_URL = "https://x.com/KaosNFTs";

// Arc oficial
const ARC_TWITTER_HANDLE = "@arc";
const ARC_TWITTER_URL = "https://x.com/arc";

// === PRESETS DE VOZ ===
// Usando as imagens em /public/characters
const VOICE_PRESETS = [
  {
    id: "Pjy1sNJOPkiA0cnk3nZ6",
    name: "Simon",
    description: "Tom intenso, enérgico.",
    previewUrl: "/voices/simon.mp3",
    avatarUrl: "/characters/simon.png",
  },
  {
    id: "5SA8g8vyDRpRHQlbAphG",
    name: "Cait",
    description: "Tom descontraído e engraçado.",
    previewUrl: "/voices/caitlin.mp3",
    avatarUrl: "/characters/caitlin.png",
  },
  {
    id: "MssbmOElBSe3mp2TPoMY",
    name: "Tim",
    description: "Tom grave e misterioso.",
    previewUrl: "/voices/tim.mp3",
    avatarUrl: "/characters/tim.png",
  },
];

function shorten(address) {
  if (!address) return "";
  return address.slice(0, 6) + "..." + address.slice(-4);
}

// Confete da tela de sucesso
function ConfettiBurst() {
  const pieces = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${(i * 13) % 100}%`,
            animationDelay: `${(i % 10) * 0.1}s`,
            animationDuration: `${2 + (i % 5) * 0.2}s`,
          }}
        />
      ))}
    </div>
  );
}

export default function Home() {
  const [account, setAccount] = useState(null);
  const [amount, setAmount] = useState("0.10");
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState("");
  const [selectedVoiceId, setSelectedVoiceId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  // Tela de apresentação
  const [showIntro, setShowIntro] = useState(true);
  const [introReady, setIntroReady] = useState(false);
  const [introLeaving, setIntroLeaving] = useState(false);

  // Overlay de sucesso
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);

  // Controle de prévia de áudio de VOZ (cards)
  const previewAudioRef = useRef(null);
  const [playingVoiceId, setPlayingVoiceId] = useState(null);

  // Áudio da mensagem completa no overlay
  const messageAudioRef = useRef(null);
  const [isPlayingMessageAudio, setIsPlayingMessageAudio] = useState(false);
  const [messageAudioLoading, setMessageAudioLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIntroReady(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      // cleanup preview
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      // cleanup mensagem
      if (messageAudioRef.current) {
        messageAudioRef.current.pause();
        messageAudioRef.current = null;
      }
    };
  }, []);

  async function handleConnect() {
    try {
      setStatus(null);
      const { account: acc } = await connectWallet();
      setAccount(acc);
      setStatus({
        type: "success",
        text: `Carteira conectada: ${shorten(acc)}`,
      });
    } catch (err) {
      console.error(err);
      setStatus({
        type: "error",
        text: err?.message || "Erro ao conectar carteira.",
      });
    }
  }

  function handleEnter() {
    if (!introReady) return;
    setIntroLeaving(true);
    setTimeout(() => {
      setShowIntro(false);
    }, 500);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);

    // BLOQUEIA SE NÃO TIVER CARTEIRA CONECTADA
    if (!account) {
      setStatus({
        type: "error",
        text: "Conecte sua carteira na Arc Testnet antes de enviar o donate.",
      });
      return;
    }

    setLoading(true);

    try {
      if (!selectedVoiceId) {
        throw new Error("Selecione uma voz antes de enviar a mensagem.");
      }

      const result = await payWithSayMyGG({
        amountUsd: amount,
        message,
        nickname,
        voiceId: selectedVoiceId,
      });

      const { txHash, requestId } = result;

      let text = "Pedido criado com sucesso!";
      if (requestId) {
        text += ` ID do pedido: #${requestId}.`;
      }
      if (txHash) {
        text += " Veja a transação no Arcscan abaixo.";
      }

      setStatus({
        type: "success",
        text,
        txHash,
        requestId,
      });

      // Abre tela de confirmação grande
      setShowSuccessOverlay(true);
    } catch (err) {
      console.error(err);
      let msg = err?.message || "Erro inesperado ao criar o pedido.";
      msg = msg.replace("execution reverted:", "").trim();
      setStatus({
        type: "error",
        text: msg,
      });
    } finally {
      setLoading(false);
    }
  }

  function handleSelectVoice(voiceId) {
    setSelectedVoiceId(voiceId);
  }

  function stopPreview() {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPlayingVoiceId(null);
  }

  function handlePlayPreview(voice) {
    try {
      // se já está tocando essa mesma voz, para
      if (playingVoiceId === voice.id && previewAudioRef.current) {
        stopPreview();
        return;
      }

      // para qualquer prévia antiga
      stopPreview();

      const audio = new Audio(voice.previewUrl);
      previewAudioRef.current = audio;
      setPlayingVoiceId(voice.id);

      audio.play().catch((err) => {
        console.error("Erro ao reproduzir prévia:", err);
        setPlayingVoiceId(null);
      });

      audio.onended = () => {
        setPlayingVoiceId(null);
      };
    } catch (err) {
      console.error("Erro ao reproduzir prévia:", err);
      setPlayingVoiceId(null);
    }
  }

  async function handlePlayMessageAudio() {
    if (!message || !selectedVoiceId) return;

    try {
      // se já está tocando, para
      if (messageAudioRef.current && !messageAudioRef.current.paused) {
        messageAudioRef.current.pause();
        messageAudioRef.current.currentTime = 0;
        setIsPlayingMessageAudio(false);
        return;
      }

      setMessageAudioLoading(true);
      // garante que não tenha preview tocando junto
      stopPreview();

      // se ainda não temos áudio gerado, chamamos o backend
      if (!messageAudioRef.current) {
        const res = await fetch("/api/tts-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: message,
            voiceId: selectedVoiceId,
          }),
        });

        if (!res.ok) {
          console.error("Falha ao gerar áudio da mensagem");
          setMessageAudioLoading(false);
          return;
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        messageAudioRef.current = audio;
      }

      const audio = messageAudioRef.current;
      audio.currentTime = 0;
      setIsPlayingMessageAudio(true);

      audio.play().catch((err) => {
        console.error("Erro ao tocar áudio da mensagem:", err);
        setIsPlayingMessageAudio(false);
      });

      audio.onended = () => {
        setIsPlayingMessageAudio(false);
      };
    } catch (err) {
      console.error("Erro ao gerar/tocar áudio da mensagem:", err);
      setIsPlayingMessageAudio(false);
    } finally {
      setMessageAudioLoading(false);
    }
  }

  const selectedVoice =
    selectedVoiceId && VOICE_PRESETS.find((v) => v.id === selectedVoiceId);

  // === TELA DE APRESENTAÇÃO PREMIUM ===
  if (showIntro) {
    return (
      <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-black flex items-center justify-center px-4">
        {/* Efeitos de fundo */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-24 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="absolute right-[-80px] bottom-[-80px] h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="hero-grid" />
        </div>

        <div
          className={
            "relative w-full max-w-xl rounded-[32px] border border-emerald-500/30 bg-slate-950/80 px-8 py-10 shadow-[0_0_80px_rgba(16,185,129,0.35)] backdrop-blur-2xl transition-all duration-500 " +
            (introLeaving
              ? "opacity-0 translate-y-2 scale-[0.99]"
              : "opacity-100 translate-y-0 scale-100") +
            " fade-scale-in"
          }
        >
          <div className="flex flex-col items-center text-center gap-5">
            <div className="relative">
              <div className="absolute inset-0 blur-3xl bg-emerald-500/25 rounded-[32px]" />
              {/* LOGO MAIOR NA TELA INICIAL */}
              <div className="relative w-40 h-40 md:w-52 md:h-52 rounded-[32px] bg-slate-900/80 border border-emerald-400/60 flex items-center justify-center overflow-hidden shadow-[0_0_60px_rgba(45,212,191,0.5)]">
                <img
                  src="/saymygg-logo.png"
                  alt="SayMyGG Logo"
                  className="w-full h-full object-contain drop-shadow-[0_0_30px_rgba(52,211,153,0.9)]"
                />
              </div>
            </div>

            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase text-emerald-300/70 mb-2">
                Arc testnet by kAos
              </p>
              <h1 className="text-3xl md:text-4xl font-semibold text-emerald-50 tracking-tight">
                SayMyGG
              </h1>
              <p className="mt-2 text-sm text-slate-300 max-w-md mx-auto">
                Donates em voz com tecnologia on-chain. Escolha o personagem,
                escreva sua mensagem e deixe a blockchain falar por você com
                vozes IA.
              </p>
            </div>

            {/* Social / Contatos */}
            <div className="mt-4 flex flex-col items-center gap-3">
              <p className="text-[11px] tracking-[0.22em] uppercase text-slate-400">
                Social
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {/* Discord */}
                <a
                  href={DISCORD_URL || "#"}
                  target={DISCORD_URL ? "_blank" : undefined}
                  rel={DISCORD_URL ? "noreferrer" : undefined}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-[11px] text-slate-100 hover:border-emerald-400/80 hover:text-emerald-300 transition-colors"
                >
                  <span className="inline-flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-full bg-slate-800 border border-slate-600 shadow-sm overflow-hidden">
                    <img
                      src="/characters/discord.png"
                      alt="Discord Kaos"
                      className="w-full h-full object-contain p-0.5"
                    />
                  </span>
                  <div className="flex flex-col items-start leading-tight">
                    <span className="font-medium">Discord</span>
                    <span className="text-[10px] text-slate-400">
                      {DISCORD_USERNAME}
                    </span>
                  </div>
                </a>

                {/* X / Twitter - seu perfil */}
                <a
                  href={TWITTER_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-[11px] text-slate-100 hover:border-emerald-400/80 hover:text-emerald-300 transition-colors"
                >
                  <span className="inline-flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-full bg-slate-800 border border-slate-600 shadow-sm overflow-hidden">
                    <img
                      src="/characters/twitter.png"
                      alt="Twitter Kaos"
                      className="w-full h-full object-contain p-0.5"
                    />
                  </span>
                  <div className="flex flex-col items-start leading-tight">
                    <span className="font-medium">Twitter</span>
                    <span className="text-[10px] text-slate-400">
                      {TWITTER_HANDLE}
                    </span>
                  </div>
                </a>

                {/* X / Twitter - Arc oficial */}
                <a
                  href={ARC_TWITTER_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-[11px] text-emerald-50 hover:border-emerald-300 hover:text-emerald-100 transition-colors"
                >
                  <span className="inline-flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-300/60 shadow-sm overflow-hidden">
                    <img
                      src="/characters/arc.jpg"
                      alt="Arc Network X"
                      className="w-full h-full object-contain p-0.5"
                    />
                  </span>
                  <div className="flex flex-col items-start leading-tight">
                    <span className="font-medium">Arc Network</span>
                    <span className="text-[10px] text-emerald-200">
                      {ARC_TWITTER_HANDLE}
                    </span>
                  </div>
                </a>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 mt-2">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {introReady ? "Ambiente pronto" : "Inicializando ambiente Web3"}
              </div>

              <button
                type="button"
                disabled={!introReady}
                onClick={handleEnter}
                className="mt-1 inline-flex items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold px-8 py-2.5 text-sm transition-all duration-200 shadow-[0_0_30px_rgba(52,211,153,0.7)] hover:shadow-[0_0_45px_rgba(52,211,153,0.9)]"
              >
                Entrar
              </button>

              <p className="mt-1 text-[10px] text-slate-500">
                Use uma carteira conectada à Arc Testnet para enviar donates.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === TELA PRINCIPAL (DONATES) ===
  return (
    <div className="relative min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center px-4 py-10 animate-fadeUp">
      {/* OVERLAY DE SUCESSO */}
      {showSuccessOverlay && status?.type === "success" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
          <div className="relative w-full max-w-md rounded-3xl border border-emerald-500/50 bg-slate-950/95 shadow-[0_0_60px_rgba(16,185,129,0.8)] px-6 py-8 md:px-8 md:py-10 text-center overflow-hidden">
            {/* Confetti */}
            <ConfettiBurst />

            <div className="relative">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-400 animate-pulse">
                <svg
                  viewBox="0 0 24 24"
                  className="h-9 w-9 text-emerald-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <circle cx="12" cy="12" r="9" className="opacity-60" />
                  <path
                    d="M9 12.5l2 2.2 4-4.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h2 className="text-xl md:text-2xl font-semibold text-emerald-50">
                Pagamento confirmado
              </h2>
              <p className="mt-2 text-sm text-slate-200">
                Seu pedido foi registrado com sucesso e está{" "}
                <span className="text-emerald-300 font-medium">
                  na fila para ser processado
                </span>{" "}
                pela SayMyGG.
              </p>

              <div className="mt-4 space-y-2 text-sm text-slate-300">
                {status?.requestId && (
                  <p>
                    Pedido:{" "}
                    <span className="font-mono text-emerald-300">
                      #{status.requestId}
                    </span>
                  </p>
                )}
                <p>
                  Valor:{" "}
                  <span className="font-mono text-emerald-300">
                    {amount} USDC
                  </span>
                </p>
                {selectedVoice && (
                  <p>
                    Voz selecionada:{" "}
                    <span className="font-semibold text-emerald-200">
                      {selectedVoice.name}
                    </span>
                  </p>
                )}
              </div>

              {/* Prévia do texto enviado + botão para ouvir em voz */}
              {message && (
                <div className="mt-5 text-left w-full">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-[0.18em] mb-1">
                    Prévia da mensagem
                  </p>
                  <div className="max-h-40 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 whitespace-pre-wrap">
                    {message}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePlayMessageAudio}
                      disabled={messageAudioLoading}
                      className="inline-flex items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-medium text-xs px-4 py-1.5 transition-colors"
                    >
                      {messageAudioLoading
                        ? "Gerando áudio..."
                        : isPlayingMessageAudio
                        ? "Parar áudio"
                        : "Ouvir mensagem em voz"}
                    </button>
                  </div>
                </div>
              )}

              {status?.txHash && (
                <p className="mt-4 text-xs text-slate-400">
                  Acompanhe no explorer:{" "}
                  <a
                    href={EXPLORER_BASE + "/tx/" + status.txHash}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-emerald-300"
                  >
                    Ver transação no Arcscan
                  </a>
                </p>
              )}

              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowSuccessOverlay(false);
                    if (messageAudioRef.current) {
                      messageAudioRef.current.pause();
                      messageAudioRef.current.currentTime = 0;
                      messageAudioRef.current = null;
                      setIsPlayingMessageAudio(false);
                    }
                  }}
                  className="inline-flex w-full items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2.5 transition-colors"
                >
                  Fazer outro donate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSuccessOverlay(false);
                    if (messageAudioRef.current) {
                      messageAudioRef.current.pause();
                      messageAudioRef.current.currentTime = 0;
                      messageAudioRef.current = null;
                      setIsPlayingMessageAudio(false);
                    }
                  }}
                  className="inline-flex w-full items-center justify-center rounded-full border border-slate-600 bg-slate-900/70 hover:border-slate-400 text-slate-100 font-medium text-xs px-4 py-2 transition-colors"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-3xl bg-slate-900/80 border border-emerald-500/20 rounded-2xl shadow-soft-glow p-6 md:p-8">
        {/* Cabeçalho */}
        <header className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              {/* LOGO NA SEGUNDA TELA */}
              <div className="w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-slate-800 flex items-center justify-center border border-emerald-500/40 overflow-hidden">
                <img
                  src="/saymygg-logo.png"
                  alt="SayMyGG Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-semibold text-emerald-400">
                  SayMyGG
                </h1>
                <p className="mt-0.5 text-xs text-slate-300">
                  Envie uma mensagem de voz paga na Arc Testnet.
                </p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Escrow:{" "}
              <a
                href={
                  EXPLORER_BASE +
                  "/address/" +
                  process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS
                }
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS}
              </a>
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={handleConnect}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium px-3 py-2 text-xs md:text-sm transition-colors"
            >
              {account ? "Trocar carteira" : "Conectar carteira"}
            </button>
            {account && (
              <span className="text-[11px] text-emerald-300">
                {shorten(account)}
              </span>
            )}
          </div>
        </header>

        {/* Status (alerta normal) */}
        {status && (
          <div
            className={
              "mb-4 text-sm rounded-md px-3 py-2 border " +
              (status.type === "error"
                ? "bg-red-950/60 border-red-500/40 text-red-50"
                : "bg-emerald-950/60 border-emerald-500/40 text-emerald-50")
            }
          >
            <p>{status.text}</p>
            {status.txHash && (
              <p className="mt-1">
                <a
                  href={EXPLORER_BASE + "/tx/" + status.txHash}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Ver transação no Arcscan
                </a>
              </p>
            )}
          </div>
        )}

        <div className="grid md:grid-cols-[1.3fr,1fr] gap-6">
          {/* Formulário principal */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-100 mb-1">
                Valor (USDC)
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg bg-slate-900/80 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                placeholder="0.10"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                O contrato exige um valor mínimo configurado em USDC.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-100 mb-1">
                Nickname (opcional)
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full rounded-lg bg-slate-900/80 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                placeholder="Seu nome ou @"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-100 mb-1">
                Mensagem de voz
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                className="w-full rounded-lg bg-slate-900/80 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 resize-none"
                placeholder="Digite o texto que será convertido em voz..."
              />
            </div>

            <button
              type="submit"
              disabled={loading || !account}
              className="w-full inline-flex items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold px-4 py-2.5 text-sm transition-colors"
            >
              {loading
                ? "Enviando..."
                : !account
                ? "Conecte a carteira para enviar"
                : "Pagar e enviar mensagem"}
            </button>

            <p className="mt-2 text-[11px] text-slate-500">
              Dica: use a Arc Testnet (USDC como gas) e o faucet oficial para
              pegar USDC de teste.
            </p>
          </form>

          {/* Seletor de vozes / personagens */}
          <section>
            <h2 className="text-sm font-semibold text-slate-100 mb-2">
              Escolha a voz / personagem
            </h2>
            <p className="text-[11px] text-slate-400 mb-3">
              Clique em um personagem para selecionar a voz. Use “Ouvir prévia”
              para escutar um exemplo antes de enviar.
            </p>

            <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
              {VOICE_PRESETS.map((voice) => {
                const isSelected = voice.id === selectedVoiceId;
                const isPlaying = voice.id === playingVoiceId;

                return (
                  <div
                    key={voice.id}
                    className={
                      "group flex items-center gap-3 rounded-2xl border px-3.5 py-3 cursor-pointer transition-all duration-200 " +
                      (isSelected
                        ? "border-emerald-400 bg-emerald-950/60 shadow-[0_0_25px_rgba(52,211,153,0.6)] scale-[1.02]"
                        : "border-slate-700 bg-slate-900/60 hover:border-emerald-400/60 hover:bg-slate-900")
                    }
                    onClick={() => handleSelectVoice(voice.id)}
                  >
                    <div
                      className={
                        "relative rounded-2xl bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700 shrink-0 transition-all duration-200 " +
                        (isSelected
                          ? "ring-2 ring-emerald-400/80 shadow-[0_0_30px_rgba(52,211,153,0.6)]"
                          : "group-hover:ring group-hover:ring-emerald-400/60")
                      }
                    >
                      <img
                        src={voice.avatarUrl}
                        alt={voice.name}
                        className="w-14 h-14 md:w-16 md:h-16 object-contain p-0.5 md:p-1"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-100">
                            {voice.name}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {voice.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePlayPreview(voice);
                            }}
                            className="inline-flex items-center justify-center rounded-full border border-slate-600 px-3 py-1 text-[11px] text-slate-100 hover:border-emerald-400 hover:text-emerald-300 transition-colors"
                          >
                            {isPlaying ? "Reproduzindo..." : "Ouvir prévia"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              stopPreview();
                            }}
                            disabled={!isPlaying}
                            className={
                              "inline-flex items-center justify-center rounded-full border px-3 py-1 text-[11px] transition-colors " +
                              (isPlaying
                                ? "border-red-500/70 text-red-200 hover:border-red-400 hover:text-red-100"
                                : "border-slate-700 text-slate-500 cursor-not-allowed")
                            }
                          >
                            Parar
                          </button>
                        </div>

                        {isSelected && (
                          <span className="text-[11px] text-emerald-400">
                            Selecionado
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* CSS global para o confete */}
      <style jsx global>{`
        @keyframes confetti-fall {
          0% {
            transform: translate3d(0, -10px, 0) rotateZ(0deg);
            opacity: 0;
          }
          15% {
            opacity: 1;
          }
          100% {
            transform: translate3d(0, 120vh, 0) rotateZ(360deg);
            opacity: 0;
          }
        }

        .confetti-piece {
          position: absolute;
          top: -10px;
          width: 6px;
          height: 10px;
          border-radius: 2px;
          opacity: 0.9;
          animation-name: confetti-fall;
          animation-timing-function: ease-out;
          animation-fill-mode: forwards;
        }

        .confetti-piece:nth-child(4n + 1) {
          background-color: #22c55e; /* emerald */
        }
        .confetti-piece:nth-child(4n + 2) {
          background-color: #38bdf8; /* sky */
        }
        .confetti-piece:nth-child(4n + 3) {
          background-color: #f97316; /* orange */
        }
        .confetti-piece:nth-child(4n + 4) {
          background-color: #eab308; /* yellow */
        }
      `}</style>
    </div>
  );
}
