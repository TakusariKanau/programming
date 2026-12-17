import { dayKey, createNavigation } from "./navigation.js";
import {
  palette,
  SUBJECTS,
  OBJECT_TYPES,
  TIMER_CONFIG
} from "./config.js";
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
  antialias: true,
  roundPixels: false,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio || 1, 2)
});

app.view.setAttribute(
  "aria-label",
  "枯山水タイマー。砂地をクリックまたはタップして模様の起点を配置します。"
);
document.querySelector("#app").appendChild(app.view);

const state = loadGarden();
let garden;
const gardenStage = new PIXI.Container();
app.stage.addChild(gardenStage);
const navigation = createNavigation(app, state, gardenStage, () => garden, saveGarden);
const redraw = navigation.draw;

function startTimer() {
  if (isTimerRunning(state)) {
    return;
  }
  if (!state.axisPosition) {
    state.startNotice = "先に砂地をタップして模様の起点を配置してください";
    redraw();
    return;
  }

  const generationContext = {
    cumulativeStudyMs: state.timers.reduce(
      (total, timer) => total + timer.elapsedMs,
      0
    ),
    studiedSubjects: state.timers.map((timer) => timer.subjectId)
  };
  state.timerState = createTimer(
    state.axisPosition,
    state.durationMinutes,
    garden.gardenBounds,
    new Date().getTime(),
    state.selectedSubject,
    generationContext
  );
  state.timers.push(state.timerState);
  state.axisPosition = null;
  state.startNotice = "";
  redraw();
  saveGarden(state);
}

function updateTimer() {
  if (!isTimerRunning(state)) {
    return;
  }

  const timer = state.timerState;
  const update = advanceTimer(timer, new Date().getTime());
  if (navigation.showingTimer()) garden.renderPatternOperation(timer, update.fromProgress, update.toProgress);
  timer.renderedProgress = update.toProgress;

  if (update.completed) {
    redraw();
    saveGarden(state);
    return;
  }

  const elapsedSecond = Math.floor(timer.elapsedMs / 1000);
  if (elapsedSecond !== timer.lastSavedSecond) {
    timer.lastSavedSecond = elapsedSecond;
    if (!gardenStage.visible) redraw();
    saveGarden(state);
  }
  if (navigation.showingTimer()) garden.renderTimerFrame();
}

garden = new GardenRenderer({ stage: gardenStage, renderer: app.renderer }, state, {
  onAxisSelected(position) {
    state.axisPosition = position;
    state.startNotice = "";
    redraw();
    saveGarden(state);
  },
  onDecorationSelectionChange(type) {
    if (isTimerRunning(state)) {
      return;
    }
    state.decorationSelection =
      state.decorationSelection === type ? null : type;
    state.axisPosition = null;
    state.selectedDecorationId = null;
    state.startNotice =
      state.decorationSelection
        ? "庭をタップしてオブジェを配置"
        : "";
    redraw();
    saveGarden(state);
  },
  onDecorationPlaced(position) {
    const type = state.decorationSelection;
    if (!Object.prototype.hasOwnProperty.call(OBJECT_TYPES, type)) {
      return;
    }
    const objectType = OBJECT_TYPES[type];
    const randomSize =
      objectType.sizeRange[0] +
      Math.random() *
        (objectType.sizeRange[1] - objectType.sizeRange[0]);
    state.decorations.push({
      day: dayKey(new Date()),
      id:
        `${type}-${new Date().getTime()}-${Math.floor(Math.random() * 10000)}`,
      type,
      x: Math.max(0, Math.min(1, position.x)),
      y: Math.max(0, Math.min(1, position.y)),
      size: randomSize,
      rotation:
        (Math.random() - 0.5) * Math.PI * 0.35,
      variant: Math.floor(Math.random() * 1000)
    });
    state.startNotice = "";
    redraw();
    saveGarden(state);
  },
  onDecorationSelected(id) {
    state.selectedDecorationId = id;
    state.decorationSelection = null;
    state.axisPosition = null;
    redraw();
  },
  onDecorationMoved(id, position) {
    const decoration = state.decorations.find((item) => item.id === id);
    if (!decoration) {
      return;
    }
    decoration.x = Math.max(0, Math.min(1, position.x));
    decoration.y = Math.max(0, Math.min(1, position.y));
    redraw();
  },
  onDecorationDragEnd() {
    saveGarden(state);
  },
  onDecorationDelete() {
    if (!state.selectedDecorationId) {
      return;
    }
    state.decorations = state.decorations.filter(
      (decoration) => decoration.id !== state.selectedDecorationId
    );
    state.selectedDecorationId = null;
    redraw();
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
    redraw();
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
    redraw();
    saveGarden(state);
  },
  onStart: startTimer
});

redraw();
app.ticker.add(updateTimer);
app.ticker.add(navigation.checkDate);
document.addEventListener("visibilitychange", () => {
  updateTimer();
  saveGarden(state);
});
window.addEventListener("beforeunload", () => {
  updateTimer();
  saveGarden(state);
});
window.addEventListener("resize", () => redraw());

if (document.fonts) {
  document.fonts.ready.then(() => redraw());
}
