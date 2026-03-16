const { getUsage, getConfig, updateApiKey } = require("../services/translation.service");

async function handleGetUsage(req, res) {
  try {
    const usage = await getUsage();
    res.json({ success: true, data: usage });
  } catch (err) {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
}

function handleGetConfig(req, res) {
  res.json({ success: true, data: getConfig() });
}

async function handleUpdateApiKey(req, res) {
  const { api_key } = req.body;
  if (!api_key || typeof api_key !== "string" || !api_key.trim()) {
    return res.status(400).json({ success: false, message: "api_key is required" });
  }

  try {
    updateApiKey(api_key.trim());
    // Verify the new key immediately by calling DeepL usage
    const usage = await getUsage();
    res.json({ success: true, message: "API key updated and verified successfully.", data: usage });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: `Key saved but verification failed: ${err.message}`,
    });
  }
}

module.exports = { handleGetUsage, handleGetConfig, handleUpdateApiKey };
