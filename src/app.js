const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");

const healthRoutes = require("./routes/health.routes");
const i18nRoutes = require("./routes/i18n.routes");
const dashboardRoutes = require("./routes/dashboard.routes");

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://cdn.tailwindcss.com", "'unsafe-inline'"],
        styleSrc: ["'self'", "https://cdn.tailwindcss.com", "'unsafe-inline'"],
        connectSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        fontSrc: ["'self'", "data:"],
      },
    },
  })
);
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Serve dashboard at '/'
app.use(express.static(path.join(__dirname, "../public")));

// Dashboard API routes
app.use("/api", dashboardRoutes);

// Health routes
app.use("/api/health", healthRoutes);
app.use("/health", healthRoutes);

// i18n routes
app.use("/v1/i18n", i18nRoutes);
app.use("/api/v1/i18n", i18nRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

module.exports = app;
