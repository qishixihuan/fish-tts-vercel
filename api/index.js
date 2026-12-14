export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const url = req.url || "";

  // 1. 响应模型列表与音色列表请求
  if (req.method === "GET") {
    if (url.includes("voice")) {
      return res.status(200).json({
        object: "list",
        data: [
          { id: "933563129e564b19a115bedd57b7406a", name: "Fish 默认音色" },
          { id: "alloy", name: "Alloy (默认映射)" }
        ],
        voices: [
          { voice_id: "933563129e564b19a115bedd57b7406a", name: "Fish 默认音色" }
        ]
      });
    }

    return res.status(200).json({
      object: "list",
      data: [
        { id: "tts-1", object: "model", created: 1700000000, owned_by: "openai" },
        { id: "s3-pro-free", object: "model", created: 1700000000, owned_by: "fish-audio" }
      ]
    });
  }

  // 2. 转发语音合成请求至 Fish Audio
  if (req.method === "POST") {
    try {
      const authHeader = req.headers.authorization || "";
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});

      const openAiVoices = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];
      let refId = body.reference_id || body.voice || "933563129e564b19a115bedd57b7406a";
      if (openAiVoices.includes(refId)) {
        refId = "933563129e564b19a115bedd57b7406a";
      }

      const fishPayload = {
        text: body.input || body.text || "",
        reference_id: refId,
        format: body.format || body.response_format || "mp3"
      };

      const modelName = req.headers.model ||
        (body.model && !body.model.startsWith("tts-") ? body.model : "s3-pro-free");

      const fishResponse = await fetch("https://api.fish.audio/v1/tts", {
        method: "POST",
        headers: {
          "Authorization": authHeader,
          "Content-Type": "application/json",
          "model": modelName
        },
        body: JSON.stringify(fishPayload)
      });

      if (!fishResponse.ok) {
        const errText = await fishResponse.text();
        return res.status(fishResponse.status).send(errText);
      }

      const arrayBuffer = await fishResponse.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res.setHeader("Content-Type", fishResponse.headers.get("content-type") || "audio/mpeg");
      return res.status(200).send(buffer);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).send("Method Not Allowed");
}
