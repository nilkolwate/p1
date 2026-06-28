require("dotenv").config({ path: "../.env" });
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3001;

// ── In-memory cache (60-second TTL) ────────────────────────────────────────
let cache = { data: null, timestamp: 0 };
const CACHE_TTL_MS = 60_000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());

// Serve the frontend
app.use(express.static(path.join(__dirname, "../frontend")));

// ── Dynamic Credentials ─────────────────────────────────────────────────────
let currentAzureCreds = null;

// ── Helper: run Python scanner ──────────────────────────────────────────────
function runPythonScanner() {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, "../cloud-logic/zombie_scanner.py");
    const pythonBin = process.env.PYTHON_BIN || "python3";

    const env = {
      ...process.env,
      MOCK_MODE: currentAzureCreds ? "false" : (process.env.MOCK_MODE || "true"),
    };

    if (currentAzureCreds) {
      env.AZURE_SUBSCRIPTION_ID = currentAzureCreds.subscriptionId;
      env.AZURE_TENANT_ID = currentAzureCreds.tenantId;
      env.AZURE_CLIENT_ID = currentAzureCreds.clientId;
      env.AZURE_CLIENT_SECRET = currentAzureCreds.clientSecret;
    }

    const child = spawn(pythonBin, [scriptPath], { env });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));

    child.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(stderr || `Python exited with code ${code}`));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (e) {
        reject(new Error(`Failed to parse Python output: ${stdout}`));
      }
    });
  });
}

// ── GET /api/scan ───────────────────────────────────────────────────────────
app.get("/api/scan", async (req, res) => {
  const forceRefresh = req.query.refresh === "true";
  const now = Date.now();

  if (!forceRefresh && cache.data && now - cache.timestamp < CACHE_TTL_MS) {
    return res.json({ ...cache.data, cached: true });
  }

  try {
    const data = await runPythonScanner();
    cache = { data, timestamp: now };
    res.json({ ...data, cached: false });
  } catch (err) {
    console.error("[scan] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/credentials ───────────────────────────────────────────────────
app.post("/api/credentials", (req, res) => {
  const { subscriptionId, tenantId, clientId, clientSecret } = req.body;
  if (subscriptionId && tenantId && clientId && clientSecret) {
    currentAzureCreds = { subscriptionId, tenantId, clientId, clientSecret };
    res.json({ success: true });
  } else {
    res.status(400).json({ error: "Missing required credentials" });
  }
});

// ── POST /api/shutdown ──────────────────────────────────────────────────────
app.post("/api/shutdown", express.json(), (req, res) => {
  const { resourceId, resourceName, resourceType } = req.body;

  if (!resourceId) {
    return res.status(400).json({ error: "resourceId is required" });
  }

  console.log(`[shutdown] Requested: ${resourceName} (${resourceType})`);
  console.log(`[shutdown] Resource ID: ${resourceId}`);

  // In live mode this would call:
  //   compute_client.virtual_machines.begin_deallocate(rg, vm_name)
  //   compute_client.disks.begin_delete(rg, disk_name)

  // Simulate async operation
  const operationId = `op-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Remove from in-memory cache so next /api/scan reflects change
  if (cache.data) {
    cache.data.resources = cache.data.resources.filter((r) => r.id !== resourceId);
    const remaining = cache.data.resources;
    const totalSavings = remaining.reduce((s, r) => s + r.monthly_cost_usd, 0);
    cache.data.summary.total_zombie_resources = remaining.length;
    cache.data.summary.zombie_vms = remaining.filter((r) => r.type === "zombie_vm").length;
    cache.data.summary.orphaned_disks = remaining.filter((r) => r.type === "orphaned_disk").length;
    cache.data.summary.potential_monthly_savings_usd = Math.round(totalSavings * 100) / 100;
    cache.data.summary.potential_annual_savings_usd = Math.round(totalSavings * 12 * 100) / 100;
  }

  res.json({
    success: true,
    operationId,
    message: `Shutdown initiated for ${resourceName}`,
    resourceId,
    status: "deallocating",
    estimatedCompletionSec: 45,
  });
});

// ── GET /api/health ─────────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    version: "1.0.0",
    mode: process.env.MOCK_MODE === "false" ? "live" : "mock",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ── Catch-all → frontend ────────────────────────────────────────────────────
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

// ── Start ───────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🟢 Green Cloud Monitor API`);
  console.log(`   → http://localhost:${PORT}`);
  console.log(`   → Mode: ${process.env.MOCK_MODE === "false" ? "LIVE Azure" : "MOCK (demo)"}\n`);
});

module.exports = app;
