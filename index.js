const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const OpenAI = require("openai");

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

function buildPrompt(data) {
  const {
    occasion,
    budget,
    colorPalette,
    fabric,
    style,
    gender,
    season,
    prompt,
  } = data;

  return [
    `Design a high-fashion ${occasion} outfit concept with a budget of INR ${budget}.`,
    `Use ${fabric} fabric and emphasize this palette: ${colorPalette}.`,
    `Style direction: ${style}.`,
    gender ? `Preferred gender expression: ${gender}.` : "",
    season ? `Seasonal context: ${season}.` : "",
    `Description from user: ${prompt}.`,
    "Generate a polished, studio-style fashion illustration on a clean background.",
  ]
    .filter(Boolean)
    .join(" ");
}

function validatePayload(payload) {
  const required = ["occasion", "budget", "colorPalette", "fabric", "style", "prompt"];
  for (const key of required) {
    if (!payload[key]) return `Missing required field: ${key}`;
  }
  if (Number(payload.budget) < 1000) return "Budget must be at least 1000.";
  if (String(payload.prompt).trim().length < 12) {
    return "Prompt should be at least 12 characters.";
  }
  return "";
}

function buildFallbackSvgDataUrl(data, reason) {
  const safeOccasion = String(data.occasion || "custom").toUpperCase();
  const safeStyle = String(data.style || "style").toUpperCase();
  const safeColors = String(data.colorPalette || "#7C3AED,#06B6D4")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const c1 = safeColors[0] || "#7C3AED";
  const c2 = safeColors[1] || "#06B6D4";
  const c3 = safeColors[2] || "#EC4899";

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="50%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c3}" />
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#g1)" />
  <rect x="80" y="80" width="864" height="864" rx="48" fill="rgba(255,255,255,0.18)" />
  <text x="512" y="330" text-anchor="middle" font-size="62" font-family="Arial, sans-serif" font-weight="700" fill="#ffffff">DRESSITY AI PREVIEW</text>
  <text x="512" y="435" text-anchor="middle" font-size="44" font-family="Arial, sans-serif" fill="#ffffff">${safeOccasion} · ${safeStyle}</text>
  <text x="512" y="535" text-anchor="middle" font-size="30" font-family="Arial, sans-serif" fill="#ffffff">Unable to reach paid image API right now.</text>
  <text x="512" y="585" text-anchor="middle" font-size="26" font-family="Arial, sans-serif" fill="#ffffff">${reason}</text>
  <text x="512" y="760" text-anchor="middle" font-size="26" font-family="Arial, sans-serif" fill="#ffffff">Add billing or credits to OPENAI_API_KEY for real renders.</text>
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function buildPollinationsUrl(prompt, seed) {
  const encodedPrompt = encodeURIComponent(`${prompt}. High quality fashion photography, studio lighting.`);
  const safeSeed = Number.isFinite(seed) ? seed : Math.floor(Math.random() * 100000);
  return `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&seed=${safeSeed}&model=flux&nologo=true`;
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "dressity-server" });
});

app.post("/generate-dress", async (req, res) => {
  const validationError = validatePayload(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const fullPrompt = buildPrompt(req.body);
  const variationCount = Math.max(1, Math.min(Number(req.body.variationCount) || 1, 3));
  const provider = String(process.env.IMAGE_PROVIDER || "auto").toLowerCase();

  try {
    // Use free Pollinations when explicitly requested.
    if (provider === "pollinations") {
      const images = Array.from({ length: variationCount }, (_, i) =>
        buildPollinationsUrl(fullPrompt, Date.now() + i),
      );
      return res.json({
        fullPrompt,
        imageUrl: images[0],
        images,
        provider: "pollinations",
        warning: "Using free Pollinations provider (quality and availability may vary).",
      });
    }

    // Auto mode: if no OpenAI key is present, use free provider.
    if (!process.env.OPENAI_API_KEY) {
      const images = Array.from({ length: variationCount }, (_, i) =>
        buildPollinationsUrl(fullPrompt, Date.now() + i),
      );
      return res.json({
        fullPrompt,
        imageUrl: images[0],
        images,
        provider: "pollinations",
        warning: "OpenAI key not found. Using free Pollinations provider.",
      });
    }

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const response = await client.images.generate({
      model: "gpt-image-1",
      prompt: fullPrompt,
      size: "1024x1024",
      n: variationCount,
    });

    const images = (response.data || [])
      .map((entry) => entry.url || (entry.b64_json ? `data:image/png;base64,${entry.b64_json}` : ""))
      .filter(Boolean);

    if (!images.length) {
      return res.status(502).json({ error: "Image API did not return a valid image." });
    }

    return res.json({
      fullPrompt,
      imageUrl: images[0],
      images,
      provider: "openai",
    });
  } catch (error) {
    const message = error?.error?.message || error?.message || "Image generation failed.";
    const lowerMessage = String(message).toLowerCase();
    const isQuotaIssue =
      lowerMessage.includes("billing") ||
      lowerMessage.includes("quota") ||
      lowerMessage.includes("insufficient_quota") ||
      lowerMessage.includes("hard limit");

    if (isQuotaIssue) {
      const freeImages = Array.from({ length: variationCount }, (_, i) =>
        buildPollinationsUrl(fullPrompt, Date.now() + i),
      );
      return res.status(200).json({
        fullPrompt,
        imageUrl: freeImages[0],
        images: freeImages,
        provider: "pollinations",
        warning:
          "OpenAI billing limit reached. Switched to free Pollinations provider.",
      });
    }

    // If OpenAI fails for other reasons in auto mode, still attempt free fallback.
    if (provider === "auto") {
      const freeImages = Array.from({ length: variationCount }, (_, i) =>
        buildPollinationsUrl(fullPrompt, Date.now() + i),
      );
      return res.status(200).json({
        fullPrompt,
        imageUrl: freeImages[0],
        images: freeImages,
        provider: "pollinations",
        warning: `OpenAI unavailable (${message}). Switched to free Pollinations provider.`,
      });
    }

    const fallbackImage = buildFallbackSvgDataUrl(req.body, message);
    return res.status(500).json({ error: message, imageUrl: fallbackImage });
  }
});

app.listen(port, () => {
  console.log(`Dressity API listening on http://localhost:${port}`);
});
