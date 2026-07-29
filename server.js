const express = require("express");
const { spawn, execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

/**
 * IPTV Recorder
 * Développé par Polsa229 — © 2026
 * Tous droits réservés (licence ISC).
 */

const app = express();

app.use(express.json());
app.use(express.static("public"));

let ffmpegProcess = null;
let currentOutput = null;
let startedAt = null;
let lastDurationMs = 0;

function openWithSystem(target) {
  if (!target || !fs.existsSync(target)) {
    return false;
  }

  const env = {
    ...process.env,
    DISPLAY: process.env.DISPLAY || ":0",
    DBUS_SESSION_BUS_ADDRESS:
      process.env.DBUS_SESSION_BUS_ADDRESS ||
      `unix:path=/run/user/${process.getuid()}/bus`,
  };

  spawn("xdg-open", [target], {
    detached: true,
    stdio: "ignore",
    env,
  }).unref();

  return true;
}

function getFileSize(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return 0;
  try {
    return fs.statSync(filePath).size;
  } catch {
    return 0;
  }
}

function getVideosDir() {
  try {
    const dir = execFileSync("xdg-user-dir", ["VIDEOS"], {
      encoding: "utf8",
    }).trim();
    if (dir && dir !== os.homedir() && fs.existsSync(dir)) {
      return dir;
    }
  } catch {
    // ignore
  }

  for (const name of ["Vidéos", "Videos", "videos"]) {
    const candidate = path.join(os.homedir(), name);
    if (fs.existsSync(candidate)) return candidate;
  }

  return path.join(os.homedir(), "Videos");
}

function getDefaultOutputDir() {
  return path.join(getVideosDir(), "iptv-recorder");
}

function sanitizeFilename(name) {
  if (!name || typeof name !== "string") return null;

  let base = path.basename(name.trim());
  // Retirer l'extension si l'utilisateur en a mis une
  base = base.replace(/\.(mp4|mkv|ts|mpeg|mpg)$/i, "");
  base = base.replace(/[^\w\-À-ÿ .]+/g, "-").replace(/\s+/g, "-").trim();

  return base || null;
}

function autoFilename() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return [
    "enregistrement",
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("-");
}

function pickFolderNative(current) {
  try {
    const args = [
      "--file-selection",
      "--directory",
      "--title=Dossier de destination",
    ];
    if (current && fs.existsSync(current)) {
      args.push(`--filename=${current}${path.sep}`);
    }

    const env = {
      ...process.env,
      DISPLAY: process.env.DISPLAY || ":0",
      DBUS_SESSION_BUS_ADDRESS:
        process.env.DBUS_SESSION_BUS_ADDRESS ||
        `unix:path=/run/user/${process.getuid()}/bus`,
    };

    const chosen = execFileSync("zenity", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env,
      timeout: 120000,
    }).trim();
    return chosen || null;
  } catch (err) {
    console.error("Sélecteur de dossier :", err.stderr || err.message);
    return null;
  }
}

app.get("/config", (_req, res) => {
  const outputDir = getDefaultOutputDir();
  try {
    fs.mkdirSync(outputDir, { recursive: true });
  } catch {
    // ignore
  }

  res.json({ outputDir });
});

app.post("/pick-folder", (req, res) => {
  const current =
    (req.body && req.body.current) || getDefaultOutputDir();
  const chosen = pickFolderNative(current);

  if (!chosen) {
    return res.status(400).json({
      error: "Aucun dossier sélectionné",
    });
  }

  res.json({ outputDir: chosen });
});

app.post("/record", (req, res) => {
  const { url, userAgent, filename, outputDir } = req.body;

  if (ffmpegProcess) {
    return res.status(400).json({
      error: "Un enregistrement est déjà en cours",
    });
  }

  if (!url) {
    return res.status(400).json({
      error: "URL de playlist requise",
    });
  }

  const baseName = sanitizeFilename(filename) || autoFilename();
  const destDir =
    outputDir && typeof outputDir === "string" && path.isAbsolute(outputDir)
      ? outputDir
      : getDefaultOutputDir();

  try {
    fs.mkdirSync(destDir, { recursive: true });
  } catch {
    return res.status(400).json({
      error: `Impossible d'accéder au dossier : ${destDir}`,
    });
  }

  const output = path.join(destDir, `${baseName}.mp4`);

  currentOutput = output;
  startedAt = Date.now();
  lastDurationMs = 0;

  ffmpegProcess = spawn("ffmpeg", [
    "-y",
    "-user_agent",
    userAgent || "Mozilla/5.0",
    "-i",
    url,
    "-c",
    "copy",
    output,
  ]);

  ffmpegProcess.stderr.on("data", () => {});

  ffmpegProcess.on("close", (code) => {
    console.log("FFmpeg terminé :", code);
    if (startedAt) {
      lastDurationMs = Date.now() - startedAt;
    }
    ffmpegProcess = null;
    startedAt = null;
  });

  ffmpegProcess.on("error", (err) => {
    console.error("FFmpeg erreur :", err.message);
    ffmpegProcess = null;
    startedAt = null;
  });

  console.log("Enregistrement →", output);

  res.json({
    success: true,
    message: "Enregistrement démarré",
    output,
    filename: `${baseName}.mp4`,
  });
});

app.post("/stop", (_req, res) => {
  if (!ffmpegProcess) {
    return res.status(400).json({
      error: "Aucun enregistrement en cours",
    });
  }

  if (startedAt) {
    lastDurationMs = Date.now() - startedAt;
  }

  ffmpegProcess.kill("SIGINT");
  ffmpegProcess = null;
  startedAt = null;

  res.json({
    success: true,
    message: "Enregistrement arrêté",
    output: currentOutput,
    durationMs: lastDurationMs,
    sizeBytes: getFileSize(currentOutput),
  });
});

app.post("/open", (req, res) => {
  const { target, type } = req.body || {};
  const filePath = target || currentOutput;

  if (!filePath) {
    return res.status(400).json({ error: "Aucun fichier à ouvrir" });
  }

  let pathToOpen = filePath;
  if (type === "folder") {
    pathToOpen = path.dirname(filePath);
  }

  if (!openWithSystem(pathToOpen)) {
    return res.status(400).json({
      error: `Impossible d'ouvrir : ${pathToOpen}`,
    });
  }

  res.json({ success: true, opened: pathToOpen });
});

app.get("/status", (_req, res) => {
  const recording = Boolean(ffmpegProcess && startedAt);
  const sizeBytes = getFileSize(currentOutput);
  const durationMs = recording
    ? Date.now() - startedAt
    : lastDurationMs;

  res.json({
    recording,
    durationMs,
    sizeBytes,
    output: currentOutput,
  });
});

app.listen(3000, () => {
  console.log("Application : http://localhost:3000");
  console.log("Dossier par défaut :", getDefaultOutputDir());
});
