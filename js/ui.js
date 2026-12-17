import {
  DEFAULT_SUBJECT,
  palette,
  PIXEL_ART,
  OBJECT_TYPES,
  SUBJECTS,
  TIMER_CONFIG
} from "./config.js";
import { isTimerRunning } from "./timer.js";

const PIXI = globalThis.PIXI;

export function addText(container, text, x, y, style) {
  const label = new PIXI.Text(text, {padding: 5, ...style});
  label.x = x;
  label.y = y;
  container.addChild(label);
  return label;
}

function addButton(container, x, y, width, height, text, onPress, options = {}) {
  const button = new PIXI.Container();
  const pixelSize = PIXEL_ART.pixelSize;
  width = Math.round(width);
  height = Math.round(height);
  button.x = Math.round(x);
  button.y = Math.round(y);

  const background = new PIXI.Graphics();
  background.beginFill(
    options.fill ?? palette.sandInset,
    options.fillAlpha ?? 1
  );
  background.drawRoundedRect(0, 0, width, height, 12);
  background.endFill();
  background.lineStyle(
    options.borderWidth ?? pixelSize,
    options.border ?? palette.sandEdge,
    1
  );
  background.drawRoundedRect(0, 0, width, height, 12);
  button.addChild(background);

  const label = new PIXI.Text(text, {
    padding: 5,
    fontFamily: PIXEL_ART.fontFamily,
    fontSize: options.fontSize ?? 16,
    fontWeight: options.fontWeight ?? "500",
    fill: options.color ?? palette.ink
  });
  label.anchor.set(0.5);
  label.x = width / 2;
  label.y = height / 2;
  button.addChild(label);

  button.eventMode = "static";
  button.hitArea = new PIXI.Rectangle(0, 0, width, height);
  const disabled = options.disabled ?? false;
  button.alpha = disabled ? 0.48 : 1;
  button.cursor = disabled ? "default" : "pointer";
  button.on("pointerdown", () => {
    if (!disabled) {
      onPress();
    }
  });
  container.addChild(button);
  return button;
}

export function drawDecorationToolbar(
  container,
  margin,
  gardenBounds,
  state,
  callbacks
) {
  const entries = Object.entries(OBJECT_TYPES);
  const gap = 4;
  const buttonHeight = 38;
  const y = snapToolbarValue(
    gardenBounds.y + gardenBounds.height + 8,
    PIXEL_ART.pixelSize
  );
  const availableWidth = gardenBounds.width;
  const columns = Math.max(
    2,
    Math.min(
      entries.length + 1,
      Math.floor((availableWidth + gap) / (48 + gap))
    )
  );
  const buttonWidth = Math.min(
    56,
    Math.floor((availableWidth - (columns - 1) * gap) / columns)
  );
  const totalWidth =
    columns * buttonWidth + (columns - 1) * gap;
  const x = Math.round(
    (margin + (gardenBounds.width - totalWidth) / 2) / PIXEL_ART.pixelSize
  ) * PIXEL_ART.pixelSize;

  entries.forEach(([type, objectType], index) => {
    const selected = state.decorationSelection === type;
    addButton(
      container,
      x + index * (buttonWidth + gap),
      y,
      buttonWidth,
      buttonHeight,
      objectType.icon,
      () => callbacks.onDecorationSelectionChange(
        selected ? null : type
      ),
      {
        fill: objectType.colors[0],
        fillAlpha: selected ? 0.9 : 0.24,
        border: selected ? palette.ink : palette.sandEdge,
        borderWidth: selected
          ? PIXEL_ART.pixelSize * 2
          : PIXEL_ART.pixelSize,
        fontSize: 12,
        disabled: isTimerRunning(state)
      }
    );
  });

  addButton(
    container,
    x + entries.length * (buttonWidth + gap),
    y,
    buttonWidth,
    buttonHeight,
    "削除",
    () => callbacks.onDecorationDelete(),
    {
      fill: palette.sandInset,
      border: palette.secondaryInk,
      fontSize: 11,
      disabled:
        isTimerRunning(state) ||
        state.selectedDecorationId === null
    }
  );
}

function snapToolbarValue(value, pixelSize) {
  return Math.round(value / pixelSize) * pixelSize;
}

export function getControlsLayout(margin, gardenWidth) {
  const y = 78;
  const buttonHeight = 36;
  const stepWidth = 32;
  const pixelSize = PIXEL_ART.pixelSize;
  const minusX = Math.round((margin + 38) / pixelSize) * pixelSize;
  const plusX = minusX + 112;
  const startWidth = Math.min(112, Math.max(88, gardenWidth * 0.28));
  const startX = margin + gardenWidth - startWidth;
  const subjectCount = Object.keys(SUBJECTS).length;
  const subjectGap = 2;
  const subjectRowGap = 2;
  const inlineSubjectWidth = 44;
  const inlineSubjectX = plusX + stepWidth + 4;
  const inlineSubjectGroupWidth =
    subjectCount * inlineSubjectWidth + (subjectCount - 1) * subjectGap;
  const subjectsInline =
    inlineSubjectX + inlineSubjectGroupWidth + 4 <= startX;
  const subjectY = subjectsInline ? y : y + buttonHeight + 8;
  const subjectColumns = subjectsInline
    ? subjectCount
    : Math.max(
      2,
      Math.min(
        subjectCount,
        Math.floor((gardenWidth + subjectGap) / (44 + subjectGap))
      )
    );
  const subjectWidth = subjectsInline
    ? inlineSubjectWidth
    : Math.min(
      48,
      Math.floor(
        (gardenWidth - (subjectColumns - 1) * subjectGap) / subjectColumns
      )
    );
  const subjectX = subjectsInline ? inlineSubjectX : margin;
  const subjectHeight = 28;
  const subjectRows = Math.ceil(subjectCount / subjectColumns);
  const subjectBottom =
    subjectY + subjectRows * subjectHeight + (subjectRows - 1) * subjectRowGap;

  return {
    y,
    buttonHeight,
    stepWidth,
    minusX,
    plusX,
    startWidth,
    startX,
    subjectGap,
    subjectRowGap,
    subjectColumns,
    subjectX,
    subjectY,
    subjectWidth,
    subjectHeight,
    subjectFontSize: subjectWidth < 44 ? 10 : 12,
    controlBottom: Math.max(y + buttonHeight, subjectBottom)
  };
}

export function drawControls(
  container,
  margin,
  height,
  gardenBounds,
  state,
  callbacks
) {
  const layout = getControlsLayout(margin, gardenBounds.width);
  const timerRunning = isTimerRunning(state);

  addText(container, "時間", margin, layout.y + 10, {
    fontFamily: PIXEL_ART.fontFamily,
    fontSize: 12,
    fill: palette.secondaryInk
  });

  addButton(
    container,
    layout.minusX,
    layout.y,
    layout.stepWidth,
    layout.buttonHeight,
    "−",
    () => callbacks.onDurationChange(-1),
    {
      disabled: timerRunning ||
        state.durationMinutes <= TIMER_CONFIG.minimumDurationMinutes
    }
  );

  const durationLabel = addText(
    container,
    `${state.durationMinutes}${TIMER_CONFIG.durationUnit}`,
    layout.minusX + 72,
    layout.y + 9,
    {
      fontFamily: PIXEL_ART.fontFamily,
      fontSize: 16,
      fontWeight: "500",
      fill: palette.ink
    }
  );
  durationLabel.anchor.set(0.5, 0);

  addButton(
    container,
    layout.plusX,
    layout.y,
    layout.stepWidth,
    layout.buttonHeight,
    "+",
    () => callbacks.onDurationChange(1),
    {
      disabled: timerRunning ||
        state.durationMinutes >= TIMER_CONFIG.maximumDurationMinutes
    }
  );

  addButton(
    container,
    layout.startX,
    layout.y,
    layout.startWidth,
    layout.buttonHeight,
    timerRunning ? "計測中" : "開始",
    callbacks.onStart,
    {
      fill: 0x77776d,
      border: 0x77776d,
      color: palette.background,
      fontSize: 14,
      fontWeight: "600",
      disabled: timerRunning
    }
  );

  const subjectEntries = Object.entries(SUBJECTS);
  for (let index = 0; index < subjectEntries.length; index += 1) {
    const [subjectId, subject] = subjectEntries[index];
    const selected = (state.selectedSubject ?? DEFAULT_SUBJECT) === subjectId;
    const column = index % layout.subjectColumns;
    const row = Math.floor(index / layout.subjectColumns);
    const subjectX =
      layout.subjectX + column * (layout.subjectWidth + layout.subjectGap);
    const subjectY =
      layout.subjectY + row * (layout.subjectHeight + layout.subjectRowGap);
    addButton(
      container,
      subjectX,
      subjectY,
      layout.subjectWidth,
      layout.subjectHeight,
      subject.label,
      () => callbacks.onSubjectChange(subjectId),
      {
        fill: subject.patternColor,
        fillAlpha: selected ? 0.9 : 0.18,
        border: subject.axisColor,
        borderWidth: selected ? PIXEL_ART.pixelSize * 2 : PIXEL_ART.pixelSize,
        fontSize: layout.subjectFontSize,
        disabled: timerRunning
      }
    );
  }

  if (state.startNotice || state.timerState) {
    return addText(container, "", margin, height - 28, {
      fontFamily: PIXEL_ART.fontFamily,
      fontSize: 11,
      fill: palette.secondaryInk
    });
  }
  return null;
}
