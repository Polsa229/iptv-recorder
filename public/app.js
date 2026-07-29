let statusTimer = null;
let lastOutput = null;

const form = document.getElementById("recordForm");
const folderPathEl = document.getElementById("folderPath");
const pickFolderBtn = document.getElementById("pickFolderBtn");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const openBtns = document.getElementById("openBtns");
const openFileBtn = document.getElementById("openFileBtn");
const openFolderBtn = document.getElementById("openFolderBtn");
const statusPanel = document.getElementById("statusPanel");
const statusDot = document.getElementById("statusDot");
const statusLabel = document.getElementById("statusLabel");
const stats = document.getElementById("stats");
const durationEl = document.getElementById("duration");
const sizeEl = document.getElementById("size");

function getOutputDir() {
  return folderPathEl.value.trim();
}

function setFolderPath(dir) {
  folderPathEl.value = dir || "";
}

function showOpenButtons(show) {
  openBtns.classList.toggle("hidden", !show || !lastOutput);
}

async function loadConfig() {
  try {
    const response = await fetch("/config");
    if (!response.ok) throw new Error("config");
    const data = await response.json();
    if (data.outputDir) setFolderPath(data.outputDir);
  } catch {
    setFolderPath("");
    setErrorStatus("Rechargez la page après redémarrage du serveur");
  }
}

pickFolderBtn.addEventListener("click", async () => {
  pickFolderBtn.disabled = true;
  pickFolderBtn.textContent = "…";

  try {
    const response = await fetch("/pick-folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current: getOutputDir() }),
    });
    const data = await response.json();

    if (response.ok && data.outputDir) {
      setFolderPath(data.outputDir);
    } else {
      setErrorStatus(data.error || "Sélection annulée");
    }
  } catch {
    setErrorStatus("Impossible d'ouvrir l'explorateur");
  } finally {
    pickFolderBtn.disabled = false;
    pickFolderBtn.textContent = "Parcourir";
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await startRecording();
});

stopBtn.addEventListener("click", async () => {
  await stopRecording();
});

openFileBtn.addEventListener("click", () => openTarget("file"));
openFolderBtn.addEventListener("click", () => openTarget("folder"));

async function openTarget(type) {
  if (!lastOutput) return;

  try {
    const response = await fetch("/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: lastOutput, type }),
    });
    const data = await response.json();
    if (!response.ok) {
      setErrorStatus(data.error || "Impossible d'ouvrir");
    }
  } catch {
    setErrorStatus("Impossible d'ouvrir");
  }
}

function formatDuration(ms) {
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatSize(bytes) {
  if (!bytes || bytes < 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function setIdleStatus(message, { keepStats = false } = {}) {
  statusPanel.classList.remove("hidden");
  statusDot.className = "h-2.5 w-2.5 rounded-full bg-ink-500";
  statusLabel.textContent = message;
  stats.classList.toggle("hidden", !keepStats);
  stopBtn.classList.add("hidden");
  startBtn.disabled = false;
  showOpenButtons(Boolean(lastOutput));
}

function setRecordingStatus() {
  statusPanel.classList.remove("hidden");
  statusDot.className =
    "h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400";
  statusLabel.textContent = "Enregistrement en cours";
  stats.classList.remove("hidden");
  stopBtn.classList.remove("hidden");
  startBtn.disabled = true;
  showOpenButtons(true);
}

function setErrorStatus(message) {
  statusPanel.classList.remove("hidden");
  statusDot.className = "h-2.5 w-2.5 rounded-full bg-red-400";
  statusLabel.textContent = message;
  stats.classList.add("hidden");
  stopBtn.classList.add("hidden");
  startBtn.disabled = false;
  showOpenButtons(Boolean(lastOutput));
}

function stopStatusPolling() {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }
}

function startStatusPolling() {
  stopStatusPolling();

  const poll = async () => {
    try {
      const response = await fetch("/status");
      const data = await response.json();

      if (data.output) lastOutput = data.output;

      if (!data.recording) {
        stopStatusPolling();
        if (data.durationMs != null) {
          durationEl.textContent = formatDuration(data.durationMs || 0);
        }
        if (data.sizeBytes != null) {
          sizeEl.textContent = formatSize(data.sizeBytes || 0);
        }
        setIdleStatus("Enregistrement terminé", { keepStats: true });
        return;
      }

      durationEl.textContent = formatDuration(data.durationMs || 0);
      sizeEl.textContent = formatSize(data.sizeBytes || 0);
    } catch {
      // ignore
    }
  };

  poll();
  statusTimer = setInterval(poll, 1000);
}

async function startRecording() {
  const url = document.getElementById("url").value.trim();
  const filename = document.getElementById("filename").value.trim();
  const outputDir = getOutputDir();

  if (!url) {
    setErrorStatus("URL de playlist requise");
    return;
  }

  if (!outputDir) {
    setErrorStatus("Dossier de destination manquant");
    return;
  }

  try {
    const response = await fetch("/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        filename,
        outputDir,
        userAgent: navigator.userAgent,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      setErrorStatus(data.error || "Impossible de démarrer");
      return;
    }

    lastOutput = data.output || null;
    setRecordingStatus();
    durationEl.textContent = "00:00:00";
    sizeEl.textContent = "0 MB";
    startStatusPolling();
  } catch {
    setErrorStatus("Erreur réseau");
  }
}

async function stopRecording() {
  try {
    const response = await fetch("/stop", { method: "POST" });
    const data = await response.json();

    stopStatusPolling();

    if (!response.ok) {
      setErrorStatus(data.error || "Impossible d'arrêter");
      return;
    }

    if (data.output) lastOutput = data.output;
    if (data.durationMs != null) {
      durationEl.textContent = formatDuration(data.durationMs || 0);
    }
    if (data.sizeBytes != null) {
      sizeEl.textContent = formatSize(data.sizeBytes || 0);
    }

    setIdleStatus(data.message || "Enregistrement arrêté", {
      keepStats: true,
    });
  } catch {
    setErrorStatus("Erreur réseau");
  }
}

setIdleStatus("Prêt");
loadConfig();
