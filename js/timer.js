import {
  DEFAULT_SUBJECT,
  PATTERN_CONFIG,
  SAND_LINE_SPACING,
  TIMER_CONFIG
} from "./config.js";

const curveTypeIds = new Set(PATTERN_CONFIG.curveTypes.map(({ id }) => id));
const specialPatternIds = new Set(
  ["heart", ...PATTERN_CONFIG.specialRules.map(({ id }) => id)]
);

export function isTimerRunning(state) {
  return state.timerState !== null && !state.timerState.completed;
}

export function getPatternScaleForDuration(duration, gardenBounds) {
  const maximumReach = Math.min(
    320,
    gardenBounds.height * 0.46,
    gardenBounds.width * 0.46
  );
  const durationRatio =
    (duration - TIMER_CONFIG.minimumDurationMinutes) /
    (TIMER_CONFIG.maximumDurationMinutes - TIMER_CONFIG.minimumDurationMinutes);
  const minimumReach = Math.max(18, maximumReach * 0.12);
  return (
    minimumReach +
    (maximumReach - minimumReach) * Math.sqrt(durationRatio)
  );
}

export function getPatternScale(timer, gardenBounds) {
  return (
    (timer.patternScale ?? timer.radius) *
    gardenBounds.height /
    timer.radiusReferenceHeight
  );
}

function createRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPatternSeed() {
  const seed = new Uint32Array(1);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(seed);
    return seed[0];
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

export function createLegacyPatternSeed(timer) {
  const source = [
    timer.startedAt,
    timer.durationMs ?? timer.durationMinutes * TIMER_CONFIG.durationUnitMs,
    timer.axisPosition.x.toFixed(5),
    timer.axisPosition.y.toFixed(5),
    timer.subjectId ?? DEFAULT_SUBJECT
  ].join(":");
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

export function createPatternParameters(
  seed,
  scale,
  durationMs,
  cumulativeStudyMs = 0,
  subjectId = DEFAULT_SUBJECT,
  studiedSubjects = []
) {
  const random = createRandom(seed);
  const subjects = new Set([...studiedSubjects, subjectId]);
  let specialId = null;

  for (const rule of PATTERN_CONFIG.specialRules) {
    const eligible =
      durationMs >= rule.minimumDurationMs &&
      cumulativeStudyMs >= rule.minimumCumulativeStudyMs &&
      rule.requiredSubjects.every((requiredSubject) =>
        subjects.has(requiredSubject)
      );
    if (eligible && random() < rule.probability) {
      specialId = rule.id;
      break;
    }
  }

  let type = specialId;
  if (!type) {
    const weightTotal = PATTERN_CONFIG.curveTypes.reduce(
      (total, curve) => total + curve.weight,
      0
    );
    let choice = random() * weightTotal;
    for (const curve of PATTERN_CONFIG.curveTypes) {
      choice -= curve.weight;
      if (choice <= 0) {
        type = curve.id;
        break;
      }
    }
    type ??= PATTERN_CONFIG.curveTypes[
      PATTERN_CONFIG.curveTypes.length - 1
    ].id;
  }

  const lineCount = PATTERN_CONFIG.rakeToothCount;

  return {
    version: 1,
    type,
    specialId,
    closed:
      type === "distortedCircle" ||
      type === "loop" ||
      specialPatternIds.has(type),
    direction: random() * Math.PI * 2,
    length: 0.95 + random() * 0.35,
    amplitude: 0.06 + random() * 0.07,
    curvature: (random() - 0.5) * 0.28,
    frequency: 1.05 + random() * 0.55,
    phase: random() * Math.PI * 2,
    turns: 0.55 + random() * 0.35,
    petals: 5 + Math.floor(random() * 4),
    lineCount,
    noise: Array.from({ length: 8 }, () => random() * 2 - 1)
  };
}

export function isValidPatternParameters(parameters) {
  if (!parameters || typeof parameters !== "object") {
    return false;
  }
  const validType =
    curveTypeIds.has(parameters.type) ||
    specialPatternIds.has(parameters.type);
  const validSpecial =
    parameters.specialId === null ||
    specialPatternIds.has(parameters.specialId);
  return (
    [1,2].includes(parameters.version) &&
    validType &&
    validSpecial &&
    (parameters.specialId === null ||
      parameters.specialId === parameters.type) &&
    typeof parameters.closed === "boolean" &&
    parameters.closed ===
      (parameters.type === "distortedCircle" ||
        parameters.type === "loop" ||
        specialPatternIds.has(parameters.type)) &&
    Number.isFinite(parameters.direction) &&
    parameters.direction >= 0 &&
    parameters.direction < Math.PI * 2 &&
    Number.isFinite(parameters.length) &&
    parameters.length >= 0.95 &&
    parameters.length <= 1.3 &&
    Number.isFinite(parameters.amplitude) &&
    parameters.amplitude >= 0.06 &&
    parameters.amplitude <= 0.13 &&
    Number.isFinite(parameters.curvature) &&
    parameters.curvature >= -0.14 &&
    parameters.curvature <= 0.14 &&
    Number.isFinite(parameters.frequency) &&
    parameters.frequency >= 1.05 &&
    parameters.frequency <= 1.6 &&
    Number.isFinite(parameters.phase) &&
    parameters.phase >= 0 &&
    parameters.phase < Math.PI * 2 &&
    Number.isFinite(parameters.turns) &&
    parameters.turns >= 0.55 &&
    parameters.turns <= 0.9 &&
    Number.isInteger(parameters.petals) &&
    parameters.petals >= 5 &&
    parameters.petals <= 8 &&
    Number.isInteger(parameters.lineCount) &&
    parameters.lineCount === PATTERN_CONFIG.rakeToothCount &&
    Array.isArray(parameters.noise) &&
    parameters.noise.length === 8 &&
    parameters.noise.every(
      (value) => Number.isFinite(value) && value >= -1 && value <= 1
    )
  );
}

export function rollPattern(seed) {
  const random = createRandom(seed);
  const chance = PATTERN_CONFIG.rareChanceEach;
  const roll = random();
  const specialId = roll < chance ? "heart" : roll < 2*chance ? "star" : null;
  const lines = ["arc","flow","serpentine"];
  const type = specialId ?? (random()<.5 ? "distortedCircle" : lines[Math.floor(random()*lines.length)]);
  const params = createPatternParameters(seed ^ 0x7ac301ef, 1, 0);
  return {...params,version:2,type,specialId,closed:!!specialId || type==="distortedCircle",
    direction:specialId ? 0 : params.direction};
}

export function createTimer(
  axisPosition,
  durationMinutes,
  gardenBounds,
  startedAt,
  subjectId = DEFAULT_SUBJECT,
  generationContext = {}
) {
  const patternScale = getPatternScaleForDuration(
    durationMinutes,
    gardenBounds
  );
  const durationMs = durationMinutes * TIMER_CONFIG.durationUnitMs;
  const patternSeed = createPatternSeed();
  // Keep v1 generation intact for restoring old saves. New draws depend
  // only on the seed, never on subject, elapsed time or previous results.
  const patternParameters = rollPattern(patternSeed);

  return {
    widePattern: true,
    axisPosition: { ...axisPosition },
    radius: patternScale,
    patternScale,
    radiusReferenceHeight: gardenBounds.height,
    durationMinutes,
    subjectId,
    patternSeed,
    patternParameters,
    startedAt,
    createdAt: startedAt,
    durationMs,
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
