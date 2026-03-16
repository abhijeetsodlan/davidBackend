const express = require("express");

const { handleTranslateArray, handleTranslateText } = require("../controllers/i18n.controller");

const router = express.Router();

router.post("/translate-array", handleTranslateArray);
router.post("/translate-text", handleTranslateText);

module.exports = router;
