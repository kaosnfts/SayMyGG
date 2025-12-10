export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { text, voiceId } = req.body || {};

    if (!text || !voiceId) {
      return res
        .status(400)
        .json({ error: "Parâmetros 'text' e 'voiceId' são obrigatórios." });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    const modelId =
      process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";

    if (!apiKey) {
      return res
        .status(500)
        .json({ error: "ELEVENLABS_API_KEY não configurada no .env" });
    }

    const elevenUrl = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;

    const elevenRes = await fetch(elevenUrl, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
      }),
    });

    if (!elevenRes.ok) {
      const errorText = await elevenRes.text();
      console.error("Erro ElevenLabs:", errorText);
      return res
        .status(500)
        .json({ error: "Falha ao gerar áudio na ElevenLabs" });
    }

    const arrayBuffer = await elevenRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", buffer.length);
    res.status(200).send(buffer);
  } catch (err) {
    console.error("Erro no endpoint /api/tts-preview:", err);
    res.status(500).json({ error: "Erro interno ao gerar áudio" });
  }
}
