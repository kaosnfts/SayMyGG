# Arc Voice GG · PixGG-style TTS on Arc

This is a **full web template** inspired by PixGG: users type a message, choose an amount in **USDC on Arc**, and you generate audio using **ElevenLabs**.

- Frontend: **Next.js + Tailwind**
- Payments: **USDC on Arc testnet** (EVM, USDC as gas)
- TTS: **ElevenLabs Text-to-Speech** via a server-side API route

> ⚠️ This is a starter / demo template. You are responsible for adding **your own business rules**, security checks and on-chain verifications before using it in production.

---

## 1. Requirements

- Node.js 18+
- npm or yarn
- A wallet (MetaMask / Rabby) configured for **Arc Testnet**
- An **ElevenLabs** account + API key

Arc testnet (at the time this was created):

- RPC: `https://rpc.testnet.arc.network`
- Chain ID: `5042002`
- Native token: **USDC** (USDC is used as gas)

## 2. Install dependencies

```bash
npm install
# or
yarn
```

## 3. Configure environment variables

Copy the example file and edit it:

```bash
cp .env.local.example .env.local
```

Open `.env.local` and fill in:

- `ELEVENLABS_API_KEY` – your ElevenLabs API key (keep this secret, server-side only)
- `NEXT_PUBLIC_MERCHANT_ADDRESS` – the Arc address that will receive USDC
- (Optional) change USDC address / decimals if you switch to mainnet later

## 4. Run the dev server

```bash
npm run dev
# or
yarn dev
```

Then open **http://localhost:3000** in your browser.

## 5. How it works

### Frontend (pages/index.js)

- User types a message and provides a **voice ID** from ElevenLabs.
- User chooses the **USDC amount** they want to pay.
- Button **“Preview voice (no pay)”** calls `/api/tts` directly to test the audio.
- Button **“Pay & generate on-chain”**:
  - Connects to Arc testnet via your wallet
  - Sends a **USDC transfer** to `NEXT_PUBLIC_MERCHANT_ADDRESS`
  - After a successful tx, calls `/api/tts` and returns the audio.

> In a real PixGG clone, you would also:
> - Store messages, tx hashes and status in a database
> - Validate on-chain payments server-side
> - Possibly generate audio only after confirming the tx on-chain / via webhooks

### Backend (pages/api/tts.js)

- Receives `{ text, voiceId }` via POST
- Calls **ElevenLabs** Text-to-Speech API
- Returns the **audio/mpeg** bytes directly, so the frontend can play them

## 6. Important security notes

- **Never expose** `ELEVENLABS_API_KEY` in client-side code.
- Always validate **payments server-side** before delivering premium audio.
- Consider adding **rate limits**, **auth** and **logging** for production.

## 7. Customization ideas

- Add multiple voice presets (cartoon, narrator, announcer, etc.)
- Save donations / messages in a DB and render them on a “wall of fame”
- Add streamer / channel IDs, like PixGG
- Integrate with webhooks from Arc infra or indexers to confirm payments
- Add i18n (PT-BR & EN) for your UI

---

Have fun building your Arc + ElevenLabs voice farm 🐄🔊
