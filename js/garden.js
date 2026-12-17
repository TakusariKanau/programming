import {
  palette,
  PIXEL_ART,
  DEFAULT_SUBJECT,
  PATTERN_CONFIG,
  GARDEN_CONFIG,
  ROTATION_AXIS_STYLE,
  SAND_LINE_ALPHA,
  SAND_LINE_SPACING,
  SAND_LINE_WIDTH,
  SUBJECTS,
  OBJECT_TYPES,
  RAKE_TOOTH_OFFSETS
} from "./config.js";
import {
  formatRemainingTime,
  getPatternScale,
  getPatternScaleForDuration,
  isTimerRunning
} from "./timer.js";
import {
  addText,
  drawControls,
  drawDecorationToolbar,
  getControlsLayout
} from "./ui.js";

const PIXI = globalThis.PIXI;
const PIXEL_SIZE = PIXEL_ART.pixelSize;
const LINE_SPACING = Math.max(PIXEL_SIZE, snap(SAND_LINE_SPACING));
const LINE_WIDTH = Math.max(PIXEL_SIZE, snap(SAND_LINE_WIDTH));

function snap(value) {
  return Math.round(value / PIXEL_SIZE) * PIXEL_SIZE;
}

function getSmoothNoise(noise, progress, closed) {
  const scaled = progress * (closed ? noise.length : noise.length - 1);
  const rawIndex = Math.floor(scaled);
  const index = closed
    ? rawIndex % noise.length
    : Math.min(rawIndex, noise.length - 2);
  const fraction = scaled - rawIndex;
  const eased = fraction * fraction * (3 - 2 * fraction);
  const first = noise[index % noise.length];
  const second = noise[
    closed ? (index + 1) % noise.length : Math.min(index + 1, noise.length - 1)
  ];
  return first + (second - first) * eased;
}

function isClosedPattern(type) {
  return [
    "distortedCircle",
    "loop",
    "star",
    "flower",
    "leaf",
    "geometry"
  ].includes(type);
}

function createCenterline(parameters, origin, scale) {
  const closed = isClosedPattern(parameters.type);
  const sampleCount = PATTERN_CONFIG.sampleCount;
  const pointCount = closed ? sampleCount : sampleCount + 1;
  const cosine = Math.cos(parameters.direction);
  const sine = Math.sin(parameters.direction);
  const points = [];

  for (let index = 0; index < pointCount; index += 1) {
    const progress = index / sampleCount;
    const angle = progress * Math.PI * 2;
    const noise = getSmoothNoise(parameters.noise, progress, closed);
    let x = 0;
    let y = 0;

    switch (parameters.type) {
      case "distortedCircle": {
        const radius =
          0.36 *
            parameters.length *
            (1 +
              parameters.curvature * Math.cos(angle) +
              parameters.amplitude * Math.sin(angle * 3 + parameters.phase));
        x = Math.cos(angle) * radius;
        y = Math.sin(angle) * radius;
        break;
      }
      case "arc":
        x = (progress - 0.5) * 0.82 * parameters.length;
        y =
          parameters.curvature * x * x +
          parameters.amplitude *
            Math.sin(progress * Math.PI * 1.1 + parameters.phase);
        break;
      case "flow": {
        const across = progress - 0.5;
        x = across * parameters.length * 1.25;
        y =
          parameters.curvature * across * across * 0.7 +
          parameters.amplitude *
            Math.sin(progress * Math.PI * 1.4 + parameters.phase);
        break;
      }
      case "serpentine":
        x = (progress - 0.5) * parameters.length;
        y =
          parameters.amplitude *
            Math.sin(progress * Math.PI * 2 * parameters.frequency + parameters.phase);
        break;
      case "spiral": {
        const radius = (0.035 + progress * 0.32) * parameters.length;
        const spiralAngle =
          parameters.phase + progress * Math.PI * 2 * parameters.turns;
        x = Math.cos(spiralAngle) * radius;
        y = Math.sin(spiralAngle) * radius;
        break;
      }
      case "wave":
        x = (progress - 0.5) * parameters.length;
        y =
          parameters.amplitude *
            (Math.sin(progress * Math.PI * 2 * parameters.frequency + parameters.phase) * 0.68 +
              Math.sin(progress * Math.PI * 4 * parameters.frequency + parameters.phase) * 0.22) +
          noise * 0.08;
        break;
      case "loop":
        x = Math.cos(angle) * 0.38 * parameters.length;
        y =
          Math.sin(angle) * 0.24 * parameters.length +
          noise * 0.025;
        break;
      case "star": {
        const radius =
          (0.3 + 0.11 * Math.cos(angle * 5)) * parameters.length +
          noise * 0.015;
        x = Math.cos(angle) * radius;
        y = Math.sin(angle) * radius;
        break;
      }
      case "flower": {
        const radius =
          (0.23 + 0.1 * Math.cos(angle * parameters.petals)) *
            parameters.length +
          noise * 0.012;
        x = Math.cos(angle) * radius;
        y = Math.sin(angle) * radius;
        break;
      }
      case "leaf":
        x =
          Math.cos(angle) * 0.36 * parameters.length;
        y =
          Math.sin(angle) *
            0.28 *
            parameters.length *
            (0.48 + 0.52 * Math.abs(Math.cos(angle))) +
          noise * 0.008;
        break;
      case "geometry": {
        const radius =
          (0.31 + 0.055 * Math.cos(angle * 4)) * parameters.length;
        x = Math.cos(angle) * radius;
        y = Math.sin(angle) * radius;
        break;
      }
      default:
        x = (progress - 0.5) * parameters.length;
        y = noise * 0.08;
    }

    points.push({
      x: origin.x + (x * cosine - y * sine) * scale,
      y: origin.y + (x * sine + y * cosine) * scale
    });
  }

  return points;
}

export function createOffsetPath(points, distance, closed) {
  return points.map((point, index) => {
    const previousIndex =
      index === 0 ? (closed ? points.length - 1 : 0) : index - 1;
    const nextIndex =
      index === points.length - 1
        ? (closed ? 0 : points.length - 1)
        : index + 1;
    const tangentX = points[nextIndex].x - points[previousIndex].x;
    const tangentY = points[nextIndex].y - points[previousIndex].y;
    const length = Math.hypot(tangentX, tangentY) || 1;
    const normalX = -tangentY / length;
    const normalY = tangentX / length;
    return {
      x: point.x + normalX * distance,
      y: point.y + normalY * distance
    };
  });
}

function pointAtProgress(points, progress, closed) {
  const segmentCount = closed ? points.length : points.length - 1;
  const position = Math.min(1, Math.max(0, progress)) * segmentCount;
  const index = Math.min(Math.floor(position), segmentCount - 1);
  const fraction = position - index;
  const first = points[index];
  const second = points[(index + 1) % points.length];
  return {
    x: first.x + (second.x - first.x) * fraction,
    y: first.y + (second.y - first.y) * fraction
  };
}

function getPathSegment(points, fromProgress, toProgress, closed) {
  if (toProgress <= fromProgress || points.length < 2) {
    return [];
  }

  const segmentCount = closed ? points.length : points.length - 1;
  const start = fromProgress * segmentCount;
  const end = toProgress * segmentCount;
  const segment = [pointAtProgress(points, fromProgress, closed)];
  for (
    let vertex = Math.floor(start) + 1;
    vertex < end;
    vertex += 1
  ) {
    segment.push(points[vertex % points.length]);
  }
  segment.push(pointAtProgress(points, toProgress, closed));
  return segment;
}

function drawPolyline(graphics, points, width, color, alpha) {
  if (points.length < 2) {
    return;
  }
  graphics.lineStyle(width, color, alpha);
  graphics.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    graphics.lineTo(points[index].x, points[index].y);
  }
}

function drawPixelPolygon(graphics, points, color, alpha = 1) {
  graphics.beginFill(color, alpha);
  graphics.drawPolygon(points.flat());
  graphics.endFill();
}

function drawSmoothStone(graphics, stone) {
  const { x, y, radiusX, radiusY, color } = stone;
  graphics.beginFill(palette.stoneShadow, 0.35);
  graphics.drawEllipse(x + radiusX * 0.08, y + radiusY * 0.16, radiusX * 1.02, radiusY * 0.82);
  graphics.endFill();

  graphics.beginFill(color);
  graphics.drawEllipse(x, y, radiusX, radiusY);
  graphics.endFill();

  graphics.beginFill(palette.stoneMid, 0.34);
  graphics.drawEllipse(
    x - radiusX * 0.18,
    y - radiusY * 0.18,
    radiusX * 0.72,
    radiusY * 0.58
  );
  graphics.endFill();

  graphics.beginFill(palette.stoneLight, 0.48);
  graphics.drawEllipse(
    x - radiusX * 0.25,
    y - radiusY * 0.38,
    radiusX * 0.42,
    radiusY * 0.18
  );
  graphics.endFill();
}

function getStonePoints(stone, shape, offsetX = 0, offsetY = 0) {
  return shape.map(([x, y]) => [
    stone.x + offsetX + x * stone.radiusX,
    stone.y + offsetY + y * stone.radiusY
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
  graphics.lineStyle(
    Math.max(1, thickness * PIXEL_SIZE),
    color,
    alpha,
    0.5,
    true
  );
  graphics.moveTo(start.x + offsetX, start.y + offsetY);
  graphics.lineTo(end.x + offsetX, end.y + offsetY);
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
    this.patternGeometryCache = new WeakMap();
    this.draggedDecorationId = null;
    this.selectedDecorationId = null;

    this.app.stage.eventMode = "static";
    this.app.stage.on("pointerdown", (event) => {
      if (!this.gardenBounds || isTimerRunning(this.state)) {
        return;
      }

      const point = event.getLocalPosition(this.app.stage);
      if (!this.isInsideGarden(point)) {
        return;
      }

      const hitDecoration = this.getDecorationAtPoint(point);
      if (hitDecoration) {
        this.draggedDecorationId = hitDecoration.id;
        this.selectedDecorationId = hitDecoration.id;
        this.callbacks.onDecorationSelected(hitDecoration.id);
        return;
      }

      if (this.state.decorationSelection) {
        this.callbacks.onDecorationPlaced({
          x: (point.x - this.gardenBounds.x) / this.gardenBounds.width,
          y: (point.y - this.gardenBounds.y) / this.gardenBounds.height
        });
        return;
      }

      this.callbacks.onAxisSelected({
        x: (point.x - this.gardenBounds.x) / this.gardenBounds.width,
        y: (point.y - this.gardenBounds.y) / this.gardenBounds.height
      });
    });
    this.app.stage.on("pointermove", (event) => {
      if (!this.draggedDecorationId || !this.gardenBounds) {
        return;
      }
      const point = event.getLocalPosition(this.app.stage);
      if (!this.isInsideGarden(point)) {
        return;
      }
      this.callbacks.onDecorationMoved(
        this.draggedDecorationId,
        {
          x: (point.x - this.gardenBounds.x) / this.gardenBounds.width,
          y: (point.y - this.gardenBounds.y) / this.gardenBounds.height
        }
      );
    });
    this.app.stage.on("pointerup", () => {
      if (this.draggedDecorationId) {
        this.draggedDecorationId = null;
        this.callbacks.onDecorationDragEnd();
      }
    });
    this.app.stage.on("pointerupoutside", () => {
      this.draggedDecorationId = null;
    });
  }

  getCanvasPosition(position) {
    return {
      x: this.gardenBounds.x + position.x * this.gardenBounds.width,
      y: this.gardenBounds.y + position.y * this.gardenBounds.height
    };
  }

  isInsideGarden(point) {
    return (
      point.x >= this.gardenBounds.x &&
      point.x <= this.gardenBounds.x + this.gardenBounds.width &&
      point.y >= this.gardenBounds.y &&
      point.y <= this.gardenBounds.y + this.gardenBounds.height
    );
  }

  getDecorationAtPoint(point) {
    const scale = Math.min(
      this.gardenBounds.width,
      this.gardenBounds.height
    );
    for (let index = this.state.decorations.length - 1; index >= 0; index -= 1) {
      const decoration = this.state.decorations[index];
      const position = this.getCanvasPosition({
        x: decoration.x,
        y: decoration.y
      });
      const radius = scale * 0.055 * decoration.size;
      if (Math.hypot(point.x - position.x, point.y - position.y) <= radius) {
        return decoration;
      }
    }
    return null;
  }

  getPatternGeometry(timer) {
    if (!timer.patternParameters) {
      return null;
    }

    const cached = this.patternGeometryCache.get(timer);
    if (
      cached &&
      cached.width === this.gardenBounds.width &&
      cached.height === this.gardenBounds.height
    ) {
      return cached;
    }

    const parameters = timer.patternParameters;
    const closed = isClosedPattern(parameters.type);
    const centerline = createCenterline(
      parameters,
      this.getCanvasPosition(timer.axisPosition),
      getPatternScale(timer, this.gardenBounds)
    );
    const totalWidth = (PATTERN_CONFIG.rakeToothCount - 1) * LINE_SPACING;
    const lines = RAKE_TOOTH_OFFSETS.map((toothOffset) => {
      const offset = toothOffset * LINE_SPACING;
      return createOffsetPath(centerline, offset, closed);
    });
    const geometry = {
      centerline,
      lines,
      closed,
      totalWidth,
      width: this.gardenBounds.width,
      height: this.gardenBounds.height
    };
    this.patternGeometryCache.set(timer, geometry);
    return geometry;
  }

  getPathTangent(points, progress, closed) {
    const before = pointAtProgress(points, Math.max(0, progress - 0.005), closed);
    const after = pointAtProgress(points, Math.min(1, progress + 0.005), closed);
    const x = after.x - before.x;
    const y = after.y - before.y;
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  renderPatternOperation(timer, fromProgress, toProgress) {
    if (
      !this.patternTexture ||
      !this.patternOperationLayer ||
      toProgress <= fromProgress
    ) {
      return;
    }

    const geometry = this.getPatternGeometry(timer);
    if (!geometry) {
      return;
    }
    const subject = SUBJECTS[timer.subjectId] ?? SUBJECTS[DEFAULT_SUBJECT];
    const centerSegment = getPathSegment(
      geometry.centerline,
      fromProgress,
      toProgress,
      geometry.closed
    );
    this.patternEraseGraphic.clear();
    this.patternEraseGraphic.lineStyle(
      Math.max(LINE_WIDTH, geometry.totalWidth + LINE_SPACING),
      0xffffff,
      1
    );
    this.patternEraseGraphic.moveTo(
      snap(centerSegment[0].x),
      snap(centerSegment[0].y)
    );
    for (let index = 1; index < centerSegment.length; index += 1) {
      this.patternEraseGraphic.lineTo(
        snap(centerSegment[index].x),
        snap(centerSegment[index].y)
      );
    }

    this.patternRakeGraphic.clear();
    for (const line of geometry.lines) {
      drawPolyline(
        this.patternRakeGraphic,
        getPathSegment(line, fromProgress, toProgress, geometry.closed),
        LINE_WIDTH,
        subject.patternColor,
        SAND_LINE_ALPHA
      );
    }
    this.app.renderer.render(this.patternOperationLayer, {
      renderTexture: this.patternTexture,
      clear: false
    });
  }

  renderTimerFrame() {
    const { timerState, axisPosition, startNotice } = this.state;
    if (isTimerRunning(this.state)) {
      const geometry = this.getPatternGeometry(timerState);
      if (geometry) {
        const position = pointAtProgress(
          geometry.centerline,
          timerState.progress,
          geometry.closed
        );
        this.drawRakeTool(
          position,
          this.getPathTangent(
            geometry.centerline,
            timerState.progress,
            geometry.closed
          ),
          geometry.totalWidth + LINE_SPACING,
          timerState.subjectId
        );
      }
    } else if (axisPosition) {
      const position = this.getCanvasPosition(axisPosition);
      const previewLength = getPatternScaleForDuration(
        this.state.durationMinutes,
        this.gardenBounds
      );
      this.drawRakeTool(
        position,
        { x: 1, y: 0 },
        Math.min(24, previewLength * 0.25),
        this.state.selectedSubject
      );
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
    this.patternGeometryCache = new WeakMap();

    const width = this.app.renderer.screen.width;
    const height = this.app.renderer.screen.height;
    const margin = Math.min(18, width * 0.03);
    const gardenWidth = Math.max(PIXEL_SIZE, width - margin * 2);
    const top = Math.round(height * 0.28);
    const bottom = Math.round(height - 86);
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

    const landscape = new PIXI.Graphics();
    landscape.beginFill(GARDEN_CONFIG.sky);
    landscape.drawRect(0, 0, width, height);
    landscape.endFill();

    const cloudY = 72;
    landscape.beginFill(0xffffff, 0.78);
    landscape.drawEllipse(width * 0.22, cloudY, 42, 10);
    landscape.drawEllipse(width * 0.29, cloudY - 5, 32, 12);
    landscape.drawEllipse(width * 0.74, cloudY - 18, 48, 11);
    landscape.drawEllipse(width * 0.82, cloudY - 20, 30, 10);
    landscape.endFill();

    landscape.beginFill(GARDEN_CONFIG.mountainFar);
    landscape.drawPolygon([
      0, top - 75,
      width * 0.18, top - 145,
      width * 0.34, top - 78,
      width * 0.52, top - 160,
      width * 0.72, top - 82,
      width, top - 150,
      width, top + 20,
      0, top + 20
    ]);
    landscape.endFill();

    landscape.beginFill(GARDEN_CONFIG.mountainNear);
    landscape.drawPolygon([
      0, top - 18,
      width * 0.13, top - 82,
      width * 0.28, top - 22,
      width * 0.43, top - 92,
      width * 0.58, top - 26,
      width * 0.78, top - 86,
      width, top - 24,
      width, top + 50,
      0, top + 50
    ]);
    landscape.endFill();

    landscape.beginFill(0x86a66f);
    landscape.drawRect(0, top - 34, width, this.gardenBounds.y - (top - 34) + 34);
    landscape.endFill();

    const wallY = top - 18;
    landscape.beginFill(GARDEN_CONFIG.wall);
    landscape.drawRect(width * 0.56, wallY - 8, width * 0.39, 34);
    landscape.endFill();
    landscape.lineStyle(3, GARDEN_CONFIG.woodDark);
    landscape.moveTo(width * 0.58, wallY + 26).lineTo(width * 0.94, wallY + 26);

    const templeX = width * 0.62;
    const templeY = wallY - 54;
    landscape.beginFill(GARDEN_CONFIG.wood);
    landscape.drawRect(templeX + 12, templeY + 42, 104, 42);
    landscape.endFill();
    landscape.beginFill(GARDEN_CONFIG.roof);
    landscape.drawPolygon([
      templeX - 10, templeY + 38,
      templeX + 64, templeY,
      templeX + 138, templeY + 38
    ]);
    landscape.endFill();
    landscape.beginFill(GARDEN_CONFIG.woodDark);
    for (let i = 0; i < 3; i += 1) {
      landscape.drawRect(templeX + 26 + i * 34, templeY + 46, 5, 34);
    }
    landscape.endFill();
    landscape.beginFill(GARDEN_CONFIG.woodDark);
    landscape.drawRect(templeX + 18, templeY + 82, 92, 7);
    landscape.endFill();

    landscape.beginFill(GARDEN_CONFIG.pineDark);
    landscape.drawEllipse(width * 0.18, wallY - 20, 38, 18);
    landscape.beginFill(GARDEN_CONFIG.pine);
    landscape.drawEllipse(width * 0.15, wallY - 38, 28, 12);
    landscape.drawEllipse(width * 0.21, wallY - 50, 24, 11);
    landscape.endFill();
    landscape.lineStyle(7, GARDEN_CONFIG.woodDark);
    landscape.moveTo(width * 0.18, wallY - 26).lineTo(width * 0.18, wallY + 24);

    this.gardenLayer.addChildAt(landscape, 0);

    const gardenSurface = new PIXI.Graphics();
    gardenSurface.beginFill(GARDEN_CONFIG.woodDark);
    gardenSurface.drawRoundedRect(
      this.gardenBounds.x,
      this.gardenBounds.y,
      this.gardenBounds.width,
      this.gardenBounds.height,
      18
    );
    gardenSurface.endFill();
    gardenSurface.beginFill(GARDEN_CONFIG.sand);
    gardenSurface.drawRoundedRect(
      this.gardenBounds.x + 3,
      this.gardenBounds.y + 3,
      this.gardenBounds.width - 6,
      this.gardenBounds.height - 6,
      15
    );
    gardenSurface.endFill();
    const sandGlow = new PIXI.Graphics();
    sandGlow.beginFill(palette.sandInset, 0.16);
    sandGlow.drawEllipse(
      this.gardenBounds.x + this.gardenBounds.width * 0.42,
      this.gardenBounds.y + this.gardenBounds.height * 0.38,
      this.gardenBounds.width * 0.38,
      this.gardenBounds.height * 0.45
    );
    sandGlow.endFill();
    gardenArtwork.addChild(sandGlow);

    gardenArtwork.addChild(gardenSurface);

    this.rebuildPatternTexture(gardenArtwork);
    this.axisGraphic = new PIXI.Graphics();
    gardenArtwork.addChild(this.axisGraphic);
    this.drawDecorations(gardenArtwork);

    this.gardenTexture = PIXI.RenderTexture.create({
      width,
      height,
      resolution: 1
    });
    this.gardenTexture.baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
    this.gardenTextureSprite = new PIXI.Sprite(this.gardenTexture);
    this.gardenTextureSprite.eventMode = "none";
    this.app.stage.addChild(this.gardenTextureSprite);
    if (this.state.readOnly) return this.renderGardenTexture();
    this.renderTimerFrame();
  }

  drawInitialRakeLines(graphics) {
    const startX = this.gardenBounds.x + PIXEL_SIZE * 3;
    const endX = this.gardenBounds.x + this.gardenBounds.width - PIXEL_SIZE * 3;
    const sampleCount = Math.max(
      1,
      Math.floor((endX - startX) / PIXEL_SIZE)
    );
    const groupSpacing = LINE_SPACING * 4;
    const firstBaseY =
      this.gardenBounds.y + groupSpacing + LINE_SPACING * 1.5;
    const lastBaseY =
      this.gardenBounds.y + this.gardenBounds.height - groupSpacing;
    const baseLines = [];
    for (
      let baseY = firstBaseY;
      baseY <= lastBaseY;
      baseY += groupSpacing
    ) {
      const points = [];
      for (let sample = 0; sample <= sampleCount; sample += 1) {
        const progress = sample / sampleCount;
        const x = startX + sample * PIXEL_SIZE;
        const y =
          baseY +
          Math.sin(progress * Math.PI * 3.2 + baseY * 0.008) * PIXEL_SIZE * 0.7 +
          Math.sin(progress * Math.PI * 1.15) * PIXEL_SIZE * 0.4;
        points.push({ x, y });
      }
      baseLines.push(points);
    }

    for (const baseLine of baseLines) {
      for (const toothOffset of RAKE_TOOTH_OFFSETS) {
        const offsetPoints = createOffsetPath(
          baseLine,
          toothOffset * LINE_SPACING,
          false
        );
        graphics.lineStyle(LINE_WIDTH, GARDEN_CONFIG.initialSandLine, SAND_LINE_ALPHA);
        graphics.moveTo(offsetPoints[0].x, offsetPoints[0].y);
        for (const point of offsetPoints) {
          const y = Math.max(
            this.gardenBounds.y + PIXEL_SIZE * 2,
            Math.min(
              this.gardenBounds.y +
                this.gardenBounds.height -
                PIXEL_SIZE * 3,
              point.y
            )
          );
          graphics.lineTo(point.x, y);
        }
      }
    }
  }

  drawDecorations(container) {
    const graphics = new PIXI.Graphics();
    const scale = Math.min(
      this.gardenBounds.width,
      this.gardenBounds.height
    );
    for (const decoration of this.state.decorations ?? []) {
      const position = this.getCanvasPosition({
        x: decoration.x,
        y: decoration.y
      });
      const baseSize = scale * 0.055 * decoration.size;
      if (decoration.type === "stone") {
        const stone = {
          x: position.x,
          y: position.y,
          radiusX: baseSize,
          radiusY: baseSize * 0.68,
          color: OBJECT_TYPES.stone.colors[decoration.variant % 4]
        };
        drawSmoothStone(graphics, stone);
        continue;
      }

      if (decoration.type === "moss") {
        graphics.beginFill(OBJECT_TYPES.moss.colors[decoration.variant % 2], 0.82);
        graphics.drawEllipse(position.x, position.y, baseSize * 0.9, baseSize * 0.38);
        graphics.endFill();
        continue;
      }

      if (decoration.type === "lantern") {
        graphics.beginFill(0x7f8378);
        graphics.drawRect(position.x - baseSize * 0.42, position.y - baseSize * 0.18,
          baseSize * 0.84, baseSize * 0.52);
        graphics.endFill();
        graphics.beginFill(GARDEN_CONFIG.roof);
        graphics.drawPolygon([
          position.x - baseSize * 0.58, position.y - baseSize * 0.18,
          position.x, position.y - baseSize * 0.48,
          position.x + baseSize * 0.58, position.y - baseSize * 0.18
        ]);
        graphics.endFill();
        graphics.beginFill(palette.stoneDark);
        graphics.drawRect(position.x - baseSize * 0.12, position.y + baseSize * 0.34,
          baseSize * 0.24, baseSize * 0.32);
        graphics.endFill();
        continue;
      }

      const points =
        decoration.type === "maple"
          ? [
            [0, -1], [0.28, -0.5], [0.72, -0.68], [0.62, -0.18],
            [1, 0], [0.5, 0.22], [0.58, 0.72], [0.12, 0.48],
            [0, 1], [-0.12, 0.48], [-0.58, 0.72], [-0.5, 0.22],
            [-1, 0], [-0.62, -0.18], [-0.72, -0.68], [-0.28, -0.5]
          ]
          : decoration.type === "ginkgo"
            ? [
              [-0.9, 0.42], [-0.72, -0.18], [-0.38, -0.66],
              [0.05, -0.86], [0.42, -0.62], [0.84, -0.18],
              [0.96, 0.36], [0.48, 0.32], [0, 0.52],
              [-0.48, 0.32]
            ]
            : [
              [-0.18, -0.9], [0.18, -0.72], [0.62, -0.62],
              [0.82, -0.18], [0.58, 0.18], [0.18, 0.82],
              [-0.18, 0.62], [-0.72, 0.28], [-0.64, -0.18]
            ];
      const color =
        OBJECT_TYPES[decoration.type].colors[
          decoration.variant % OBJECT_TYPES[decoration.type].colors.length
        ];
      const rotated = points.map(([x, y]) => {
        const angle = decoration.rotation ?? 0;
        const localX = x * baseSize;
        const localY = y * baseSize;
        return [
          snap(position.x + localX * Math.cos(angle) - localY * Math.sin(angle)),
          snap(position.y + localX * Math.sin(angle) + localY * Math.cos(angle))
        ];
      });
      drawPixelPolygon(graphics, rotated, color, 0.92);
    }
    container.addChild(graphics);
  }

  rebuildPatternTexture(gardenArtwork) {
    this.patternTexture = PIXI.RenderTexture.create({
      width: this.app.renderer.screen.width,
      height: this.app.renderer.screen.height,
      resolution: 1
    });
    const patternSprite = new PIXI.Sprite(this.patternTexture);
    patternSprite.texture.baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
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
    this.drawInitialRakeLines(initialRake);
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

  drawRakeTool(position, tangent, toolWidth, subjectId = DEFAULT_SUBJECT) {
    const stick = this.axisGraphic;
    if (!stick) {
      return;
    }
    stick.clear();

    const rodThickness = Math.max(1.5, ROTATION_AXIS_STYLE.rodWidth);
    const subject = SUBJECTS[subjectId] ?? SUBJECTS[DEFAULT_SUBJECT];
    const tangentLength = Math.hypot(tangent.x, tangent.y) || 1;
    const normal = {
      x: -tangent.y / tangentLength,
      y: tangent.x / tangentLength
    };
    const halfWidth = Math.max(PIXEL_SIZE, toolWidth) / 2;
    const center = { x: position.x, y: position.y };
    const rakeStart = {
      x: snap(center.x - normal.x * halfWidth),
      y: snap(center.y - normal.y * halfWidth)
    };
    const rakeEnd = {
      x: snap(center.x + normal.x * halfWidth),
      y: snap(center.y + normal.y * halfWidth)
    };
    drawPixelLine(
      stick,
      rakeStart,
      rakeEnd,
      subject.axisColor,
      ROTATION_AXIS_STYLE.opacity,
      0,
      0,
      rodThickness
    );
    for (const toothOffset of RAKE_TOOTH_OFFSETS) {
      const toothPosition = {
        x: snap(
          center.x +
            normal.x * toothOffset * LINE_SPACING
        ),
        y: snap(
          center.y +
            normal.y * toothOffset * LINE_SPACING
        )
      };
      stick.beginFill(subject.axisColor, ROTATION_AXIS_STYLE.opacity);
      stick.drawCircle(toothPosition.x, toothPosition.y,       2.2);
      stick.endFill();
    }

    const pivotSize = Math.max(
      1,
      Math.round(ROTATION_AXIS_STYLE.pivotSize / PIXEL_SIZE)
    );
    const centerX = Math.round(center.x / PIXEL_SIZE);
    const centerY = Math.round(center.y / PIXEL_SIZE);
    stick.beginFill(subject.axisColor, ROTATION_AXIS_STYLE.opacity);
    stick.drawCircle(centerX * PIXEL_SIZE, centerY * PIXEL_SIZE, pivotSize * PIXEL_SIZE);
    stick.endFill();
  }
}
