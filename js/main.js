import { palette, SUBJECTS, TIMER_CONFIG } from "./config.js";
import { GardenRenderer } from "./garden.js";
import {
  advanceTimer,
  createTimer,
  isTimerRunning
} from "./timer.js";
import { loadGarden, saveGarden } from "./storage.js";

const PIXI = globalThis.PIXI;
if (!PIXI) {
  throw new Error("PixiJSを読み込めませんでした。");
}

const app = new PIXI.Application({
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: palette.background,
  antialias: false,
  roundPixels: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio || 1, 2)
});

app.view.setAttribute(
  "aria-label",
  "枯山水タイマー。砂地をクリックまたはタップして回転軸を配置します。"
);
document.querySelector("#app").appendChild(app.view);

const state = loadGarden();
let garden;

function startTimer() {
  if (isTimerRunning(state)) {
    return;
  }
  if (!state.axisPosition) {
    state.startNotice = "先に砂地をタップして回転軸を配置してください";
    garden.draw();
    return;
  }

  state.timerState = createTimer(
    state.axisPosition,
    state.durationMinutes,
    garden.gardenBounds,
    new Date().getTime(),
    state.selectedSubject
  );
  state.timers.push(state.timerState);
  state.axisPosition = null;
  state.startNotice = "";
  garden.draw();
  saveGarden(state);
}

function updateTimer() {
  if (!isTimerRunning(state)) {
    return;
  }

  const timer = state.timerState;
  const update = advanceTimer(timer, new Date().getTime());
  garden.renderPatternOperation(timer, update.fromProgress, update.toProgress);
  timer.renderedProgress = update.toProgress;

  if (update.completed) {
    garden.draw();
    saveGarden(state);
    return;
  }

  const elapsedSecond = Math.floor(timer.elapsedMs / 1000);
  if (elapsedSecond !== timer.lastSavedSecond) {
    timer.lastSavedSecond = elapsedSecond;
    saveGarden(state);
  }
  garden.renderTimerFrame();
}

garden = new GardenRenderer(app, state, {
  onAxisSelected(position) {
    state.axisPosition = position;
    state.startNotice = "";
    garden.draw();
    saveGarden(state);
  },
  onDurationChange(change) {
    state.durationMinutes = Math.max(
      TIMER_CONFIG.minimumDurationMinutes,
      Math.min(
        TIMER_CONFIG.maximumDurationMinutes,
        state.durationMinutes + change
      )
    );
    state.startNotice = "";
    garden.draw();
    saveGarden(state);
  },
  onSubjectChange(subjectId) {
    if (isTimerRunning(state)) {
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(SUBJECTS, subjectId)) {
      console.error("未知の教科が選択されました。", subjectId);
      return;
    }

    state.selectedSubject = subjectId;
    state.startNotice = "";
    garden.draw();
    saveGarden(state);
  },
  onStart: startTimer
});

garden.draw();
app.ticker.add(updateTimer);
document.addEventListener("visibilitychange", () => {
  updateTimer();
  saveGarden(state);
});
window.addEventListener("beforeunload", () => {
  updateTimer();
  saveGarden(state);
});
window.addEventListener("resize", () => garden.draw());

if (document.fonts) {
  document.fonts.load('16px "DotGothic16"').then(
    () => garden.draw(),
    (error) => console.error("ドット絵フォントを読み込めませんでした。", error)
  );
}
