const {
  translateArray,
  translateText,
  TranslationServiceError,
} = require("../services/translation.service");

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function sendValidationError(res, message) {
  return res.status(400).json({
    success: false,
    message,
  });
}

async function handleTranslateArray(req, res) {
  const { source_lang: sourceLang, target_lang: targetLang, items } = req.body || {};

  if (!isNonEmptyString(sourceLang)) {
    return sendValidationError(res, "source_lang is required");
  }

  if (!isNonEmptyString(targetLang)) {
    return sendValidationError(res, "target_lang is required");
  }

  if (!Array.isArray(items)) {
    return sendValidationError(res, "items must be an array");
  }

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item || typeof item !== "object") {
      return sendValidationError(res, `items[${index}] must be an object`);
    }

    if (!isNonEmptyString(item.key)) {
      return sendValidationError(res, `items[${index}].key is required`);
    }

    if (typeof item.text !== "string") {
      return sendValidationError(res, `items[${index}].text must be a string`);
    }
  }

  try {
    const result = await translateArray({
      sourceLang: sourceLang.trim(),
      targetLang: targetLang.trim(),
      items,
    });

    return res.status(200).json({
      items: result.items,
      cache_ttl_seconds: result.cacheTtlSeconds,
    });
  } catch (error) {
    if (error instanceof TranslationServiceError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Translation failed",
    });
  }
}

async function handleTranslateText(req, res) {
  const { source_lang: sourceLang, target_lang: targetLang, text } = req.body || {};

  if (!isNonEmptyString(sourceLang)) {
    return sendValidationError(res, "source_lang is required");
  }

  if (!isNonEmptyString(targetLang)) {
    return sendValidationError(res, "target_lang is required");
  }

  if (typeof text !== "string") {
    return sendValidationError(res, "text must be a string");
  }

  try {
    const translatedText = await translateText({
      sourceLang: sourceLang.trim(),
      targetLang: targetLang.trim(),
      text,
    });

    return res.status(200).json({
      text: translatedText,
    });
  } catch (error) {
    if (error instanceof TranslationServiceError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Translation failed",
    });
  }
}

module.exports = {
  handleTranslateArray,
  handleTranslateText,
};
