import { palette, TIMER_CONFIG } from "./config.js";
import { isTimerRunning } from "./timer.js";

const PIXI = globalThis.PIXI;

export function addText(container, text, x, y, style) {
  const label = new PIXI.Text(text, style);
  label.x = x;
  label.y = y;
  container.addChild(label);
  return label;
}

function addButton(container, x, y, width, height, text, onPress, options = {}) {
  const button = new PIXI.Container();
  button.x = x;
  button.y = y;

  const background = new PIXI.Graphics();
  background.beginFill(options.fill ?? 0xe6e1d6);
  background.drawRoundedRect(0, 0, width, height, 7);
  background.endFill();
  background.lineStyle(1, options.border ?? palette.sandEdge, 0.9);
  background.drawRoundedRect(0, 0, width, height, 7);
  button.addChild(background);

  const label = new PIXI.Text(text, {
    fontFamily: "sans-serif",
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

export function drawControls(
  container,
  margin,
  height,
  gardenBounds,
  state,
  callbacks
) {
  const y = 78;
  const buttonHeight = 36;
  const stepWidth = 32;
  const minusX = margin + 38;
  const plusX = minusX + 112;
  const startWidth = Math.min(112, Math.max(88, gardenBounds.width * 0.28));
  const startX = gardenBounds.x + gardenBounds.width - startWidth;
  const timerRunning = isTimerRunning(state);

  addText(container, "時間", margin, y + 10, {
    fontFamily: "sans-serif",
    fontSize: 12,
    fill: palette.secondaryInk
  });

  addButton(container, minusX, y, stepWidth, buttonHeight, "−", () => {
    callbacks.onDurationChange(-1);
  }, {
    disabled: timerRunning ||
      state.durationMinutes <= TIMER_CONFIG.minimumDurationMinutes
  });

  const durationLabel = addText(
    container,
    `${state.durationMinutes}分`,
    minusX + 72,
    y + 9,
    {
      fontFamily: "sans-serif",
      fontSize: 16,
      fontWeight: "500",
      fill: palette.ink
    }
  );
  durationLabel.anchor.set(0.5, 0);

  addButton(container, plusX, y, stepWidth, buttonHeight, "+", () => {
    callbacks.onDurationChange(1);
  }, {
    disabled: timerRunning ||
      state.durationMinutes >= TIMER_CONFIG.maximumDurationMinutes
  });

  addButton(
    container,
    startX,
    y,
    startWidth,
    buttonHeight,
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

  if (state.startNotice || state.timerState) {
    return addText(container, "", margin, height - 28, {
      fontFamily: "sans-serif",
      fontSize: 11,
      fill: palette.secondaryInk
    });
  }
  return null;
}
