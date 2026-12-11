export const palette = {
  background: 0xe9e5db,
  ink: 0x34362f,
  secondaryInk: 0x5b5d54,
  sand: 0xd8d0be,
  sandEdge: 0xb5aa94,
  sandInset: 0xe9e1d1,
  grain: [0xc5bba7, 0xe4ddce, 0xbfb49f],
  flowLine: 0xa39a86,
  stoneShadow: 0xaaa18f,
  stone: 0x85877d,
  stoneMid: 0x777b72,
  stoneLight: 0xb3b1a4,
  stoneDark: 0x686b63,
};

export const PIXEL_ART = Object.freeze({
  pixelSize: 2,
  fontFamily: '"DotGothic16", sans-serif'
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

export const DEMO_MODE = true;

export const TIMER_CONFIG = Object.freeze({
  minimumDurationMinutes: 1,
  maximumDurationMinutes: 240,
  defaultDurationMinutes: 25,
  durationUnit: DEMO_MODE ? "秒" : "分",
  durationUnitMs: DEMO_MODE ? 1000 : 60 * 1000,
  storageKey: "kare-sansui-garden-v1"
});
