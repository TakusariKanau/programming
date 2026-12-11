import { DEFAULT_SUBJECT, TIMER_CONFIG } from "./config.js";

export function isTimerRunning(state) {
  return state.timerState !== null && !state.timerState.completed;
}

export function getAxisLength(position, minutes, gardenBounds) {
  const maxStickLength = Math.min(
    320,
    gardenBounds.height * 0.48,
    Math.max(18, position.y - gardenBounds.y + 18)
  );
  const durationRatio =
    (minutes - TIMER_CONFIG.minimumDurationMinutes) /
    (TIMER_CONFIG.maximumDurationMinutes - TIMER_CONFIG.minimumDurationMinutes);
  const minimumStickLength = maxStickLength * 0.18;
  return (
    minimumStickLength +
    (maxStickLength - minimumStickLength) * Math.sqrt(durationRatio)
  );
}

export function getTimerRadius(timer, gardenBounds) {
  return timer.radius * gardenBounds.height / timer.radiusReferenceHeight;
}

export function createTimer(
  axisPosition,
  durationMinutes,
  gardenBounds,
  startedAt,
  subjectId = DEFAULT_SUBJECT
) {
  const position = {
    x: gardenBounds.x + axisPosition.x * gardenBounds.width,
    y: gardenBounds.y + axisPosition.y * gardenBounds.height
  };
  const radius = getAxisLength(position, durationMinutes, gardenBounds);

  return {
    axisPosition: { ...axisPosition },
    radius,
    radiusReferenceHeight: gardenBounds.height,
    durationMinutes,
    subjectId,
    startedAt,
    createdAt: startedAt,
    durationMs: durationMinutes * TIMER_CONFIG.durationUnitMs,
    elapsedMs: 0,
    progress: 0,
    completed: false,
    completedAt: null,
    lastSavedSecond: -1,
    renderedProgress: 0
  };
}

export function advanceTimer(timer, now) {
  const fromProgress = timer.renderedProgress ?? 0;
  const elapsedMs = Math.max(
    timer.elapsedMs,
    Math.max(0, now - timer.startedAt)
  );
  timer.elapsedMs = Math.min(elapsedMs, timer.durationMs);
  timer.progress = timer.elapsedMs / timer.durationMs;

  if (timer.elapsedMs >= timer.durationMs) {
    timer.completed = true;
    timer.completedAt = now;
    timer.lastSavedSecond = Math.floor(timer.elapsedMs / 1000);
  }

  return {
    fromProgress,
    toProgress: timer.progress,
    completed: timer.completed
  };
}

export function formatRemainingTime(timer) {
  const remainingSeconds = Math.ceil(
    (timer.durationMs - timer.elapsedMs) / 1000
  );
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  return `残り ${minutes}:${seconds}`;
}
