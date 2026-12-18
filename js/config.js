export const palette = {
  background: 0x9dd5f5,
  ink: 0x244d3c,
  secondaryInk: 0x747b70,
  sand: 0xe5dcc8,
  sandEdge: 0xcac0aa,
  sandInset: 0xf8f4e8,
  grain: [0xd1c7b1, 0xeee7d8, 0xbeb39f],
  flowLine: 0xaaa38f,
  stoneShadow: 0xaaa99c,
  stone: 0x7e8177,
  stoneMid: 0x74786f,
  stoneLight: 0xb7b6a8,
  stoneDark: 0x62675f,
};

export const GARDEN_CONFIG = Object.freeze({
  ink: 0x244d3c,
  sky: 0x9dd5f5,
  mountainFar: 0x92c8b5,
  mountainNear: 0x78af91,
  pine: 0x91b94d,
  pineDark: 0x668a3f,
  sand: 0xf6eddf,
  initialSandLine: 0xdec8ac,
  roof: 0x65768f,
  wood: 0xd99c59,
  woodDark: 0x80654a,
  ui: 0xfff8ed,
  accent: 0xef8b74,
  wall: 0xe8dfcd,
  moss: 0x7ea66d,
  secondaryInk: 0x747b70
});

export const ITEM_TYPES = Object.freeze({
  stone: Object.freeze({ label: "石", color: 0x85877d, probability: 0.30 }),
  fallenLeaf: Object.freeze({ label: "落ち葉", color: 0xd98942, probability: 0 }),
  maple: Object.freeze({ label: "紅葉", color: 0xb47e67, probability: 0.25 }),
  ginkgo: Object.freeze({ label: "イチョウ", color: 0xc3b678, probability: 0.20 }),
  cherry: Object.freeze({ label: "桜", color: 0xd5aaa8, probability: 0.15 }),
  moss: Object.freeze({ label: "苔", color: 0x7ea66d, probability: 0.07 }),
  lantern: Object.freeze({ label: "石灯籠", color: 0x9c9e91, probability: 0.03 })
});

export const REWARD_CONFIG = Object.freeze({
  defaultGoalMinutes: 60
});

export const PIXEL_ART = Object.freeze({
  pixelSize: 1,
  fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Yu Gothic", "Noto Sans JP", sans-serif'
});

export const SUBJECTS = Object.freeze({
  japanese: Object.freeze({
    label: "国語",
    patternColor: 0xb58080,
    axisColor: 0x946060
  }),
  mathematics: Object.freeze({
    label: "算数",
    patternColor: 0x819eaf,
    axisColor: 0x607e90
  }),
  science: Object.freeze({
    label: "理科",
    patternColor: 0x91a58a,
    axisColor: 0x6d8466
  }),
  socialStudies: Object.freeze({
    label: "社会",
    patternColor: 0xc4b47c,
    axisColor: 0xa39358
  }),
  other: Object.freeze({
    label: "その他",
    patternColor: 0xa3a39d,
    axisColor: 0x7d7d77
  })
});

export const DEFAULT_SUBJECT = "other";

export const ROTATION_AXIS_STYLE = Object.freeze({
  opacity: 0.6,
  rodWidth: PIXEL_ART.pixelSize,
  pivotSize: PIXEL_ART.pixelSize * 3
});

export const SAND_LINE_SPACING = 12;
export const SAND_LINE_ALPHA = 0.82;
export const SAND_LINE_WIDTH = 1.25;
export const RAKE_TOOTH_COUNT = 4;
export const RAKE_TOOTH_OFFSETS = Object.freeze([-1.5, -0.5, 0.5, 1.5]);

export const OBJECT_TYPES = Object.freeze({
  stone: Object.freeze({
    label: "石",
    icon: "石",
    sizeRange: Object.freeze([0.8, 1.35]),
    colors: Object.freeze([0x85877d, 0x777b72, 0x686b63, 0xaaa18f])
  }),
  fallenLeaf: Object.freeze({
    label: "落ち葉", icon: "葉",
    sizeRange: Object.freeze([0.8, 1.15]),
    colors: Object.freeze([0xd98942, 0xf3b654])
  }),
  maple: Object.freeze({
    label: "モミジ",
    icon: "紅",
    sizeRange: Object.freeze([0.75, 1.2]),
    colors: Object.freeze([0xa56f64, 0xb47e67, 0x91685d])
  }),
  ginkgo: Object.freeze({
    label: "イチョウ",
    icon: "黄",
    sizeRange: Object.freeze([0.75, 1.18]),
    colors: Object.freeze([0xb5a66e, 0xc3b678, 0x9f9663])
  }),
  cherry: Object.freeze({
    label: "桜",
    icon: "桜",
    sizeRange: Object.freeze([0.72, 1.12]),
    colors: Object.freeze([0xd5aaa8, 0xe1bdb9, 0xc49a98])
  }),
  moss: Object.freeze({
    label: "苔",
    icon: "苔",
    sizeRange: Object.freeze([0.7, 1.2]),
    colors: Object.freeze([0x7ea66d, 0x668a55])
  }),
  lantern: Object.freeze({
    label: "石灯籠",
    icon: "灯",
    sizeRange: Object.freeze([0.75, 1.15]),
    colors: Object.freeze([0x9c9e91, 0x85877d])
  })
});

export const PATTERN_CONFIG = Object.freeze({
  rareChanceEach: 0.005,
  sampleCount: 192,
  rakeToothCount: RAKE_TOOTH_COUNT,
  rakeToothOffsets: RAKE_TOOTH_OFFSETS,
  minimumLineCount: RAKE_TOOTH_COUNT,
  maximumLineCount: RAKE_TOOTH_COUNT,
  curveTypes: Object.freeze([
    Object.freeze({ id: "distortedCircle", weight: 0.2 }),
    Object.freeze({ id: "serpentine", weight: 0.24 }),
    Object.freeze({ id: "flow", weight: 0.22 }),
    Object.freeze({ id: "arc", weight: 0.19 }),
    Object.freeze({ id: "spiral", weight: 0.15 })
  ]),
  specialRules: Object.freeze([
    Object.freeze({
      id: "star",
      probability: 0.1,
      minimumDurationMs: 60_000,
      minimumCumulativeStudyMs: 120_000,
      requiredSubjects: Object.freeze(["mathematics"])
    }),
    Object.freeze({
      id: "flower",
      probability: 0.08,
      minimumDurationMs: 90_000,
      minimumCumulativeStudyMs: 300_000,
      requiredSubjects: Object.freeze(["science"])
    }),
    Object.freeze({
      id: "leaf",
      probability: 0.12,
      minimumDurationMs: 45_000,
      minimumCumulativeStudyMs: 120_000,
      requiredSubjects: Object.freeze(["japanese", "science"])
    }),
    Object.freeze({
      id: "geometry",
      probability: 0.09,
      minimumDurationMs: 60_000,
      minimumCumulativeStudyMs: 180_000,
      requiredSubjects: Object.freeze(["mathematics", "socialStudies"])
    })
  ])
});

const modeKey = "garden-play-mode";
export let DEMO_MODE = false;
try { DEMO_MODE = globalThis.localStorage?.getItem(modeKey) === "demo"; }
catch { /* Storage is unavailable in some private browsers. */ }

export function setDemoMode(enabled) {
  DEMO_MODE = enabled;
  try { globalThis.localStorage?.setItem(modeKey,enabled ? "demo" : "normal"); }
  catch { /* Keep the selection for this session. */ }
}

export const TIMER_CONFIG = Object.freeze({
  minimumDurationMinutes: 1,
  maximumDurationMinutes: 240,
  defaultDurationMinutes: 25,
  get durationUnit() { return DEMO_MODE ? "秒" : "分"; },
  get durationUnitMs() { return DEMO_MODE ? 1000 : 60000; },
  get storageKey() { return DEMO_MODE ? "kare-sansui-demo-v1" : "kare-sansui-garden-v1"; }
});

// Relative to the visible bounds of the standard stone, excluding shadows.
export const LANTERN = Object.freeze({
  displayScale: 2,
  widthRatio: 0.9,
  heightRatio: 2.25,
  baseWidthRatio: 0.68,
  contourRadiusScale: 1.08
});
