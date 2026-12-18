import { resetGarden } from "./storage.js";
import { hasVisitors } from "./visitors.js";
import { playClick, initMusic, musicStatus, toggleMusic } from "./bgm.js";
import { demoGardens } from "./demoGardens.js";
import { itemArt } from "./itemArt.js";
import {
  GARDEN_CONFIG,
  DEMO_MODE,
  ITEM_TYPES,
  PIXEL_ART,
  SUBJECTS,
  TIMER_CONFIG
} from "./config.js";
import { formatRemainingTime, isTimerRunning } from "./timer.js";

const PIXI = globalThis.PIXI;
const { Container, Graphics, Text, Rectangle } = PIXI;
const pad = (value) => String(value).padStart(2, "0");
export const dayKey = (date) => [
  date.getFullYear(),
  pad(date.getMonth() + 1),
  pad(date.getDate())
].join("-");

function formatClock(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => pad(value)).join(":");
}

function timerDay(timer) {
  return dayKey(new Date(timer.startedAt));
}

function sumTimers(timers) {
  return timers.reduce((total, timer) => total + timer.elapsedMs, 0);
}

export function createNavigation(app, state, stage, renderer, save, callbacks = {}) {
  let page = "garden";
  let drawerFrame = 0;
  let animateDrawer = false;
  let clockLabel = null;
  let today = dayKey(new Date());
  let selectedDay = today;
  let month = new Date(`${today.slice(0, 7)}-01T12:00:00`);
  let itemOpen = false;
  let timerOpen = false;
  initMusic(() => { if (settingsOpen) draw(); });
  let settingsOpen = false;
  let settingsFrame = 0;
  let settingsY = null;
  let samples = new Map();
  function refreshSamples() {
    const occupied=new Set([...state.timers.map(timerDay), ...state.decorations.map(item=>item.day)]);
    samples=DEMO_MODE ? demoGardens(today,dayKey,occupied) : new Map();
  }
  refreshSamples();
  let demoReceipt = false;
  let resetDialog = null;
  const layer = new Container();
  app.stage.addChild(layer);

  function label(container, value, x, y, size, color, anchorX = 0.5, bold = false) {
    const text = new Text(String(value), {
      fontFamily: PIXEL_ART.fontFamily,
      fontSize: size,
      fill: color,
      fontWeight: bold ? "700" : "400",
      padding: 4
    });
    text.anchor.set(anchorX, 0.5);
    text.position.set(x, y);
    container.addChild(text);
    return text;
  }

  function box(container, x, y, width, height, color, radius = 12, alpha = 1) {
    const graphics = new Graphics();
    graphics.beginFill(color, alpha);
    graphics.drawRoundedRect(x, y, width, height, radius);
    graphics.endFill();
    container.addChild(graphics);
    return graphics;
  }

  function hit(container, x, y, width, height, action) {
    const target = new Container();
    target.position.set(x, y);
    target.hitArea = new Rectangle(0, 0, width, height);
    target.eventMode = "static";
    target.cursor = action ? "pointer" : "default";
    target.on("pointertap", (event) => {
      event.stopPropagation();
      if (action && action() !== false) playClick();
    });
    container.addChild(target);
    return target;
  }

  function iconCalendar(container, x, y, scale = 1) {
    const g = new Graphics();
    g.lineStyle(3 * scale, GARDEN_CONFIG.ink, 1);
    g.beginFill(GARDEN_CONFIG.ui);
    g.drawRoundedRect(x - 13 * scale, y - 12 * scale, 26 * scale, 25 * scale, 5 * scale);
    g.endFill();
    g.moveTo(x - 13 * scale, y - 3 * scale).lineTo(x + 13 * scale, y - 3 * scale);
    g.lineStyle(3 * scale, GARDEN_CONFIG.ink);
    g.moveTo(x - 7 * scale, y - 16 * scale).lineTo(x - 7 * scale, y - 8 * scale);
    g.moveTo(x + 7 * scale, y - 16 * scale).lineTo(x + 7 * scale, y - 8 * scale);
    container.addChild(g);
  }

  function iconItem(container, x, y, scale = 1) {
    const g = box(container,x-15,y-7,30,19,0xc88e52,4);
    g.beginFill(0xf1bc75).drawRoundedRect(x-15,y-12,30,11,4).endFill();
    g.beginFill(0xffdd9c).drawRoundedRect(x-3,y-4,6,7,2).endFill();
    g.beginFill(0x956435).drawCircle(x,y-1,1.25).endFill();
  }

  function iconTimer(container, x, y, scale = 1) {
    const g = new Graphics();
    g.lineStyle(2.5 * scale, 0xfffaf1);
    g.drawCircle(x, y, 14 * scale);
    g.moveTo(x - 5 * scale, y - 18 * scale).lineTo(x + 5 * scale, y - 18 * scale);
    g.moveTo(x, y).lineTo(x + 7 * scale, y - 7 * scale);
    g.moveTo(x + 11 * scale, y - 12 * scale).lineTo(x + 15 * scale, y - 16 * scale);
    container.addChild(g);
  }

  function navHeight() {
    return 74 + (parseFloat(getComputedStyle(document.querySelector("#app")).getPropertyValue("--safe-bottom")) || 0);
  }

  function drawBottomNav(container, width, height) {
    const bottomHeight = navHeight();
    const bottomY = height - bottomHeight;
    box(container, 0, bottomY, width, bottomHeight, GARDEN_CONFIG.ui, 0, 0.94);
    const positions = [
      { id: "calendar", label: "カレンダー", icon: iconCalendar, scale: 0.75 },
      { id: "items", label: "アイテム", icon: iconItem, scale: 0.8 },
      { id: "timer", label: "タイマー", icon: iconTimer, scale: 0.84 }
    ];
    positions.forEach((item, index) => {
      const centerX = width * (index + 0.5) / 3;
      const emphasized = item.id === "timer";
      const active = emphasized || (item.id==="calendar" && page==="calendar") || (item.id==="items" && itemOpen);
      if (emphasized) {
        box(container, centerX - 23, bottomY + 2, 46, 46, GARDEN_CONFIG.accent, 23);
      }
      item.icon(container, centerX, bottomY + 25, item.scale);
      label(container, item.label, centerX, bottomY + 57, 13,
        active ? 0xc65843 : GARDEN_CONFIG.ink, 0.5, true);
      hit(container, centerX - 48, bottomY - 4, 96, bottomHeight, () => {
        if (item.id === "timer" && isTimerRunning(state)) return false;
        state.awaitingStartPosition = false;
        state.selectedDecorationId = null;
        state.decorationSelection = null;
        if (item.id !== "calendar") selectedDay=today;
        if (item.id === "calendar") {
          page = page === "calendar" ? "garden" : "calendar";
          animateDrawer = page === "calendar";

          state.startNotice = "";
          itemOpen = false;
          timerOpen = false;
          settingsOpen = false;
        } else if (item.id === "items") {
          page = "garden";
          timerOpen = false;
          itemOpen = !itemOpen;
        } else {
          page = "garden";
          timerOpen = !timerOpen;
          itemOpen = false;
        }
        draw();
      });
    });
  }

  function drawSettingsButton(container, width) {
    const x = 30;
    const y = 30;
    box(container, x - 19, y - 19, 38, 38, GARDEN_CONFIG.ui, 19, 0.92);
    const g = new Graphics();
    g.lineStyle(2, GARDEN_CONFIG.ink);
    g.drawCircle(x, y, 9);
    g.drawCircle(x, y, 3);
    for (let index = 0; index < 8; index += 1) {
      const angle = index * Math.PI / 4;
      g.moveTo(x + Math.cos(angle) * 11, y + Math.sin(angle) * 11);
      g.lineTo(x + Math.cos(angle) * 13, y + Math.sin(angle) * 13);
    }
    container.addChild(g);
    hit(container, x - 24, y - 24, 48, 48, () => {
      state.awaitingStartPosition = false;
      settingsY=null;
      settingsOpen = !settingsOpen;
      itemOpen = false;
      timerOpen = false;
      draw();
    });
  }

  function drawStudyTotal(container, width) {
    const todayTimers = samples.get(selectedDay)?.timers ?? state.timers.filter((timer) => timerDay(timer) === selectedDay);
    let ms = sumTimers(todayTimers);
    const panelWidth = 150;
    const x = width - panelWidth - 18;
    box(container, x, 12, panelWidth, 36, GARDEN_CONFIG.ui, 18, 0.92);
    const icon = new Graphics();
    icon.lineStyle(2, GARDEN_CONFIG.ink);
    icon.drawCircle(x + 20, 30, 8);
    icon.moveTo(x + 20, 30).lineTo(x + 20, 25);
    icon.moveTo(x + 20, 30).lineTo(x + 25, 32);
    container.addChild(icon);
    const running = selectedDay===today && isTimerRunning(state);
    clockLabel = label(container,
      running ? formatRemainingTime(state.timerState).replace("残り ", "") : formatClock(ms),
      x + 86, 30, 16, GARDEN_CONFIG.ink, 0.5, true);
    if (running && DEMO_MODE && page === "garden" && !state.pendingReward) {
      const left = width - 114;
      box(container, left, 56, 96, 36, GARDEN_CONFIG.ink, 18, .94);
      label(container, "スキップ", left + 48, 74, 14, GARDEN_CONFIG.ui, .5, true);
      hit(container, left, 52, 96, 44, callbacks.skipTimer);
    }
  }

  function drawBackdrop(container, width, height) {
    box(container, 0, 0, width, height, 0x244d3c, 0, 0.28);
  }

  function drawTimerPopup(container, width, height) {
    const popupWidth = Math.min(336, width - 32);
    const popupHeight = 382;
    const x = (width - popupWidth) / 2;
    const y = 4;
    drawBackdrop(container, width, height);
    hit(container, x, y, popupWidth, popupHeight);
    box(container, x, y, popupWidth, popupHeight, GARDEN_CONFIG.ui, 24);
    label(container, "OKのあと、砂地で開始地点を選びます", width/2, y+300, 13, GARDEN_CONFIG.ink);
    label(container, "集中タイマー", width / 2, y + 30, 18, GARDEN_CONFIG.ink, 0.5, true);
    hit(container, x + popupWidth - 48, y + 6, 42, 42, () => {
      timerOpen = false;
      draw();
    });
    label(container, "×", x + popupWidth - 27, y + 27, 20, GARDEN_CONFIG.secondaryInk);

    const setup = state.lastTimerSetup ?? {
      durationMinutes: state.durationMinutes,
      subjectId: state.selectedSubject
    };
    if (!setup.durationMinutes) setup.durationMinutes = state.durationMinutes;
    const totalSeconds = DEMO_MODE === false
      ? setup.durationMinutes * 60
      : setup.durationMinutes;
    const hour = Math.floor(totalSeconds/3600);
    const minute = Math.floor(totalSeconds/60)%60;
    const second = totalSeconds%60;
    function setDuration(value) {
      state.durationMinutes = Math.max(1,Math.min(TIMER_CONFIG.maximumDurationMinutes,value));
      state.lastTimerSetup = {durationMinutes:state.durationMinutes,subjectId:state.selectedSubject};
      save(state);
      draw();
    }
    const values = [
      { name: "時", value: hour, max: 23 },
      { name: "分", value: minute, max: 59 },
      { name: "秒", value: second, max: 59 }
    ];
    const wheelY = y + 98;
    values.forEach((wheel, index) => {
      const wheelX = x + 54 + index * (popupWidth - 108) / 2;
      box(container, wheelX - 32, wheelY - 42, 64, 84, 0xeef1e8, 14, 0.9);
      box(container, wheelX - 32, wheelY - 14, 64, 28, GARDEN_CONFIG.sand, 8, 1);
      for (let offset = -1; offset <= 1; offset += 1) {
        const value = (wheel.value + offset + wheel.max + 1) % (wheel.max + 1);
        label(container, pad(value), wheelX, wheelY + offset * 28, offset === 0 ? 20 : 14,
          offset === 0 ? GARDEN_CONFIG.ink : GARDEN_CONFIG.secondaryInk, 0.5, offset === 0);
      }
      label(container, wheel.name, wheelX, wheelY + 57, 11, GARDEN_CONFIG.secondaryInk);
      const wheelHit = hit(container, wheelX-32, wheelY-42,64,84);
      let down;
      wheelHit.on("pointerdown", e=>{down=e.global.y;});
      const finish = e=>{
        if(down==null) return;
        const dy=down-e.global.y;
        const change=Math.abs(dy)>10 ? Math.round(dy/14) : Math.round((down-wheelY)/28);
        down=null;
        const unit=(DEMO_MODE?[3600,60,1]:[60,1,0])[index];
        if (change && unit) {
          playClick();
          setDuration(setup.durationMinutes+change*unit);
        }
      };
      wheelHit.on("pointerup",finish).on("pointerupoutside",finish);
    });

    if(DEMO_MODE){
      [5,10,25].forEach((seconds,index)=>{
        const cx=width/2+(index-1)*76;
        box(container,cx-32,y+168,64,26,totalSeconds===seconds?0xffd6bd:0xeeeade,13);
        label(container,seconds+"秒",cx,y+181,13,GARDEN_CONFIG.ink);
        hit(container,cx-32,y+163,64,34,()=>setDuration(seconds));
      });
    }
    let selectedSubject = state.selectedSubject;
    label(container, "科目", x + 24, y + 194, 13, GARDEN_CONFIG.secondaryInk, 0);
    const subjectEntries = Object.entries(SUBJECTS);
    subjectEntries.forEach(([id, subject], index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      const subjectX = x + popupWidth*(column+.5)/3;
      const subjectY = y + 218 + row * 38;
      const selected = selectedSubject === id;
      box(container, subjectX - 42, subjectY - 15, 84, 30,
        selected ? subject.patternColor : GARDEN_CONFIG.ui, 15,
        selected ? 0.78 : 1);
      label(container, subject.label, subjectX, subjectY, 13,
        selected ? 0xffffff : GARDEN_CONFIG.ink);
      hit(container, subjectX - 42, subjectY - 15, 84, 30, () => {
        selectedSubject = id;
        state.selectedSubject = id;
        draw();
      });
    });

    box(container, x + 42, y + 326, popupWidth - 84, 42, GARDEN_CONFIG.ink, 21);
    label(container, "OK", width / 2, y + 347, 16, GARDEN_CONFIG.ui, 0.5, true);
    hit(container, x + 42, y + 326, popupWidth - 84, 42, () => {
      const duration = DEMO_MODE
        ? Math.max(1, (minute * 60 + second))
        : Math.max(1, hour * 60 + minute);
      state.durationMinutes = duration;
      state.selectedSubject = selectedSubject;
      state.lastTimerSetup = { durationMinutes: duration, subjectId: selectedSubject };
      timerOpen = false;
      state.awaitingStartPosition = true;
      save(state);
      draw();
    });


    app.view.onwheel = (event) => {
      event.preventDefault();
      const direction = event.deltaY > 0 ? 1 : -1;
      const setupDuration = setup.durationMinutes;
      state.durationMinutes = Math.max(
        1,
        Math.min(TIMER_CONFIG.maximumDurationMinutes, setupDuration + direction)
      );
      state.lastTimerSetup = { durationMinutes: state.durationMinutes, subjectId: selectedSubject };
      save(state);
      draw();
    };
  }

  function drawDeleteButton(garden,width,height) {
    const item=garden.state.decorations.find(d=>d.id===state.selectedDecorationId);
    if(!item || garden.state.readOnly || isTimerRunning(state)) return;
    const pos=garden.getCanvasPosition(item);
    const size=Math.min(garden.gardenBounds.width,garden.gardenBounds.height);
    const radius=size*(item.type === "stone" ? .087 : .052)*item.size*garden.plane.scale(pos.y);
    const lamp=item.type==="lantern" ? garden.lanternLayout(item) : null;
    const x=Math.max(22,Math.min(width-22,lamp ? lamp.x+lamp.width*.48 : pos.x+radius+10));
    const y=Math.max(75,Math.min(height-navHeight()-23,lamp ? lamp.y-lamp.height*.83 : pos.y-radius-10));
    box(layer,x-16,y-16,32,32,0xfffaf0,16);
    box(layer,x-14,y-14,28,28,0xd95445,14);
    label(layer,"×",x,y-1,23,0xffffff,.5,true);
    hit(layer,x-22,y-22,44,44,()=>garden.callbacks.onDecorationDelete());
  }

  function drawItemSheet(parent, width, height) {
    const container = parent.addChild(new Container());
    const sheetHeight = 162;
    const y = height - navHeight() - sheetHeight;
    box(container, 0, y, width, sheetHeight, GARDEN_CONFIG.ui, 18, 0.98);
    label(container, "所持アイテム", 18, y + 24, 16, GARDEN_CONFIG.ink, 0, true);
    hit(container, width - 48, y + 4, 44, 44, () => {
      itemOpen = false;
      state.decorationSelection = null;
      draw();
    });
    label(container, "×", width - 27, y + 25, 18, GARDEN_CONFIG.secondaryInk);

    const owned = Object.entries(ITEM_TYPES).filter(([id]) => (state.inventory[id] ?? 0) > 0);
    if (owned.length === 0) {
      label(container, "目標達成でアイテムを獲得できます", width / 2, y + 94, 13, GARDEN_CONFIG.secondaryInk);
      return;
    }
    const gap = 5;
    const cardWidth = Math.min(84,(width-20-4*gap)/5);
    const startX = 10;
    const strip = container.addChild(new Container());
    const limit = Math.max(0, owned.length*(cardWidth+gap)+15-width);
    let gesture=null, moved=false;
    const scroll = value => { strip.x = Math.max(-limit,Math.min(0,value)); };
    strip.eventMode="static";
    strip.on("globalpointermove",e=>{
      if(gesture?.pointer!==e.pointerId) return;
      const dx=e.global.x-gesture.x, dy=e.global.y-gesture.y;
      if(!gesture.mode && Math.hypot(dx,dy)>7){
        moved=true;
        gesture.mode=dy < -Math.abs(dx) && selectedDay===today && !isTimerRunning(state)
          ? "place" : "scroll";
        if(gesture.mode==="place"){
          container.alpha=0;
          gesture.icon=itemArt(parent,gesture.id,e.global.x,e.global.y,25);
          gesture.icon.eventMode="none";
        }
      }
      if(gesture.mode==="scroll") scroll(gesture.offset+dx);
      if(gesture.icon){
        gesture.icon.position.copyFrom(e.global);
        gesture.icon.alpha=renderer().isInsideGarden(e.global) ? .9 : .35;
      }
    });
    function finish(e){
      if(gesture?.pointer!==e.pointerId) return;
      const action=gesture;
      gesture=null;
      if(action.mode!=="place") return;
      const garden=renderer(), bounds=garden.gardenBounds;
      if(e.type==="pointercancel" || !garden.isInsideGarden(e.global)){
        container.alpha=1;
        action.icon.destroy();
        return;
      }
      itemOpen=false;
      state.awaitingStartPosition=false;
      state.decorationSelection=action.id;
      garden.callbacks.onDecorationPlaced({
        x:(e.global.x-bounds.x)/bounds.width,
        y:(e.global.y-bounds.y)/bounds.height
      });
    }
    strip.on("pointerup",finish).on("pointerupoutside",finish).on("pointercancel",finish);
    app.view.onwheel = e => { e.preventDefault(); scroll(strip.x-(e.deltaX || e.deltaY)); };
    owned.forEach(([id, item], index) => {
      const x = startX + index * (cardWidth + gap);
      const selected = state.decorationSelection === id;
      const cx = x + cardWidth / 2;
      const card = box(strip,x,y+46,cardWidth,103,selected ? 0xffedaf : 0xf9edda,15);
      card.lineStyle(1.5,selected ? 0xffbf32 : 0xffffff).drawRoundedRect(x,y+46,cardWidth,103,15);
      itemArt(strip,id,cx,y+76,Math.min(21,cardWidth*.36));
      label(strip,item.label,cx,y+111,12,GARDEN_CONFIG.ink,0.5,true);
      label(strip,"×"+state.inventory[id],cx,y+131,12,GARDEN_CONFIG.secondaryInk);
      const target=hit(strip,x,y+46,cardWidth,103,()=>{
        if(moved || selectedDay!==today || isTimerRunning(state)) return false;
        state.decorationSelection =
          state.decorationSelection === id ? null : id;
        state.awaitingStartPosition = false;
        state.startNotice = state.decorationSelection ? "庭に配置する位置をタップ" : "";
        itemOpen = false;
        draw();
      });
      target.on("pointerdown",e=>{
        moved=false;
        gesture={id,pointer:e.pointerId,x:e.global.x,y:e.global.y,offset:strip.x};
      });
    });
  }

  function drawCalendar(container, width, height) {
    box(container, 0, 0, width, height, GARDEN_CONFIG.ui);
    label(container, "学習記録", width / 2, 28, 18, GARDEN_CONFIG.ink, 0.5, true);
    hit(container, 8, 8, 48, 40, () => {
      page = "garden";
      draw();
    });
    label(container, "‹ 戻る", 18, 28, 13, GARDEN_CONFIG.ink, 0);

    const year = month.getFullYear();
    const monthNumber = month.getMonth();
    label(container, `${year}年 ${monthNumber + 1}月`, width / 2, 75, 20, GARDEN_CONFIG.ink, 0.5, true);
    hit(container, width / 2 - 150, 55, 50, 40, () => {
      month = new Date(year, monthNumber - 1, 1, 12);
      draw();
    });
    hit(container, width / 2 + 100, 55, 50, 40, () => {
      month = new Date(year, monthNumber + 1, 1, 12);
      draw();
    });
    label(container, "‹", width / 2 - 125, 75, 24, GARDEN_CONFIG.ink);
    label(container, "›", width / 2 + 125, 75, 24, GARDEN_CONFIG.ink);

    const left = 12;
    const col = (width - 24) / 7;
    const rowH = Math.min(70,(height-291)/6);
    const firstDay = month.getDay();
    const daysInMonth = new Date(year, monthNumber + 1, 0).getDate();
    [..."日月火水木金土"].forEach((name, index) => {
      label(container, name, left + (index + 0.5) * col, 115, 12,
        index === 0 ? 0xb55752 : index === 6 ? 0x467592 : GARDEN_CONFIG.ink);
    });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, monthNumber, day, 12);
      const key = dayKey(date);
      const index = firstDay + day - 1;
      const x = left + (index % 7 + 0.5) * col;
      const y = 139 + (Math.floor(index / 7)+.32) * rowH;
      if (key === today) {
        box(container, x - 18, y - 18, 36, 36, GARDEN_CONFIG.accent, 18);
      }
      label(container, day, x, y - 5, 16,
        key === today ? GARDEN_CONFIG.ui : GARDEN_CONFIG.ink);
      const sample=samples.get(key);
      if(sample){
        box(container,x-col*.46,y+6,col*.92,18,0xdcece2,9);
        label(container,sample.badge,x,y+15,11,GARDEN_CONFIG.ink,.5,true);
      }
      const ms = state.dailyStudyMs[key] ??
        sumTimers(state.timers.filter((timer) => timerDay(timer) === key));
      if (ms > 0) label(container, formatClock(ms), x, y + 18, 9, GARDEN_CONFIG.ink);
      if ((DEMO_MODE && key === today) || state.dailyGoalReached[key] || ms >= state.goalMinutes * 60 * 1000) {
        box(container, x - 4, y + 27, 8, 8, GARDEN_CONFIG.accent, 4);
      }
      hit(container, x - col / 2, y - .45*rowH, col, rowH, () => {
        selectedDay = key;
        page = "garden";
        draw();
      });
    }

    const monthlyTimers = [...state.timers,...Array.from(samples.values()).flatMap(sample=>sample.timers)].filter((timer) =>
      timerDay(timer).slice(0, 7) === dayKey(month).slice(0, 7));
    label(container, DEMO_MODE ? "月間合計（デモ含む）" : "月間合計", 18, height - 142, 12, GARDEN_CONFIG.secondaryInk, 0);
    label(container, formatClock(sumTimers(monthlyTimers)), 18, height - 116, 20,
      GARDEN_CONFIG.ink, 0, true);
    label(container, "科目別", 18, height - 82, 12, GARDEN_CONFIG.secondaryInk, 0);
    Object.entries(SUBJECTS).forEach(([id, subject], index) => {
      const ms = sumTimers(monthlyTimers.filter((timer) => timer.subjectId === id));
      label(container, `${subject.label} ${formatClock(ms)}`, 10 + (index % 3) * (width-15)/3,
        height - 58 + Math.floor(index / 3) * 20, 9, GARDEN_CONFIG.ink, 0);
    });
  }

  function drawSettings(container, width, height) {
    box(container,0,-24,width,height+24,GARDEN_CONFIG.ui,24);
    hit(container,0,0,width,height);
    box(container,width/2-22,height-15,44,4,0xc6c8bd,2);
    label(container, "設定", width / 2, 28, 18, GARDEN_CONFIG.ink, 0.5, true);
    hit(container, 8, 8, 48, 40, () => {
      closeSettings();
    });
    label(container, "‹ 戻る", 18, 28, 13, GARDEN_CONFIG.ink, 0);

    const music = musicStatus();
    const playing = music === "ON";
    box(container, width-108, 12, 92, 32, playing ? GARDEN_CONFIG.ink : 0xece9df, 16);
    label(container, "BGM  " + music, width-62, 28, 13,
      playing ? 0xffffff : GARDEN_CONFIG.ink, .5, true);
    hit(container, width-110, 6, 96, 44, () => {
      toggleMusic();
      draw();
    });

    label(container, "1日の目標", 20, 82, 13, GARDEN_CONFIG.secondaryInk, 0);
    box(container, 20, 100, width - 40, 54, 0xf2eee3, 14);
    label(container, `${state.goalMinutes} 分`, width / 2, 127, 22, GARDEN_CONFIG.ink, 0.5, true);
    for (const [change, text] of [[-10, "−10"], [10, "＋10"]]) {
      const x = change < 0 ? 42 : width - 42;
      hit(container, x - 22, 108, 44, 38, () => {
        state.goalMinutes = Math.max(1, Math.min(1440, state.goalMinutes + change));
        save(state);
        callbacks.checkReward?.();
        draw();
      });
      label(container, text, x, 127, 14, GARDEN_CONFIG.ink);
    }

    const actualMs = state.dailyStudyMs[today] ??
      sumTimers(state.timers.filter((timer) => timerDay(timer) === today));
    const todayMs = DEMO_MODE ? Math.max(actualMs, state.goalMinutes*60000) : actualMs;
    const progress = Math.min(1, todayMs / (state.goalMinutes * 60 * 1000));
    label(container, "今日の進捗", 20, 188, 13, GARDEN_CONFIG.secondaryInk, 0);
    label(container, `${formatClock(todayMs)} / ${state.goalMinutes}分`, width - 20, 188, 13,
      GARDEN_CONFIG.ink, 1, true);
    box(container, 20, 205, width - 40, 10, 0xe1dfd4, 5);
    if (progress > 0) box(container, 20, 205, (width - 40) * progress, 10, GARDEN_CONFIG.accent, 5);

    if (DEMO_MODE) {
      label(container,"目標達成！",20,242,14,GARDEN_CONFIG.ink,0,true);
      label(container,"何度でも受け取れます",20,261,11,GARDEN_CONFIG.secondaryInk,0);
      box(container,width-174,230,154,40,GARDEN_CONFIG.ink,18);
      label(container,"今日の報酬を受け取る",width-97,250,13,0xffffff,.5,true);
      hit(container,width-174,228,154,44,()=>{
        if (!DEMO_MODE || demoReceipt) return false;
        state.inventory.fallenLeaf = (state.inventory.fallenLeaf ?? 0) + 1;
        demoReceipt = true;
        save(state);
        draw();
      });
    } else {
      label(container, "本日のアイテム獲得", 20, 250, 13, GARDEN_CONFIG.secondaryInk, 0);
      label(container, state.rewardClaimedDates.includes(today) ? "獲得済み" : "未獲得",
        width - 20, 250, 14, GARDEN_CONFIG.ink, 1, true);
    }
    label(container,"モード",20,295,14,GARDEN_CONFIG.ink,0,true);
    const locked=isTimerRunning(state);
    const size=(width-48)/2;
    for(const [index,name] of ["通常モード","デモモード"].entries()){
      const x=20+index*(size+8);
      const active=(index===1)===DEMO_MODE;
      box(container,x,315,size,44,active?GARDEN_CONFIG.ink:0xece9df,15);
      label(container,name,x+size/2,337,14,active?0xffffff:GARDEN_CONFIG.ink,.5,true);
      if(!locked && !active) hit(container,x,315,size,44,()=>{
        callbacks.switchMode(index===1);
        selectedDay=today;
        month=new Date(today.slice(0,7)+"-01T12:00:00");
        refreshSamples();
        draw();
      });
    }
    label(container,locked?"計測が終わると切り替えられます":DEMO_MODE?
      "秒単位のタイマー・各アイテム初期5個":"分単位のタイマー・通常の学習記録",
      20,383,13,GARDEN_CONFIG.secondaryInk,0);
    if(DEMO_MODE && !locked){
      label(container,"カレンダーから完成した庭を見られます",20,410,13,GARDEN_CONFIG.ink,0);
      const w=(width-40-6*(samples.size-1))/samples.size;
      let i=0;
      for(const [key,sample] of samples){
        const x=20+i++*(w+6);
        box(container,x,427,w,52,0xe1eee4,12);
        label(container,key.slice(5).replace("-","/"),x+w/2,441,11,GARDEN_CONFIG.secondaryInk);
        const caption = w < 76 && sample.title.length > 4 ? sample.badge : sample.title;
        label(container,caption,x+w/2,462,Math.min(12,(w-6)/caption.length),GARDEN_CONFIG.ink,.5,true);
        hit(container,x,427,w,52,()=>{
          selectedDay=key;
          month=new Date(key.slice(0,7)+"-01T12:00:00");
          closeSettings();
        });
      }
    }
    const resetY = DEMO_MODE && !locked ? 492 : 413;
    box(container,20,resetY,width-40,44,locked ? 0xebe8df : 0xfbe5da,14);
    label(container,locked ? "計測中はリセットできません" : "データをリセット",
      width/2,resetY+22,14,locked ? GARDEN_CONFIG.secondaryInk : 0xa23929,.5,true);
    if (!locked) hit(container,20,resetY,width-40,44,()=>{
      resetDialog = "confirm";
      draw();
    });
  }

  function drawResetDialog(width,height) {
    drawBackdrop(layer,width,height);
    hit(layer,0,0,width,height);
    const w=Math.min(342,width-24), x=(width-w)/2, y=(height-244)/2;
    const mode=DEMO_MODE ? "デモモード" : "通常モード";
    box(layer,x,y,w,244,GARDEN_CONFIG.ui,22);
    const close=()=>{ resetDialog=null; draw(); };
    if (resetDialog==="done") {
      label(layer,"リセットしました",width/2,y+73,18,GARDEN_CONFIG.ink,.5,true);
      label(layer,mode+"を初期状態に戻しました",width/2,y+112,14,GARDEN_CONFIG.ink);
      box(layer,x+24,y+172,w-48,46,GARDEN_CONFIG.ink,16);
      label(layer,"庭に戻る",width/2,y+195,15,0xffffff,.5,true);
      hit(layer,x+24,y+172,w-48,46,()=>{resetDialog=null; closeSettings();});
      return;
    }
    label(layer,mode+"をリセットしますか？",width/2,y+34,16,GARDEN_CONFIG.ink,.5,true);
    const lines=["このモードの学習記録と庭をすべて消し、",
      "所持品・目標時間・タイマーを初期化します。",
      "もう一方のモードとBGM設定は残ります。"];
    lines.forEach((line,i)=>label(layer,line,width/2,y+71+23*i,Math.min(13,(w-20)/line.length),GARDEN_CONFIG.ink));
    label(layer,resetDialog==="error" ? "保存できませんでした。データは残っています" : "この操作は取り消せません。",
      width/2,y+150,12,0xa23929,.5,true);
    const bw=(w-48)/2;
    box(layer,x+18,y+178,bw,46,0xebe8df,15);
    label(layer,"キャンセル",x+18+bw/2,y+201,14,GARDEN_CONFIG.ink,.5,true);
    hit(layer,x+18,y+178,bw,46,close);
    box(layer,width/2+6,y+178,bw,46,0xad4032,15);
    label(layer,"リセットする",width/2+6+bw/2,y+201,14,0xffffff,.5,true);
    hit(layer,width/2+6,y+178,bw,46,()=>{
      if (!resetGarden(state)) { resetDialog="error"; draw(); return; }
      selectedDay=today;
      page="garden";
      month=new Date(today.slice(0,7)+"-01T12:00:00");
      refreshSamples();
      resetDialog="done";
      draw();
    });
  }

  function closeSettings(){
    settingsOpen=false;
    settingsY=null;
    draw();
  }

  function settingsDrawer(width,height){
    const panelHeight=Math.round(height*2/3);
    const scale=Math.min(1,panelHeight/560);
    drawBackdrop(layer,width,height);
    hit(layer,0,0,width,height,closeSettings);
    const panel=layer.addChild(new Container());
    panel.scale.set(scale);
    drawSettings(panel,width/scale,panelHeight/scale);
    const start=performance.now();
    const from=settingsY ?? -panelHeight;
    const step=now=>{
      const t=Math.max(0,Math.min(1,(now-start)/260));
      settingsY=from*(1-t)**3;
      panel.y=settingsY;
      if(t<1 && from!==0) settingsFrame=requestAnimationFrame(step);
    };
    step(start);
  }

  function drawReward(container, width, height) {
    const reward = demoReceipt ? "fallenLeaf" : state.pendingReward;
    if (!reward) return;
    drawBackdrop(container, width, height);
    hit(container,0,0,width,height);
    const popupWidth = Math.min(300, width - 48);
    const popupHeight = 260;
    const x = (width - popupWidth) / 2;
    const y = (height - popupHeight) / 2;
    box(container, x, y, popupWidth, popupHeight, GARDEN_CONFIG.ui, 24);
    label(container, "本日の目標達成", width / 2, y + 32, 18, GARDEN_CONFIG.ink, 0.5, true);
    const item = ITEM_TYPES[reward];
    itemArt(container,reward,width/2,y+103,38);
    label(container, demoReceipt ? `落ち葉（ノーマル） ＋1　所持 ${state.inventory.fallenLeaf}枚` : `${item.label}を獲得しました！`, width / 2, y + 158, 16, GARDEN_CONFIG.ink);
    box(container, x + 42, y + 194, popupWidth - 84, 42, GARDEN_CONFIG.ink, 21);
    label(container, demoReceipt ? "閉じる" : "受け取る", width / 2, y + 215, 15, GARDEN_CONFIG.ui, 0.5, true);
    hit(container, x + 42, y + 194, popupWidth - 84, 42, () => {
      if (demoReceipt) demoReceipt = false;
      else state.pendingReward = null;
      save(state);
      draw();
    });
  }

  function draw() {
    state.axisPosition = null;
    const host = document.querySelector("#app");
    const style = getComputedStyle(host);
    const width = Number(style.getPropertyValue('--garden-width')) || host.clientWidth;
    const height = Number(style.getPropertyValue('--garden-height')) || (host.clientHeight - parseFloat(style.paddingTop));
    if (app.screen.width !== width || app.screen.height !== height) {
      app.renderer.resize(width, height);
    }
    for (const child of layer.removeChildren()) {
      child.destroy({ children: true });
    }
    app.view.onwheel = null;

    cancelAnimationFrame(settingsFrame);
    cancelAnimationFrame(drawerFrame);
    clockLabel = null;
    stage.visible = true;
    {
      const garden = renderer();
      garden.state = {
        ...state,
        readOnly: selectedDay !== today,
        visitors: samples.get(selectedDay)?.visitors ?? hasVisitors(state,selectedDay),
        tabHeight: navHeight(),
        timers: samples.get(selectedDay)?.timers ?? state.timers.filter((timer) => timerDay(timer) === selectedDay),
        decorations: samples.get(selectedDay)?.decorations ?? state.decorations.filter((item) =>
          (item.day ?? today) === selectedDay),
        title: "",
        summary: ""
      };
      garden.draw();
    }

    stage.eventMode = page==="calendar" || itemOpen || timerOpen || settingsOpen ||
      state.pendingReward || selectedDay!==today ? "none" : "static";
    if (settingsOpen) {
      settingsDrawer(width,height);
      if (demoReceipt) drawReward(layer,width,height);
      if (resetDialog) drawResetDialog(width,height);
      return;
    }
    drawSettingsButton(layer,width);
    drawStudyTotal(layer,width);
    if (state.awaitingStartPosition) {
      const y = renderer().gardenBounds.y + 30;
      box(layer,width/2-100,y-18,200,36,GARDEN_CONFIG.ink,18,.88);
      label(layer,"開始地点をクリック",width/2,y,16,GARDEN_CONFIG.ui,.5,true);
    }
    if (selectedDay!==today) {
      const sample=samples.get(selectedDay);
      const title=selectedDay.slice(5).replace("-","/")+(sample?"  "+sample.title:" の庭");
      box(layer,12,60,width-24,38,GARDEN_CONFIG.ui,19,.96);
      label(layer,title,25,79,14,GARDEN_CONFIG.ink,0,true);
      label(layer,"今日の庭へ  ›",width-26,79,13,GARDEN_CONFIG.ink,1);
      hit(layer,width-140,58,130,44,()=>{
        selectedDay=today;
        month=new Date(today.slice(0,7)+"-01T12:00:00");
        draw();
      });
    }
    const available = height-navHeight();
    if (page==="calendar") {
      drawBackdrop(layer,width,available);
      hit(layer,0,0,width,available,()=>{page="garden";draw();});
      const drawer=layer.addChild(new Container());
      const panelWidth=Math.min(430,Math.max(286,width*.88),width);
      const scale=Math.min(1,available/610);
      drawer.scale.set(scale);
      const innerWidth=panelWidth/scale;
      hit(drawer,0,0,innerWidth,available/scale);
      drawCalendar(drawer,innerWidth,available/scale);
      if(animateDrawer){
        animateDrawer=false;
        const start=performance.now();
        const slide=now=>{
          const t=Math.min(1,Math.max(0,(now-start)/220));
          drawer.x=-panelWidth*(1-t)**3;
          if(t<1) drawerFrame=requestAnimationFrame(slide);
        };
        slide(start);
      }
    } else {
      if(!itemOpen && !timerOpen && !state.pendingReward) drawDeleteButton(renderer(),width,height);
      if (itemOpen) drawItemSheet(layer,width,height);
      if (timerOpen) drawTimerPopup(layer,width,height);
    }
    drawBottomNav(layer,width,height);
    if(state.pendingReward) drawReward(layer,width,height);
  }

  return {
    draw,
    showingTimer: () => selectedDay === timerDay(state.timerState),
    openReward: (type) => {
      state.pendingReward = type;

      draw();
    },
    setSelectedDay: (key) => {
      selectedDay = key;
      today = dayKey(new Date());
    },
    checkDate: () => {
      if (clockLabel && selectedDay===today && isTimerRunning(state)) {
        clockLabel.text = formatRemainingTime(state.timerState).replace("残り ", "");
      }
      const now = dayKey(new Date());
      if (now !== today) {
        today = now;
        refreshSamples();
        selectedDay = now;
        month = new Date(`${now.slice(0, 7)}-01T12:00:00`);
        draw();
      }
    }
  };
}
