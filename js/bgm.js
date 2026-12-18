const key = "garden-bgm";
const mp3 = new URL("../assets/velariomusic-relaxing-582876.mp3", import.meta.url);
const wav = new URL("../assets/garden-bgm.wav", import.meta.url);
let enabled = false;
let status = "OFF";
let refresh, context, buffer, player;
let request = 0;
try { enabled = localStorage.getItem(key) === "on"; } catch {}

export function musicStatus() { return status; }

function setStatus(value) {
  status = value;
  refresh?.();
}

async function loadSound() {
  for (const url of [mp3, wav]) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      return await context.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      console.warn("BGMの読み込みに失敗", url.pathname, error);
    }
  }
  throw new Error("音源を読み込めませんでした");
}

function audioContext() {
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  return context;
}

// A short, soft wooden tap. Keep effects independent of the music switch.
export async function playClick() {
  try {
    const audio = audioContext();
    if (audio.state !== "running") await audio.resume();
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.setValueAtTime(1250, now);
    tone.frequency.exponentialRampToValueAtTime(470, now + .028);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.085, now + .0015);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .052);
    tone.connect(gain);
    gain.connect(audio.destination);
    tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    tone.start(now);
    tone.stop(now + .055);
  } catch {
    // Buttons remain usable when audio playback is unavailable.
  }
}

async function play() {
  const id = ++request;
  status = "…";
  try {
    // Unlock audio directly in the tap handler, before loading the file.
    await audioContext().resume();
    buffer ??= loadSound().catch(error => { buffer = null; throw error; });
    const sound = await buffer;
    if (id !== request) return;
    const gain = context.createGain();
    gain.gain.value = .3;
    gain.connect(context.destination);
    const source = context.createBufferSource();
    source.buffer = sound;
    source.loop = true;
    source.connect(gain);
    source.start();
    player = () => { source.stop(); source.disconnect(); gain.disconnect(); };
  } catch (error) {
    if (id !== request) return;
    // Some embedded browsers only allow native media playback.
    const track = new Audio(wav.href);
    track.loop = true;
    track.volume = .3;
    player = () => track.pause();
    try {
      await track.play();
    } catch (fallbackError) {
      if (id !== request) return;
      console.warn("BGMを再生できません", error, fallbackError);
      enabled = false;
      player = null;
      setStatus("再試行");
      return;
    }
  }
  if (id === request) setStatus("ON");
}

export function initMusic(onChange) {
  refresh = onChange;
  if (enabled) window.addEventListener("click", play, { once: true });
}

export function toggleMusic() {
  window.removeEventListener("click", play);
  enabled = !enabled;
  try { localStorage.setItem(key, enabled ? "on" : "off"); } catch {}
  if (enabled) return play();
  request++;
  player?.();
  player = null;
  status = "OFF";
}
