import {
  palette,
  PIXEL_ART,
  DEFAULT_SUBJECT,
  ROTATION_AXIS_STYLE,
  SAND_LINE_ALPHA,
  SAND_LINE_SPACING,
  SUBJECTS
} from "./config.js";
import {
  formatRemainingTime,
  getAxisLength,
  getTimerRadius,
  isTimerRunning
} from "./timer.js";
import { addText, drawControls, getControlsLayout } from "./ui.js";

const PIXI = globalThis.PIXI;
const PIXEL_SIZE = PIXEL_ART.pixelSize;
const LINE_SPACING = Math.max(PIXEL_SIZE, snap(SAND_LINE_SPACING));

function snap(value) {
  return Math.round(value / PIXEL_SIZE) * PIXEL_SIZE;
}

function drawPixelPolygon(graphics, points, color, alpha = 1) {
  graphics.beginFill(color, alpha);
  graphics.drawPolygon(points.flat());
  graphics.endFill();
}

function getStonePoints(stone, shape, offsetX = 0, offsetY = 0) {
  return shape.map(([x, y]) => [
    snap(stone.x + offsetX + x * stone.radiusX),
    snap(stone.y + offsetY + y * stone.radiusY)
  ]);
}

function drawPixelLine(
  graphics,
  start,
  end,
  color,
  alpha = 1,
  offsetX = 0,
  offsetY = 0,
  thickness = 1
) {
  let x = Math.round(start.x / PIXEL_SIZE) + offsetX;
  let y = Math.round(start.y / PIXEL_SIZE) + offsetY;
  const endX = Math.round(end.x / PIXEL_SIZE) + offsetX;
  const endY = Math.round(end.y / PIXEL_SIZE) + offsetY;
  const deltaX = Math.abs(endX - x);
  const deltaY = Math.abs(endY - y);
  const stepX = x < endX ? 1 : -1;
  const stepY = y < endY ? 1 : -1;
  let error = deltaX - deltaY;

  graphics.beginFill(color, alpha);
  while (true) {
    graphics.drawRect(
      x * PIXEL_SIZE,
      y * PIXEL_SIZE,
      thickness * PIXEL_SIZE,
      thickness * PIXEL_SIZE
    );
    if (x === endX && y === endY) {
      break;
    }

    const doubledError = error * 2;
    if (doubledError > -deltaY) {
      error -= deltaY;
      x += stepX;
    }
    if (doubledError < deltaX) {
      error += deltaX;
      y += stepY;
    }
  }
  graphics.endFill();
}

const STONE_SHAPE = [
  [-0.74, -0.24],
  [-0.92, -0.5],
  [-0.62, -0.82],
  [-0.2, -0.9],
  [0.2, -0.76],
  [0.62, -0.78],
  [0.9, -0.42],
  [0.96, 0.02],
  [0.76, 0.48],
  [0.38, 0.76],
  [-0.08, 0.84],
  [-0.56, 0.66],
  [-0.86, 0.34]
];

const STONE_SHADE = [
  [-0.86, 0.16],
  [-0.58, 0.34],
  [-0.18, 0.42],
  [0.2, 0.32],
  [0.62, 0.18],
  [0.96, 0.02],
  [0.76, 0.48],
  [0.38, 0.76],
  [-0.08, 0.84],
  [-0.56, 0.66],
  [-0.86, 0.34]
];

const STONE_HIGHLIGHT = [
  [-0.62, -0.66],
  [-0.2, -0.84],
  [0.18, -0.7],
  [-0.02, -0.4],
  [-0.46, -0.34]
];

export class GardenRenderer {
  constructor(app, state, callbacks) {
    this.app = app;
    this.state = state;
    this.callbacks = callbacks;
    this.gardenBounds = null;
    this.gardenLayer = null;
    this.gardenTexture = null;
    this.gardenTextureSprite = null;
    this.axisGraphic = null;
    this.timerStatusLabel = null;
    this.patternTexture = null;
    this.patternOperationLayer = null;
    this.patternEraseGraphic = null;
    this.patternRakeGraphic = null;

    this.app.stage.eventMode = "static";
    this.app.stage.on("pointerdown", (event) => {
      if (!this.gardenBounds || isTimerRunning(this.state)) {
        return;
      }

      const point = event.getLocalPosition(this.app.stage);
      if (
        point.x >= this.gardenBounds.x &&
        point.x <= this.gardenBounds.x + this.gardenBounds.width &&
        point.y >= this.gardenBounds.y &&
        point.y <= this.gardenBounds.y + this.gardenBounds.height
      ) {
        this.callbacks.onAxisSelected({
          x: (point.x - this.gardenBounds.x) / this.gardenBounds.width,
          y: (point.y - this.gardenBounds.y) / this.gardenBounds.height
        });
      }
    });
  }

  getCanvasPosition(position) {
    return {
      x: this.gardenBounds.x + position.x * this.gardenBounds.width,
      y: this.gardenBounds.y + position.y * this.gardenBounds.height
    };
  }

  renderPatternOperation(timer, fromProgress, toProgress) {
    if (
      !this.patternTexture ||
      !this.patternOperationLayer ||
      toProgress <= fromProgress
    ) {
      return;
    }

    const startAngle = -Math.PI / 2 + fromProgress * Math.PI * 2;
    const endAngle = -Math.PI / 2 + toProgress * Math.PI * 2;
    const position = this.getCanvasPosition(timer.axisPosition);
    const radius = snap(getTimerRadius(timer, this.gardenBounds));
    const subject = SUBJECTS[timer.subjectId] ?? SUBJECTS[DEFAULT_SUBJECT];

    this.drawPatternSector(
      this.patternEraseGraphic,
      position,
      radius,
      startAngle,
      endAngle
    );
    this.drawPatternRings(
      this.patternRakeGraphic,
      position,
      radius,
      startAngle,
      endAngle,
      subject.patternColor
    );
    this.app.renderer.render(this.patternOperationLayer, {
      renderTexture: this.patternTexture,
      clear: false
    });
  }

  renderTimerFrame() {
    const { timerState, axisPosition, startNotice } = this.state;
    if (isTimerRunning(this.state)) {
      const position = this.getCanvasPosition(timerState.axisPosition);
      const stickLength = getTimerRadius(timerState, this.gardenBounds);
      this.drawAxis(
        position,
        stickLength,
        timerState.progress,
        timerState.subjectId
      );
    } else if (axisPosition) {
      const position = this.getCanvasPosition(axisPosition);
      const stickLength = getAxisLength(
        position,
        this.state.durationMinutes,
        this.gardenBounds
      );
      this.drawAxis(position, stickLength, 0, this.state.selectedSubject);
    } else if (this.axisGraphic) {
      this.axisGraphic.clear();
    }

    if (this.timerStatusLabel) {
      if (timerState?.completed) {
        this.timerStatusLabel.text = "完了";
      } else if (isTimerRunning(this.state)) {
        this.timerStatusLabel.text = formatRemainingTime(timerState);
      } else {
        this.timerStatusLabel.text = startNotice;
      }
    }
    this.renderGardenTexture();
  }

  renderGardenTexture() {
    if (!this.gardenLayer || !this.gardenTexture) {
      return;
    }

    this.app.renderer.render(this.gardenLayer, {
      renderTexture: this.gardenTexture,
      clear: true
    });
  }

  draw() {
    this.app.renderer.resize(window.innerWidth, window.innerHeight);
    this.app.stage.removeChildren();
    if (this.patternTexture) {
      this.patternTexture.destroy(true);
      this.patternTexture = null;
    }
    if (this.patternOperationLayer) {
      this.patternOperationLayer.destroy({ children: true });
      this.patternOperationLayer = null;
    }
    if (this.gardenTexture) {
      this.gardenTexture.destroy(true);
      this.gardenTexture = null;
    }
    if (this.gardenLayer) {
      this.gardenLayer.destroy({ children: true });
      this.gardenLayer = null;
    }
    this.axisGraphic = null;
    this.timerStatusLabel = null;
    this.gardenTextureSprite = null;

    const width = this.app.renderer.screen.width;
    const height = this.app.renderer.screen.height;
    const margin = snap(Math.min(52, Math.max(20, width * 0.055)));
    const gardenWidth = Math.max(PIXEL_SIZE, snap(width - margin * 2));
    const controlsLayout = getControlsLayout(margin, gardenWidth);
    const top = snap(
      Math.max(
        Math.min(158, Math.max(136, height * 0.2)),
        controlsLayout.controlBottom + 10
      )
    );
    const bottom = snap(height - 46);

    this.gardenBounds = {
      x: margin,
      y: top,
      width: gardenWidth,
      height: Math.max(PIXEL_SIZE, bottom - top)
    };

    this.app.stage.hitArea = new PIXI.Rectangle(0, 0, width, height);
    const gardenMask = new PIXI.Graphics();
    gardenMask.beginFill(0xffffff);
    gardenMask.drawRect(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height
    );
    gardenMask.endFill();
    gardenMask.eventMode = "none";

    const gardenArtwork = new PIXI.Container();
    gardenArtwork.mask = gardenMask;
    gardenArtwork.eventMode = "none";
    this.gardenLayer = new PIXI.Container();
    this.gardenLayer.addChild(gardenMask, gardenArtwork);

    const gardenSurface = new PIXI.Graphics();
    gardenSurface.beginFill(palette.sandEdge);
    gardenSurface.drawRect(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height
    );
    gardenSurface.endFill();
    gardenSurface.beginFill(palette.sand);
    gardenSurface.drawRect(
      this.gardenBounds.x + PIXEL_SIZE,
      this.gardenBounds.y + PIXEL_SIZE,
      this.gardenBounds.width - PIXEL_SIZE * 2,
      this.gardenBounds.height - PIXEL_SIZE * 2
    );
    gardenSurface.endFill();
    gardenSurface.beginFill(palette.sandInset, 0.7);
    gardenSurface.drawRect(
      this.gardenBounds.x + PIXEL_SIZE * 2,
      this.gardenBounds.y + PIXEL_SIZE * 2,
      this.gardenBounds.width - PIXEL_SIZE * 4,
      PIXEL_SIZE
    );
    gardenSurface.drawRect(
      this.gardenBounds.x + PIXEL_SIZE * 2,
      this.gardenBounds.y + PIXEL_SIZE * 2,
      PIXEL_SIZE,
      this.gardenBounds.height - PIXEL_SIZE * 4
    );
    gardenSurface.endFill();

    const seedWidth = Math.max(PIXEL_SIZE, this.gardenBounds.width - 24);
    const seedHeight = Math.max(PIXEL_SIZE, this.gardenBounds.height - 24);
    let seed = 1640531527;
    const nextGrainValue = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const grainCount = Math.min(
      420,
      Math.max(
        140,
        Math.round((seedWidth * seedHeight) / (PIXEL_SIZE ** 2 * 150))
      )
    );

    for (let i = 0; i < grainCount; i += 1) {
      const x = snap(this.gardenBounds.x + 12 + nextGrainValue() * seedWidth);
      const y = snap(this.gardenBounds.y + 12 + nextGrainValue() * seedHeight);
      const color = palette.grain[
        Math.floor(nextGrainValue() * palette.grain.length)
      ];
      const grainWidth = nextGrainValue() < 0.16 ? PIXEL_SIZE * 2 : PIXEL_SIZE;
      gardenSurface.beginFill(color, 0.28 + nextGrainValue() * 0.18);
      gardenSurface.drawRect(x, y, grainWidth, PIXEL_SIZE);
      gardenSurface.endFill();
    }
    gardenArtwork.addChild(gardenSurface);

    const stones = this.getStoneDefinitions();
    this.rebuildPatternTexture(gardenArtwork, stones);
    this.drawStones(gardenArtwork, stones);

    this.axisGraphic = new PIXI.Graphics();
    gardenArtwork.addChild(this.axisGraphic);

    this.gardenTexture = PIXI.RenderTexture.create({
      width,
      height,
      resolution: 1 / PIXEL_SIZE
    });
    this.gardenTexture.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
    this.gardenTextureSprite = new PIXI.Sprite(this.gardenTexture);
    this.gardenTextureSprite.eventMode = "none";
    this.app.stage.addChild(this.gardenTextureSprite);

    const uiLayer = new PIXI.Container();
    this.app.stage.addChild(uiLayer);
    addText(uiLayer, "枯山水タイマー", margin, 27, {
      fontFamily: PIXEL_ART.fontFamily,
      fontSize: Math.min(24, Math.max(19, width * 0.052)),
      fontWeight: "500",
      fill: palette.ink
    });
    addText(
      uiLayer,
      "砂地をクリック / タップして回転軸を配置",
      margin,
      65,
      {
        fontFamily: PIXEL_ART.fontFamily,
        fontSize: Math.min(13, Math.max(11, width * 0.031)),
        fill: palette.secondaryInk
      }
    );
    this.timerStatusLabel = drawControls(
      uiLayer,
      margin,
      height,
      this.gardenBounds,
      this.state,
      this.callbacks
    );
    this.renderTimerFrame();
  }

  getStoneDefinitions() {
    const scale = Math.min(this.gardenBounds.width, this.gardenBounds.height);
    return [
      {
        x: snap(this.gardenBounds.x + this.gardenBounds.width * 0.32),
        y: snap(this.gardenBounds.y + this.gardenBounds.height * 0.39),
        radiusX: snap(scale * 0.055),
        radiusY: snap(scale * 0.037),
        color: palette.stone
      },
      {
        x: snap(this.gardenBounds.x + this.gardenBounds.width * 0.7),
        y: snap(this.gardenBounds.y + this.gardenBounds.height * 0.61),
        radiusX: snap(scale * 0.072),
        radiusY: snap(scale * 0.046),
        color: palette.stoneMid
      }
    ];
  }

  drawInitialRakeLines(graphics, stones) {
    const firstLineY = this.gardenBounds.y + LINE_SPACING;
    const lastLineY =
      this.gardenBounds.y + this.gardenBounds.height - LINE_SPACING;
    const lineCount = Math.max(
      1,
      Math.floor((lastLineY - firstLineY) / LINE_SPACING) + 1
    );
    const startX = this.gardenBounds.x + PIXEL_SIZE * 3;
    const endX = this.gardenBounds.x + this.gardenBounds.width - PIXEL_SIZE * 3;
    const sampleCount = Math.max(
      1,
      Math.floor((endX - startX) / PIXEL_SIZE)
    );

    for (let lane = 0; lane < lineCount; lane += 1) {
      const baseY = firstLineY + lane * LINE_SPACING;
      let previousY = null;
      graphics.beginFill(palette.flowLine, SAND_LINE_ALPHA);
      for (let sample = 0; sample <= sampleCount; sample += 1) {
        const progress = sample / sampleCount;
        const x = startX + sample * PIXEL_SIZE;
        let y =
          baseY +
          Math.sin(progress * Math.PI * 3.2 + lane * 0.36) * PIXEL_SIZE * 0.7 +
          Math.sin(progress * Math.PI * 1.15 - lane * 0.19) * PIXEL_SIZE * 0.4;

        for (const stone of stones) {
          const horizontalDistance = (x - stone.x) / (stone.radiusX * 2.5);
          const verticalDistance = (baseY - stone.y) / (stone.radiusY * 3);
          const influence = Math.exp(
            -(horizontalDistance ** 2) * 1.4 - (verticalDistance ** 2) * 0.8
          );
          const direction = baseY < stone.y ? -1 : 1;
          y += direction * (stone.radiusY + PIXEL_SIZE * 2) * influence;
        }

        y = Math.max(
          this.gardenBounds.y + PIXEL_SIZE * 2,
          Math.min(
            this.gardenBounds.y + this.gardenBounds.height - PIXEL_SIZE * 3,
            y
          )
        );
        const pixelY = snap(y);
        const fromY = previousY === null ? pixelY : Math.min(previousY, pixelY);
        const toY = previousY === null ? pixelY : Math.max(previousY, pixelY);
        for (let fillY = fromY; fillY <= toY; fillY += PIXEL_SIZE) {
          graphics.drawRect(snap(x), fillY, PIXEL_SIZE, PIXEL_SIZE);
        }
        previousY = pixelY;
      }
      graphics.endFill();
    }
  }

  drawStones(container, stones) {
    const graphics = new PIXI.Graphics();
    for (const stone of stones) {
      drawPixelPolygon(
        graphics,
        getStonePoints(stone, STONE_SHAPE, PIXEL_SIZE, PIXEL_SIZE),
        palette.stoneShadow,
        0.8
      );
      drawPixelPolygon(
        graphics,
        getStonePoints(stone, STONE_SHAPE),
        stone.color
      );
      drawPixelPolygon(
        graphics,
        getStonePoints(stone, STONE_SHADE),
        palette.stoneDark,
        0.72
      );
      drawPixelPolygon(
        graphics,
        getStonePoints(stone, STONE_HIGHLIGHT),
        palette.stoneLight
      );
    }
    container.addChild(graphics);
  }

  drawPatternSector(graphics, position, radius, startAngle, endAngle) {
    graphics.clear();
    const center = { x: snap(position.x), y: snap(position.y) };
    const pixelRadius = Math.max(PIXEL_SIZE, snap(radius));
    graphics.beginFill(0xffffff, 1);
    graphics.moveTo(center.x, center.y);
    graphics.lineTo(
      snap(center.x + Math.cos(startAngle) * pixelRadius),
      snap(center.y + Math.sin(startAngle) * pixelRadius)
    );
    graphics.arc(center.x, center.y, pixelRadius, startAngle, endAngle);
    graphics.lineTo(center.x, center.y);
    graphics.closePath();
    graphics.endFill();
  }

  drawPatternRings(graphics, position, radius, startAngle, endAngle, color) {
    graphics.clear();
    const center = { x: snap(position.x), y: snap(position.y) };
    for (
      let ringRadius = LINE_SPACING;
      ringRadius <= radius;
      ringRadius += LINE_SPACING
    ) {
      const sampleCount = Math.max(
        1,
        Math.ceil((Math.abs(endAngle - startAngle) * ringRadius) / PIXEL_SIZE)
      );
      graphics.lineStyle(PIXEL_SIZE, color, SAND_LINE_ALPHA);
      for (let sample = 0; sample <= sampleCount; sample += 1) {
        const angle =
          startAngle + ((endAngle - startAngle) * sample) / sampleCount;
        const x = snap(center.x + Math.cos(angle) * ringRadius);
        const y = snap(center.y + Math.sin(angle) * ringRadius);
        if (sample === 0) {
          graphics.moveTo(x, y);
        } else {
          graphics.lineTo(x, y);
        }
      }
    }
  }

  rebuildPatternTexture(gardenArtwork, stones) {
    this.patternTexture = PIXI.RenderTexture.create({
      width: this.app.renderer.screen.width,
      height: this.app.renderer.screen.height,
      resolution: 1 / PIXEL_SIZE
    });
    const patternSprite = new PIXI.Sprite(this.patternTexture);
    patternSprite.texture.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
    gardenArtwork.addChild(patternSprite);

    this.patternOperationLayer = new PIXI.Container();
    this.patternEraseGraphic = new PIXI.Graphics();
    this.patternEraseGraphic.blendMode = PIXI.BLEND_MODES.ERASE;
    this.patternRakeGraphic = new PIXI.Graphics();
    this.patternOperationLayer.addChild(
      this.patternEraseGraphic,
      this.patternRakeGraphic
    );

    const initialRake = new PIXI.Graphics();
    this.drawInitialRakeLines(initialRake, stones);
    this.app.renderer.render(initialRake, {
      renderTexture: this.patternTexture,
      clear: true
    });
    initialRake.destroy();

    for (const timer of this.state.timers) {
      timer.renderedProgress = 0;
      this.renderPatternOperation(timer, 0, timer.progress);
      timer.renderedProgress = timer.progress;
    }
  }

  drawAxis(
    position,
    stickLength,
    progress = 0,
    subjectId = DEFAULT_SUBJECT
  ) {
    const angle = progress * Math.PI * 2;
    const pivot = { x: snap(position.x), y: snap(position.y) };
    const snappedLength = snap(stickLength);
    const stickEnd = {
      x: snap(pivot.x + Math.sin(angle) * snappedLength),
      y: snap(pivot.y - Math.cos(angle) * snappedLength)
    };
    const stick = this.axisGraphic;
    stick.clear();

    const rodThickness = Math.max(
      1,
      Math.round(ROTATION_AXIS_STYLE.rodWidth / PIXEL_SIZE)
    );
    const subject = SUBJECTS[subjectId] ?? SUBJECTS[DEFAULT_SUBJECT];
    drawPixelLine(
      stick,
      pivot,
      stickEnd,
      subject.axisColor,
      ROTATION_AXIS_STYLE.opacity,
      0,
      0,
      rodThickness
    );

    const pivotSize = Math.max(
      1,
      Math.round(ROTATION_AXIS_STYLE.pivotSize / PIXEL_SIZE)
    );
    const centerX = Math.round(pivot.x / PIXEL_SIZE);
    const centerY = Math.round(pivot.y / PIXEL_SIZE);
    stick.beginFill(subject.axisColor, ROTATION_AXIS_STYLE.opacity);
    stick.drawRect(
      (centerX - Math.floor(pivotSize / 2)) * PIXEL_SIZE,
      (centerY - Math.floor(pivotSize / 2)) * PIXEL_SIZE,
      pivotSize * PIXEL_SIZE,
      pivotSize * PIXEL_SIZE
    );
    stick.endFill();
  }
}
