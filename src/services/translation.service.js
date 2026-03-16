const fs = require("fs");
const path = require("path");

let DEEPL_API_KEY = process.env.DEEPL_API_KEY || "";

const stats = {
  totalTranslations: 0,
  totalCharacters: 0,
  requestsToday: 0,
  lastResetDate: new Date().toDateString(),
};

function resetDailyStatsIfNeeded() {
  const today = new Date().toDateString();
  if (stats.lastResetDate !== today) {
    stats.requestsToday = 0;
    stats.lastResetDate = today;
  }
}

class TranslationServiceError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = "TranslationServiceError";
    this.statusCode = statusCode;
  }
}

// Free tier keys end with :fx
function getDeepLBaseUrl() {
  return DEEPL_API_KEY.trim().endsWith(":fx")
    ? "https://api-free.deepl.com"
    : "https://api.deepl.com";
}

function getProvider() {
  return DEEPL_API_KEY && DEEPL_API_KEY.trim() ? "deepl" : "google_free";
}

function maskApiKey(key) {
  if (!key || key.length < 8) return key ? "***" : "";
  return key.slice(0, 4) + "****" + key.slice(-4);
}

// Fetch remaining credits from DeepL /v2/usage
async function getUsage() {
  if (getProvider() !== "deepl") {
    return {
      provider: "google_free",
      tier: "free (unofficial)",
      character_count: null,
      character_limit: null,
      characters_remaining: null,
      percentage_used: null,
      note: "Set a DeepL API key to enable credit monitoring.",
      api_key_masked: "",
      server_stats: { ...stats },
    };
  }

  const baseUrl = getDeepLBaseUrl();
  let response;
  try {
    response = await fetch(`${baseUrl}/v2/usage`, {
      headers: { Authorization: `DeepL-Auth-Key ${DEEPL_API_KEY}` },
    });
  } catch (err) {
    throw new TranslationServiceError(`Failed to reach DeepL: ${err.message}`, 503);
  }

  if (response.status === 403) {
    throw new TranslationServiceError("Invalid DeepL API key — please check the key and try again.", 403);
  }
  if (!response.ok) {
    throw new TranslationServiceError(`DeepL usage API failed with status ${response.status}`, 502);
  }

  const data = await response.json();
  const pct = data.character_limit > 0
    ? Math.round((data.character_count / data.character_limit) * 100)
    : 0;

  return {
    provider: "deepl",
    tier: DEEPL_API_KEY.trim().endsWith(":fx") ? "free" : "pro",
    character_count: data.character_count,
    character_limit: data.character_limit,
    characters_remaining: data.character_limit - data.character_count,
    percentage_used: pct,
    api_key_masked: maskApiKey(DEEPL_API_KEY),
    server_stats: { ...stats },
  };
}

function getConfig() {
  return {
    provider: getProvider(),
    api_key_set: !!DEEPL_API_KEY.trim(),
    api_key_masked: maskApiKey(DEEPL_API_KEY),
    stats: { ...stats },
  };
}

function updateApiKey(newKey) {
  const envPath = path.resolve(__dirname, "../../.env");
  let content = "";
  try {
    content = fs.readFileSync(envPath, "utf8");
  } catch { /* .env may not exist yet */ }

  const keyLine = `DEEPL_API_KEY=${newKey}`;
  if (/^DEEPL_API_KEY=.*/m.test(content)) {
    content = content.replace(/^DEEPL_API_KEY=.*/m, keyLine);
  } else {
    content = content.trimEnd() + (content ? "\n" : "") + keyLine + "\n";
  }

  fs.writeFileSync(envPath, content, "utf8");
  DEEPL_API_KEY = newKey;
  process.env.DEEPL_API_KEY = newKey;
}

// --- DeepL translation ---
async function translateByDeepL({ sourceLang, targetLang, text }) {
  const baseUrl = getDeepLBaseUrl();
  const body = { text: [text], target_lang: targetLang.toUpperCase() };
  if (sourceLang !== "auto") body.source_lang = sourceLang.toUpperCase();

  let response;
  try {
    response = await fetch(`${baseUrl}/v2/translate`, {
      method: "POST",
      headers: {
        Authorization: `DeepL-Auth-Key ${DEEPL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new TranslationServiceError(`Failed to reach DeepL: ${err.message}`, 503);
  }

  if (response.status === 403) {
    throw new TranslationServiceError("Invalid DeepL API key.", 403);
  }
  if (response.status === 456) {
    throw new TranslationServiceError("DeepL character quota exceeded. Update your API key or upgrade your plan.", 429);
  }
  if (!response.ok) {
    throw new TranslationServiceError(`DeepL API failed with status ${response.status}`, 502);
  }

  const data = await response.json();
  return data.translations[0].text;
}

// --- Google free fallback ---
async function translateByGoogleFree({ sourceLang, targetLang, text }) {
  const params = new URLSearchParams({
    client: "gtx",
    sl: sourceLang === "auto" ? "auto" : sourceLang,
    tl: targetLang,
    dt: "t",
    q: text,
  });

  const response = await fetch(
    `https://translate.googleapis.com/translate_a/single?${params.toString()}`
  );
  if (!response.ok) {
    throw new TranslationServiceError(`Google Translate failed with status ${response.status}`, 502);
  }

  const data = await response.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new TranslationServiceError("Unexpected response from Google Translate", 502);
  }

  const translated = data[0]
    .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === "string" ? chunk[0] : ""))
    .join("")
    .trim();

  if (!translated) {
    throw new TranslationServiceError("Unexpected response from Google Translate", 502);
  }
  return translated;
}

async function translateText({ sourceLang, targetLang, text }) {
  resetDailyStatsIfNeeded();
  const srcLang = sourceLang === "auto" ? "auto" : sourceLang;

  const result = getProvider() === "deepl"
    ? await translateByDeepL({ sourceLang: srcLang, targetLang, text })
    : await translateByGoogleFree({ sourceLang: srcLang, targetLang, text });

  stats.totalTranslations++;
  stats.totalCharacters += text.length;
  stats.requestsToday++;

  return result;
}

async function translateArray({ sourceLang, targetLang, items }) {
  const srcLang = sourceLang === "auto" ? "auto" : sourceLang;
  const translatedItems = await Promise.all(
    items.map(async (item) => ({
      key: item.key,
      text: await translateText({ sourceLang: srcLang, targetLang, text: item.text }),
    }))
  );
  return { items: translatedItems, cacheTtlSeconds: 0 };
}

module.exports = {
  translateText,
  translateArray,
  getUsage,
  getConfig,
  updateApiKey,
  TranslationServiceError,
};
