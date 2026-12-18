const key = "garden-bgm";
const track = new Audio();
track.preload = "none";
track.loop = true;
track.volume = 0.3;
track.src = new URL("../assets/velariomusic-relaxing-582876.mp3", import.meta.url).href;

let enabled = false;
let failed = false;
let refresh;
try { enabled = localStorage.getItem(key) === "on"; } catch {}

export function musicStatus() {
  return failed ? "再試行" : enabled ? (track.paused || track.readyState < 2 ? "…" : "ON") : "OFF";
}

async function play() {
  try {
    await track.play();
  } catch (error) {
    if (error.name === "AbortError" || !enabled) return;
    failed = true;
    enabled = false;
    try { localStorage.setItem(key, "off"); } catch {}
  } finally {
    refresh?.();
  }
}

// A saved preference still needs a user gesture on mobile browsers.
export function initMusic(onChange) {
  refresh = onChange;
  if (enabled) window.addEventListener("click", play, { once: true });
}

export function toggleMusic() {
  window.removeEventListener("click", play);
  enabled = !enabled;
  failed = false;
  try { localStorage.setItem(key, enabled ? "on" : "off"); } catch {}
  if (enabled) play();
  else track.pause();
}
