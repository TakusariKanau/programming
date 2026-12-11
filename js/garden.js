import { palette } from "./config.js";
import {
  formatRemainingTime,
  getAxisLength,
  getTimerRadius,
  isTimerRunning
} from "./timer.js";
import { addText, drawControls } from "./ui.js";

const PIXI = globalThis.PIXI;

export class GardenRenderer {
  constructor(app, state, callbacks) {
    this.app = app;
    this.state = state;
    this.callbacks = callbacks;
    this.gardenBounds = null;
    this.axisGraphic = null;
    this.timerStatusLabel = null;
    this.patternTexture = null;
    this.patternOperationLayer = null;
    this.patternEraseGraphic = null;
    this.patternRakeGraphic = null;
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
    const radius = getTimerRadius(timer, this.gardenBounds);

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
      endAngle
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
      this.drawAxis(position, stickLength, timerState.progress);
    } else if (axisPosition) {
      const position = this.getCanvasPosition(axisPosition);
      const stickLength = getAxisLength(
        position,
        this.state.durationMinutes,
        this.gardenBounds
      );
      this.drawAxis(position, stickLength, 0);
    } else if (this.axisGraphic) {
      this.axisGraphic.clear();
    }

    if (!this.timerStatusLabel) {
      return;
    }
    if (timerState?.completed) {
      this.timerStatusLabel.text = "完了";
    } else if (isTimerRunning(this.state)) {
      this.timerStatusLabel.text = formatRemainingTime(timerState);
    } else {
      this.timerStatusLabel.text = startNotice;
    }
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
    this.axisGraphic = null;
    this.timerStatusLabel = null;

    const width = this.app.renderer.screen.width;
    const height = this.app.renderer.screen.height;
    const margin = Math.min(52, Math.max(20, width * 0.055));
    const top = Math.min(158, Math.max(136, height * 0.2));
    const bottom = height - 46;

    this.gardenBounds = {
      x: margin,
      y: top,
      width: Math.max(1, width - margin * 2),
      height: Math.max(1, bottom - top)
    };

    addText(this.app.stage, "枯山水タイマー", margin, 27, {
      fontFamily: "sans-serif",
      fontSize: Math.min(24, Math.max(19, width * 0.052)),
      fontWeight: "500",
      fill: palette.ink
    });

    addText(
      this.app.stage,
      "砂地をクリック / タップして回転軸を配置",
      margin,
      65,
      {
        fontFamily: "sans-serif",
        fontSize: Math.min(13, Math.max(11, width * 0.031)),
        fill: palette.secondaryInk
      }
    );

    this.timerStatusLabel = drawControls(
      this.app.stage,
      margin,
      height,
      this.gardenBounds,
      this.state,
      this.callbacks
    );

    const garden = new PIXI.Graphics();
    garden.beginFill(palette.sand);
    garden.drawRoundedRect(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height,
      12
    );
    garden.endFill();
    garden.lineStyle(1, palette.sandEdge, 0.85);
    garden.drawRoundedRect(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height,
      12
    );
    garden.lineStyle(1, palette.sandInset, 0.75);
    garden.drawRoundedRect(
      this.gardenBounds.x + 5,
      this.gardenBounds.y + 5,
      Math.max(1, this.gardenBounds.width - 10),
      Math.max(1, this.gardenBounds.height - 10),
      9
    );

    const seedWidth = Math.max(1, this.gardenBounds.width - 24);
    const seedHeight = Math.max(1, this.gardenBounds.height - 24);
    let seed = 1640531527;
    const nextGrainValue = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const grainCount = Math.min(
      520,
      Math.max(190, Math.round((seedWidth * seedHeight) / 1700))
    );

    for (let i = 0; i < grainCount; i += 1) {
      const x = this.gardenBounds.x + 12 + nextGrainValue() * seedWidth;
      const y = this.gardenBounds.y + 12 + nextGrainValue() * seedHeight;
      const radius = 0.55 + nextGrainValue() * 0.7;
      const color = palette.grain[
        Math.floor(nextGrainValue() * palette.grain.length)
      ];
      garden.beginFill(color, 0.16 + nextGrainValue() * 0.17);
      garden.drawCircle(x, y, radius);
      garden.endFill();
    }

    const grainStrokeCount = Math.round(grainCount * 0.14);
    for (let i = 0; i < grainStrokeCount; i += 1) {
      const x = this.gardenBounds.x + 12 + nextGrainValue() * seedWidth;
      const y = this.gardenBounds.y + 12 + nextGrainValue() * seedHeight;
      const length = 1 + nextGrainValue() * 2;
      const angle = (nextGrainValue() - 0.5) * 0.45;
      garden.lineStyle(0.7, palette.grain[i % palette.grain.length], 0.16);
      garden.moveTo(x, y);
      garden.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    }

    this.app.stage.addChild(garden);
    const gardenMask = new PIXI.Graphics();
    gardenMask.beginFill(0xffffff);
    gardenMask.drawRoundedRect(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height,
      12
    );
    gardenMask.endFill();
    gardenMask.eventMode = "none";
    this.app.stage.addChild(gardenMask);
    const gardenArtwork = new PIXI.Container();
    gardenArtwork.mask = gardenMask;
    gardenArtwork.eventMode = "none";
    this.app.stage.addChild(gardenArtwork);

    const hitArea = new PIXI.Rectangle(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height
    );
    this.app.stage.eventMode = "static";
    this.app.stage.hitArea = new PIXI.Rectangle(0, 0, width, height);
    garden.eventMode = "static";
    garden.hitArea = hitArea;
    garden.cursor = isTimerRunning(this.state) ? "default" : "crosshair";
    garden.on("pointerdown", (event) => {
      if (isTimerRunning(this.state)) {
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

    const stones = this.getStoneDefinitions();
    this.rebuildPatternTexture(gardenArtwork, stones);
    this.drawStones(gardenArtwork, stones);

    this.axisGraphic = new PIXI.Graphics();
    gardenArtwork.addChild(this.axisGraphic);
    this.renderTimerFrame();
  }

  getStoneDefinitions() {
    const scale = Math.min(this.gardenBounds.width, this.gardenBounds.height);
    return [
      {
        x: this.gardenBounds.x + this.gardenBounds.width * 0.32,
        y: this.gardenBounds.y + this.gardenBounds.height * 0.39,
        radiusX: scale * 0.055,
        radiusY: scale * 0.037,
        color: 0x888a80
      },
      {
        x: this.gardenBounds.x + this.gardenBounds.width * 0.7,
        y: this.gardenBounds.y + this.gardenBounds.height * 0.61,
        radiusX: scale * 0.072,
        radiusY: scale * 0.046,
        color: 0x777a72
      }
    ];
  }

  drawInitialRakeLines(graphics, stones) {
    const lineCount = Math.max(
      8,
      Math.floor((this.gardenBounds.height - 32) / 16)
    );
    const lineSpacing = (this.gardenBounds.height - 32) / (lineCount - 1);
    const startX = this.gardenBounds.x + 12;
    const endX = this.gardenBounds.x + this.gardenBounds.width - 12;
    const sampleCount = 96;

    graphics.lineStyle(1, palette.flowLine, 0.62);
    for (let lane = 0; lane < lineCount; lane += 1) {
      const baseY = this.gardenBounds.y + 16 + lane * lineSpacing;
      for (let sample = 0; sample <= sampleCount; sample += 1) {
        const progress = sample / sampleCount;
        const x = startX + (endX - startX) * progress;
        let y =
          baseY +
          Math.sin(progress * Math.PI * 3.2 + lane * 0.36) * 2.4 +
          Math.sin(progress * Math.PI * 1.15 - lane * 0.19) * 1.3;

        for (const stone of stones) {
          const horizontalDistance = (x - stone.x) / (stone.radiusX * 2.5);
          const verticalDistance = (baseY - stone.y) / (stone.radiusY * 3);
          const influence = Math.exp(
            -(horizontalDistance ** 2) * 1.4 - (verticalDistance ** 2) * 0.8
          );
          const direction = baseY < stone.y ? -1 : 1;
          y += direction * (stone.radiusY + 5) * influence;
        }

        y = Math.max(
          this.gardenBounds.y + 9,
          Math.min(this.gardenBounds.y + this.gardenBounds.height - 9, y)
        );
        if (sample === 0) {
          graphics.moveTo(x, y);
        } else {
          graphics.lineTo(x, y);
        }
      }
    }
  }

  traceStoneShape(graphics, stone, offsetX = 0, offsetY = 0) {
    const x = stone.x + offsetX;
    const y = stone.y + offsetY;
    const rx = stone.radiusX;
    const ry = stone.radiusY;
    graphics.moveTo(x - rx * 0.9, y + ry * 0.08);
    graphics.bezierCurveTo(
      x - rx * 1.02, y - ry * 0.48,
      x - rx * 0.35, y - ry * 1.02,
      x + rx * 0.12, y - ry * 0.82
    );
    graphics.bezierCurveTo(
      x + rx * 0.76, y - ry * 0.96,
      x + rx * 1.05, y - ry * 0.28,
      x + rx * 0.84, y + ry * 0.34
    );
    graphics.bezierCurveTo(
      x + rx * 0.54, y + ry * 0.92,
      x - rx * 0.18, y + ry * 0.86,
      x - rx * 0.68, y + ry * 0.56
    );
    graphics.bezierCurveTo(
      x - rx * 0.94, y + ry * 0.42,
      x - rx * 1.02, y + ry * 0.24,
      x - rx * 0.9, y + ry * 0.08
    );
    graphics.closePath();
  }

  drawStones(container, stones) {
    const graphics = new PIXI.Graphics();
    for (const stone of stones) {
      graphics.beginFill(palette.stoneShadow, 0.32);
      graphics.drawEllipse(
        stone.x + 2,
        stone.y + 3,
        stone.radiusX * 1.02,
        stone.radiusY * 0.92
      );
      graphics.endFill();

      graphics.lineStyle(1.2, palette.stoneDark, 0.72);
      graphics.beginFill(stone.color, 1);
      this.traceStoneShape(graphics, stone);
      graphics.endFill();

      graphics.lineStyle(1.5, palette.stoneLight, 0.6);
      graphics.moveTo(
        stone.x - stone.radiusX * 0.5,
        stone.y - stone.radiusY * 0.2
      );
      graphics.bezierCurveTo(
        stone.x - stone.radiusX * 0.24,
        stone.y - stone.radiusY * 0.72,
        stone.x + stone.radiusX * 0.27,
        stone.y - stone.radiusY * 0.7,
        stone.x + stone.radiusX * 0.58,
        stone.y - stone.radiusY * 0.43
      );
    }
    container.addChild(graphics);
  }

  drawPatternSector(graphics, position, radius, startAngle, endAngle) {
    graphics.clear();
    graphics.beginFill(0xffffff, 1);
    graphics.moveTo(position.x, position.y);
    graphics.lineTo(
      position.x + Math.cos(startAngle) * radius,
      position.y + Math.sin(startAngle) * radius
    );
    graphics.arc(position.x, position.y, radius, startAngle, endAngle);
    graphics.lineTo(position.x, position.y);
    graphics.closePath();
    graphics.endFill();
  }

  drawPatternRings(graphics, position, radius, startAngle, endAngle) {
    graphics.clear();
    const ringCount = 8;
    for (let i = 0; i < ringCount; i += 1) {
      const ringRadius = radius * (0.28 + (i / (ringCount - 1)) * 0.66);
      graphics.lineStyle(
        i % 2 === 0 ? 1.2 : 0.8,
        i % 2 === 0 ? palette.sandEdge : palette.sandInset,
        i % 2 === 0 ? 0.78 : 0.9
      );
      graphics.moveTo(
        position.x + Math.cos(startAngle) * ringRadius,
        position.y + Math.sin(startAngle) * ringRadius
      );
      graphics.arc(
        position.x,
        position.y,
        ringRadius,
        startAngle,
        endAngle
      );
    }
  }

  rebuildPatternTexture(gardenArtwork, stones) {
    this.patternTexture = PIXI.RenderTexture.create({
      width: this.app.renderer.screen.width,
      height: this.app.renderer.screen.height,
      resolution: this.app.renderer.resolution
    });
    const patternSprite = new PIXI.Sprite(this.patternTexture);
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

  drawAxis(position, stickLength, progress = 0) {
    const angle = progress * Math.PI * 2;
    const stickEnd = {
      x: position.x + Math.sin(angle) * stickLength,
      y: position.y - Math.cos(angle) * stickLength
    };
    const stick = this.axisGraphic;
    stick.clear();

    stick.lineStyle(5, palette.rodHighlight, 0.35);
    stick.moveTo(position.x + 1.5, position.y + 2);
    stick.lineTo(stickEnd.x + 1.5, stickEnd.y + 2);
    stick.lineStyle(3, palette.rod, 0.9);
    stick.moveTo(position.x, position.y);
    stick.lineTo(stickEnd.x, stickEnd.y);

    stick.beginFill(palette.pivotHighlight);
    stick.drawCircle(position.x, position.y, 7);
    stick.endFill();
    stick.lineStyle(1.5, palette.pivot, 0.95);
    stick.drawCircle(position.x, position.y, 7);
    stick.beginFill(palette.pivot);
    stick.drawCircle(position.x, position.y, 2.4);
    stick.endFill();
  }
}
