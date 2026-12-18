import { drawVisitors } from "./visitors.js";
import { fitPattern } from "./widePattern.js";
import { sandPlane, sandContours } from "./sandPlane.js";
import { itemArt, gardenLantern } from "./itemArt.js";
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
  LANTERN,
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
    "heart",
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
      case "heart": {
        // Smooth lobes, upright in the same ground plane as the other motifs.
        x = .42*Math.sin(angle)**3;
        y = (-13*Math.cos(angle)+5*Math.cos(2*angle)+2*Math.cos(3*angle)+Math.cos(4*angle))*.028;
        break;
      }
      case "star": {
        const radius =
          (0.3 + (parameters.version===2 ? -0.092*Math.sin(angle*5) : 0.11*Math.cos(angle*5))) * parameters.length +
          noise * 0.015;
        x = Math.cos(angle) * radius;
        y = Math.sin(angle) * radius;
        break;
      }
      case "flower": {
        const radius =
          (0.23 + (parameters.petalDepth ?? 0.1) * Math.cos(angle * parameters.petals)) *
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
      const inside = this.isInsideGarden(point);
      if (this.state.decorationSelection && !inside) return;

      if (this.state.decorationSelection) {
        this.draggedDecorationId = null;
        this.callbacks.onDecorationPlaced({
          x: (point.x - this.gardenBounds.x) / this.gardenBounds.width,
          y: (point.y - this.gardenBounds.y) / this.gardenBounds.height
        });
        return;
      }

      const hitDecoration = this.getDecorationAtPoint(point);
      if (hitDecoration) {
        const anchor = this.getCanvasPosition(hitDecoration);
        this.dragOffset = {x:point.x-anchor.x, y:point.y-anchor.y};
        this.draggedDecorationId = hitDecoration.id;
        this.selectedDecorationId = hitDecoration.id;
        this.callbacks.onDecorationSelected(hitDecoration.id);
        return;
      }

      if (!inside) return;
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
      const {x,y,width,height} = this.gardenBounds;
      if (point.y >= y+height) return;
      this.callbacks.onDecorationMoved(this.draggedDecorationId, {
        x:(point.x-this.dragOffset.x-x)/width,
        y:(point.y-this.dragOffset.y-y)/height
      });
    });
    const finish = event => {
      if (!this.draggedDecorationId) return;
      this.draggedDecorationId = null;
      const point = event.getLocalPosition(this.app.stage);
      const {width,height,y} = this.gardenBounds;
      if (Math.abs(point.x-width/2)<48 && point.y>=y+height &&
          point.y<this.app.renderer.screen.height) {
        this.callbacks.onDecorationDelete();
      } else {
        this.callbacks.onDecorationDragEnd();
      }
    };
    this.app.stage.on("pointerup",finish);
    this.app.stage.on("pointerupoutside",finish);
  }

  // Stone artwork spans 97 x 66 units at radius 50. Keep legacy lantern
  // positions anchored on the ground, independent of their old random size.
  lanternLayout(item) {
    const {width:w,height:h} = this.gardenBounds;
    const pos = this.getCanvasPosition(item);
    const unit = Math.min(w,h)*.087*LANTERN.displayScale;
    const width = unit*1.94*LANTERN.widthRatio;
    const height = unit*1.32*LANTERN.heightRatio;
    const scale = this.plane.scale(pos.y);
    const x = Math.max(width*scale/2,Math.min(w-width*scale/2,pos.x));
    const y = Math.min(pos.y,this.gardenBounds.y+h-height*scale*.05);
    return {x,y,width:width*scale,height:height*scale,
      baseWidth:width*scale*LANTERN.baseWidthRatio};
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
      if (decoration.type === "lantern") {
        const {x,y,width,height,baseWidth} = this.lanternLayout(decoration);
        const elevation=(y-point.y)/height;
        const half = elevation>.62 ? width/2 : elevation>.36 ? width*.32 :
          elevation>.12 ? width*.17 : baseWidth/2;
        if (elevation>=-.04-4/height && elevation<=.96+4/height &&
            Math.abs(point.x-x)<=half+4) return decoration;
        continue;
      }
      const position = this.getCanvasPosition({
        x: decoration.x,
        y: decoration.y
      });
      const radius = scale * (decoration.type === "stone" ? .087 : .055) * decoration.size * this.plane.scale(position.y);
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
    const full = this.gardenBounds;
    const [fx,fy,fw,fh]=timer.frame ?? [0,0,1,1];
    const bounds = {x:full.x+fx*full.width,y:full.y+fy*full.height,
      width:fw*full.width,height:fh*full.height};
    let passes = 1;
    let spacing = timer.widePattern ? Math.min(8,bounds.width/48,bounds.height/18) : LINE_SPACING;
    const origin = this.plane.ground(this.getCanvasPosition(timer.axisPosition));
    const openSweep = ["arc","serpentine","flow","wave"].includes(parameters.type);
    const shape = timer.widePattern && openSweep
      ? {...parameters,direction:0.32*Math.sin(parameters.direction)} : parameters;
    const motif = timer.widePattern && shape.type === "flower"
      ? {...shape,petalDepth:.066} : shape;
    const raw = createCenterline(motif,origin,timer.widePattern
      ? Math.min(bounds.width,bounds.height)*.88 : getPatternScale(timer,bounds));
    const projected = raw.map(this.plane.project);
    if (parameters.version === 2 && timer.frame) {
      // Miniature sample gardens use their original four-line artwork.
      const probe = fitPattern(projected,bounds,timer.axisPosition,closed,spacing);
      let length=0;
      for(let i=closed?0:1;i<probe.length;i++){
        const a=probe[(i+probe.length-1)%probe.length], b=probe[i];
        length+=Math.hypot(a.x-b.x,a.y-b.y);
      }
      const size=Math.min(bounds.width,bounds.height);
      const targetArea=timer.durationMinutes*bounds.width*size*.011;
      const limit=size*(parameters.specialId ? .025 : closed ? .048 : .075);
      const desired=targetArea/(4*length);
      // Beyond the linear range, approach the safe width gradually.
      const knee=limit*.6;
      const extra=Math.max(0,desired-knee);
      const bounded=Math.min(desired,knee)+extra/(1+extra/(limit-knee));
      spacing = Math.max(Math.min(2.6,limit),bounded);
    } else if (parameters.version === 2) {
      // Each full hour doubles the number of adjacent four-tooth passes.
      // Keep enough room inside bends for the innermost contour.
      const hours = Math.floor(timer.durationMs / 3600000);
      const maxWidth = Math.min(bounds.width,bounds.height) *
        (parameters.specialId ? .20 : closed ? .38 : .60);
      const maxPasses = Math.max(1, Math.floor(maxWidth / (spacing * RAKE_TOOTH_OFFSETS.length)));
      passes = Math.min(maxPasses, 2 ** hours);
    }
    const centerline = timer.widePattern
      ? fitPattern(projected,bounds,timer.axisPosition,closed,spacing,passes) : projected;
    const offset = n => timer.widePattern
      ? createOffsetPath(centerline,n*spacing,closed)
      : createOffsetPath(raw,n*spacing,closed).map(this.plane.project);
    const geometry = {
      spacing, centerline, edges: [-2*passes,2*passes].map(offset),
      lines: Array.from({length:passes}, (_,i) => {
        const shift = (i - (passes-1)/2) * RAKE_TOOTH_OFFSETS.length;
        return RAKE_TOOTH_OFFSETS.map(tooth => offset(shift + tooth));
      }).flat(), closed,
      width: full.width, height: full.height
    };
    this.patternGeometryCache.set(timer, geometry);
    return geometry;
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
    // Erase only the projected strip actually swept by all passes.
    const [left,right] = geometry.edges.map(path =>
      getPathSegment(path,fromProgress,toProgress,geometry.closed));
    const erase = this.patternEraseGraphic;
    erase.clear();
    for(let i=1;i<left.length;i++){
      const a=left[i-1], b=left[i], c=right[i], d=right[i-1];
      erase.beginFill(0xffffff).drawPolygon([a.x,a.y,b.x,b.y,c.x,c.y,d.x,d.y]).endFill();
    }

    this.patternRakeGraphic.clear();
    for (const line of geometry.lines) {
      drawPolyline(
        this.patternRakeGraphic,
        getPathSegment(line, fromProgress, toProgress, geometry.closed),
        timer.patternParameters.version===2 ? Math.min(3.6,1+geometry.spacing*.12) : timer.widePattern ? 1.8 : LINE_WIDTH,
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
        const teeth = geometry.lines.map(path =>
          pointAtProgress(path,timerState.progress,geometry.closed));
        const color = (SUBJECTS[timerState.subjectId] ?? SUBJECTS[DEFAULT_SUBJECT]).axisColor;
        const g = this.axisGraphic;
        g.clear();
        drawPolyline(g,teeth,1.7,color,ROTATION_AXIS_STYLE.opacity);
        g.lineStyle(0).beginFill(color,ROTATION_AXIS_STYLE.opacity);
        for(const tooth of teeth) g.drawCircle(tooth.x,tooth.y,2*this.plane.scale(position.y));
        g.endFill();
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
    const gardenBackground = PIXI.Sprite.from("./assets/garden-day.png");
    gardenBackground.eventMode = "none";
    const sourceWidth = gardenBackground.texture.width || 1179;
    const sourceHeight = gardenBackground.texture.height || 2556;
    const coverScale = Math.max(width / sourceWidth, height / sourceHeight);
    gardenBackground.scale.set(coverScale);
    gardenBackground.x = (width - sourceWidth * coverScale) / 2;
    gardenBackground.y = (height - sourceHeight * coverScale) / 2;
    gardenBackground.texture.baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
    // The lowest foliage in garden-day.png ends at 44.6% of image height.
    const margin = 0;
    const gardenWidth = width;
    const top = Math.max(62, Math.ceil(gardenBackground.y + gardenBackground.height * 0.45));
    const bottom = height - this.state.tabHeight;
    this.gardenBounds = {
      x: margin,
      y: top,
      width: gardenWidth,
      height: Math.max(PIXEL_SIZE, bottom - top)
    };

    this.plane = sandPlane(this.gardenBounds);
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

    this.gardenLayer.addChildAt(gardenBackground, 0);
    this.rebuildPatternTexture(gardenArtwork);
    this.axisGraphic = new PIXI.Graphics();
    gardenArtwork.addChild(this.axisGraphic);
    this.drawDecorations(this.gardenLayer, gardenMask);
    if (this.state.visitors) drawVisitors(gardenArtwork,this.gardenBounds);

    this.gardenTexture = PIXI.RenderTexture.create({
      width,
      height,
      resolution: Math.min(2, Math.max(1.5, this.app.renderer.resolution))
    });
    this.gardenTexture.baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
    this.gardenTextureSprite = new PIXI.Sprite(this.gardenTexture);
    this.gardenTextureSprite.eventMode = "none";
    this.app.stage.addChild(this.gardenTextureSprite);
    if (this.state.readOnly) return this.renderGardenTexture();
    this.renderTimerFrame();
  }

  drawInitialRakeLines(graphics) {
    const {width,height} = this.gardenBounds;
    const scale = Math.min(width,height);
    const rocks = this.state.decorations.filter(item=>
      item.type==="stone" || item.type==="lantern").map(item=>{
      if (item.type==="lantern") {
        const foot = this.lanternLayout(item);
        const radius = foot.baseWidth / (2*this.plane.scale(foot.y));
        return {...this.plane.ground(foot),r:radius*LANTERN.contourRadiusScale};
      }
      const pos = this.getCanvasPosition(item);
      const r = scale*.087*item.size;
      const center = this.plane.ground({x:pos.x,y:pos.y+.36*r*this.plane.scale(pos.y)});
      return {...center,r:r*.94};
    });
    sandContours(this.gardenBounds,this.plane,rocks,LINE_SPACING*1.38,points=>{
      const thickness = 1.12*SAND_LINE_WIDTH*this.plane.scale(points[0].y);
      drawPolyline(graphics,points,thickness,GARDEN_CONFIG.initialSandLine,.94);
    });
  }

  drawDecorations(container, gardenMask) {
    const scale = Math.min(this.gardenBounds.width, this.gardenBounds.height);
    for (const item of this.state.decorations) {
      if (item.type==="lantern") {
        gardenLantern(container,this.lanternLayout(item));
        continue;
      }
      const pos = this.getCanvasPosition(item);
      const rigid = ["stone","moss"].includes(item.type);
      const radius = scale * (item.type === "stone" ? .087 : .052) * item.size * this.plane.scale(pos.y);
      const art = itemArt(container,item.type,pos.x,pos.y,radius,rigid ? 0 : item.rotation,true);
      if (item.type !== "stone") art.mask = gardenMask;
    }
  }

  rebuildPatternTexture(gardenArtwork) {
    this.patternTexture = PIXI.RenderTexture.create({
      width: this.app.renderer.screen.width,
      height: this.app.renderer.screen.height,
      resolution: Math.min(2, Math.max(1.5, this.app.renderer.resolution))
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
