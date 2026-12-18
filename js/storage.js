import {
  DEFAULT_SUBJECT,
  DEMO_MODE,
  OBJECT_TYPES,
  ITEM_TYPES,
  SUBJECTS,
  TIMER_CONFIG,
  REWARD_CONFIG
} from "./config.js";
import {
  createLegacyPatternSeed,
  createPatternParameters,
  isTimerRunning,
  isValidPatternParameters
} from "./timer.js";

function isValidSubject(subjectId) {
  return (
    typeof subjectId === "string" &&
    Object.prototype.hasOwnProperty.call(SUBJECTS, subjectId)
  );
}

function isValidDuration(minutes) {
  return (
    Number.isInteger(minutes) &&
    minutes >= TIMER_CONFIG.minimumDurationMinutes &&
    minutes <= TIMER_CONFIG.maximumDurationMinutes
  );
}

function isValidAxisPosition(position) {
  return (
    position !== null &&
    typeof position === "object" &&
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    position.x >= 0 &&
    position.x <= 1 &&
    position.y >= 0 &&
    position.y <= 1
  );
}

function isValidDecoration(decoration) {
  return (
    decoration &&
    typeof decoration.id === "string" &&
    Object.prototype.hasOwnProperty.call(OBJECT_TYPES, decoration.type) &&
    Number.isFinite(decoration.x) &&
    Number.isFinite(decoration.y) &&
    decoration.x >= 0 &&
    decoration.x <= 1 &&
    decoration.y >= 0 &&
    decoration.y <= 1 &&
    Number.isFinite(decoration.size) &&
    decoration.size > 0 &&
    decoration.size <= 4 &&
    Number.isFinite(decoration.rotation) &&
    Number.isInteger(decoration.variant)
  );
}

export function saveGarden(state) {
  const now = new Date().getTime();
  const data = {
    version: 4,
    firstVisitAt: state.firstVisitAt,
    durationMinutes: state.durationMinutes,
    goalMinutes: Number.isFinite(state.goalMinutes)
      ? state.goalMinutes
      : REWARD_CONFIG.defaultGoalMinutes,
    inventory: state.inventory ?? {},
    demoInventory: state.demoInventory,
    dailyStudyMs: state.dailyStudyMs && typeof state.dailyStudyMs === "object"
      ? { ...state.dailyStudyMs }
      : {},
    dailyGoalReached: state.dailyGoalReached && typeof state.dailyGoalReached === "object"
      ? { ...state.dailyGoalReached }
      : {},
    rewardClaimedDates: Array.isArray(state.rewardClaimedDates)
      ? [...state.rewardClaimedDates]
      : [],
    pendingReward: state.pendingReward &&
      Object.prototype.hasOwnProperty.call(ITEM_TYPES, state.pendingReward)
        ? state.pendingReward
        : null,
    lastTimerSetup: state.lastTimerSetup && typeof state.lastTimerSetup === "object"
      ? { ...state.lastTimerSetup }
      : null,
    selectedSubject: isValidSubject(state.selectedSubject)
      ? state.selectedSubject
      : DEFAULT_SUBJECT,
    axisPosition: state.axisPosition ? { ...state.axisPosition } : null,
    decorationSelection:
      Object.prototype.hasOwnProperty.call(
        OBJECT_TYPES,
        state.decorationSelection
      )
        ? state.decorationSelection
        : null,
    selectedDecorationId: state.selectedDecorationId ?? null,
    decorations: (state.decorations ?? [])
      .filter(isValidDecoration)
      .map((decoration) => ({
        id: decoration.id,
        day: decoration.day,
        type: decoration.type,
        x: decoration.x,
        y: decoration.y,
        size: decoration.size,
        rotation: decoration.rotation,
        variant: decoration.variant
      })),
    timers: state.timers.map((timer) => {
      const elapsedMs = timer === state.timerState && isTimerRunning(state)
        ? Math.min(
          timer.durationMs,
          Math.max(timer.elapsedMs, Math.max(0, now - timer.startedAt))
        )
        : timer.elapsedMs;
      const completed = timer.completed || elapsedMs >= timer.durationMs;

      return {
        axisPosition: { ...timer.axisPosition },
        radius: timer.radius,
        widePattern: timer.widePattern === true,
        patternScale: timer.patternScale ?? timer.radius,
        radiusReferenceHeight: timer.radiusReferenceHeight,
        durationMinutes: timer.durationMinutes,
        subjectId: isValidSubject(timer.subjectId)
          ? timer.subjectId
          : DEFAULT_SUBJECT,
        patternSeed: timer.patternSeed,
        patternParameters: timer.patternParameters,
        durationMs: timer.durationMs,
        startedAt: timer.startedAt,
        createdAt: timer.createdAt,
        elapsedMs: completed ? timer.durationMs : elapsedMs,
        progress: completed ? 1 : elapsedMs / timer.durationMs,
        completed,
        completedAt: completed
          ? timer.completedAt ?? timer.startedAt + timer.durationMs
          : null
      };
    })
  };

  try {
    globalThis.localStorage.setItem(
      TIMER_CONFIG.storageKey,
      JSON.stringify(data)
    );
    return true;
  } catch (error) {
    console.error("庭園データを保存できませんでした。", error);
    return false;
  }
}

function freshGarden() {
  return {
    firstVisitAt: Date.now(),
    durationMinutes: TIMER_CONFIG.defaultDurationMinutes,
    goalMinutes: REWARD_CONFIG.defaultGoalMinutes,
    inventory: DEMO_MODE ? Object.fromEntries(Object.keys(ITEM_TYPES).map(id=>[id,5])) : {},
    dailyStudyMs: {},
    dailyGoalReached: {},
    rewardClaimedDates: [],
    lastTimerSetup: null,
    selectedSubject: DEFAULT_SUBJECT,
    axisPosition: null,
    startNotice: "",
    timerState: null,
    timers: [],
    decorations: [],
    decorationSelection: null,
    selectedDecorationId: null
  };
}

// Replace the active save atomically, keeping the renderer’s shared reference.
export function resetGarden(state) {
  if (isTimerRunning(state)) return false;
  const fresh = freshGarden();
  if (!saveGarden(fresh)) return false;
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, fresh, {awaitingStartPosition:false});
  return true;
}

export function loadGarden() {
  const state = freshGarden();
  let serialized;

  try {
    serialized = globalThis.localStorage.getItem(TIMER_CONFIG.storageKey);
  } catch (error) {
    console.error("庭園データを読み込めませんでした。", error);
    return state;
  }
  if (serialized === null) {
    return state;
  }

  let data;
  try {
    data = JSON.parse(serialized);
  } catch (error) {
    console.warn("保存された庭園データが破損しているため、初期状態で起動します。", error);
    return state;
  }
  if (
    !data ||
    ![1, 2, 3, 4].includes(data.version) ||
    !Array.isArray(data.timers)
  ) {
    console.warn("保存された庭園データの形式が不正なため、初期状態で起動します。");
    return state;
  }

  if (Number.isFinite(data.firstVisitAt)) state.firstVisitAt = data.firstVisitAt;
  state.durationMinutes = isValidDuration(data.durationMinutes)
    ? data.durationMinutes
    : TIMER_CONFIG.defaultDurationMinutes;
  state.goalMinutes = Number.isInteger(data.goalMinutes) &&
    data.goalMinutes >= 1 &&
    data.goalMinutes <= 1440
      ? data.goalMinutes
      : REWARD_CONFIG.defaultGoalMinutes;
  state.lastTimerSetup =
    data.lastTimerSetup &&
    isValidDuration(data.lastTimerSetup.durationMinutes) &&
    isValidSubject(data.lastTimerSetup.subjectId)
      ? {
        durationMinutes: data.lastTimerSetup.durationMinutes,
        subjectId: data.lastTimerSetup.subjectId
      }
      : null;
  state.demoInventory = data.demoInventory;
  if (data.inventory && typeof data.inventory === "object") {
    state.inventory = {};
    for (const type of Object.keys(ITEM_TYPES)) {
      const count = data.inventory[type];
      if (Number.isInteger(count) && count > 0) {
        state.inventory[type] = count;
      }
    }
  }
  if (data.dailyStudyMs && typeof data.dailyStudyMs === "object") {
    state.dailyStudyMs = Object.fromEntries(
      Object.entries(data.dailyStudyMs).filter(
        ([key, value]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(key) &&
          Number.isFinite(value) &&
          value >= 0
      )
    );
  }
  if (data.dailyGoalReached && typeof data.dailyGoalReached === "object") {
    state.dailyGoalReached = Object.fromEntries(
      Object.entries(data.dailyGoalReached).filter(
        ([key, value]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(key) &&
          typeof value === "boolean"
      )
    );
  }
  if (Array.isArray(data.rewardClaimedDates)) {
    state.rewardClaimedDates = data.rewardClaimedDates.filter(
      (key) => typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key)
    );
  }
  state.pendingReward =
    Object.prototype.hasOwnProperty.call(ITEM_TYPES, data.pendingReward)
      ? data.pendingReward
      : null;
  state.selectedSubject = isValidSubject(data.selectedSubject)
    ? data.selectedSubject
    : DEFAULT_SUBJECT;
  state.axisPosition = isValidAxisPosition(data.axisPosition)
    ? { x: data.axisPosition.x, y: data.axisPosition.y }
    : null;
  state.decorationSelection =
    Object.prototype.hasOwnProperty.call(
      OBJECT_TYPES,
      data.decorationSelection
    )
      ? data.decorationSelection
      : null;
  if (Array.isArray(data.decorations)) {
    state.decorations = data.decorations
      .filter(isValidDecoration)
      .map((decoration) => ({
        id: decoration.id,
        day: decoration.day,
        type: decoration.type,
        x: decoration.x,
        y: decoration.y,
        size: decoration.size,
        rotation: decoration.rotation,
        variant: decoration.variant
      }));
  }
  state.selectedDecorationId =
    typeof data.selectedDecorationId === "string" &&
    state.decorations.some(
      (decoration) => decoration.id === data.selectedDecorationId
    )
      ? data.selectedDecorationId
      : null;

  const now = new Date().getTime();
  for (const savedTimer of data.timers) {
    const validTimer =
      savedTimer &&
      isValidAxisPosition(savedTimer.axisPosition) &&
      isValidDuration(savedTimer.durationMinutes) &&
      Number.isFinite(savedTimer.radius) &&
      savedTimer.radius > 0 &&
      savedTimer.radius <= 10000 &&
      Number.isFinite(savedTimer.radiusReferenceHeight) &&
      savedTimer.radiusReferenceHeight > 0 &&
      savedTimer.radiusReferenceHeight <= 10000 &&
      Number.isFinite(savedTimer.startedAt) &&
      savedTimer.startedAt > 0 &&
      Number.isFinite(savedTimer.elapsedMs) &&
      savedTimer.elapsedMs >= 0 &&
      (savedTimer.durationMs === undefined ||
        (Number.isFinite(savedTimer.durationMs) && savedTimer.durationMs > 0)) &&
      typeof savedTimer.completed === "boolean";
    if (!validTimer) {
      console.warn("不正な砂紋データを読み飛ばしました。");
      continue;
    }

    const durationMs = savedTimer.durationMs
      ?? savedTimer.durationMinutes * 60 * 1000;
    const elapsedMs = savedTimer.completed
      ? durationMs
      : Math.min(
        durationMs,
        Math.max(savedTimer.elapsedMs, Math.max(0, now - savedTimer.startedAt))
      );
    const completed = savedTimer.completed || elapsedMs >= durationMs;
    const subjectId = isValidSubject(savedTimer.subjectId)
      ? savedTimer.subjectId
      : DEFAULT_SUBJECT;
    const patternScale =
      Number.isFinite(savedTimer.patternScale) &&
      savedTimer.patternScale > 0 &&
      savedTimer.patternScale <= 10000
        ? savedTimer.patternScale
        : savedTimer.radius;
    const legacyTimer = {
      ...savedTimer,
      durationMs,
      subjectId
    };
    const patternSeed =
      Number.isInteger(savedTimer.patternSeed) &&
      savedTimer.patternSeed >= 0 &&
      savedTimer.patternSeed <= 0xffffffff
        ? savedTimer.patternSeed
        : createLegacyPatternSeed(legacyTimer);
    const patternParameters = isValidPatternParameters(
      savedTimer.patternParameters
    )
      ? savedTimer.patternParameters
      : createPatternParameters(
        patternSeed,
        patternScale,
        durationMs,
        state.timers.reduce((total, timer) => total + timer.elapsedMs, 0),
        subjectId,
        state.timers.map((timer) => timer.subjectId)
      );
    state.timers.push({
      axisPosition: {
        x: savedTimer.axisPosition.x,
        y: savedTimer.axisPosition.y
      },
      radius: savedTimer.radius,
      patternScale,
      radiusReferenceHeight: savedTimer.radiusReferenceHeight,
      durationMinutes: savedTimer.durationMinutes,
      subjectId,
      patternSeed,
      patternParameters,
      widePattern: savedTimer.widePattern === true,
      startedAt: savedTimer.startedAt,
      createdAt: Number.isFinite(savedTimer.createdAt)
        ? savedTimer.createdAt
        : savedTimer.startedAt,
      durationMs,
      elapsedMs: completed ? durationMs : elapsedMs,
      progress: completed ? 1 : elapsedMs / durationMs,
      completed,
      completedAt: completed
        ? Number.isFinite(savedTimer.completedAt)
          ? savedTimer.completedAt
          : savedTimer.startedAt + durationMs
        : null,
      lastSavedSecond: Math.floor(elapsedMs / 1000)
    });
  }

  state.timerState = [...state.timers].reverse().find((timer) => !timer.completed)
    ?? state.timers[state.timers.length - 1]
    ?? null;
  if (isTimerRunning(state)) {
    state.axisPosition = null;
  }
  saveGarden(state);
  return state;
}
