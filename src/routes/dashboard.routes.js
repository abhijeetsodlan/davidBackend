const express = require("express");
const { handleGetUsage, handleGetConfig, handleUpdateApiKey } = require("../controllers/dashboard.controller");

const router = express.Router();

router.get("/usage", handleGetUsage);
router.get("/config", handleGetConfig);
router.post("/config/api-key", handleUpdateApiKey);

module.exports = router;
