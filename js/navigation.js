import { SUBJECTS, TIMER_CONFIG, PIXEL_ART } from "./config.js";
import { isTimerRunning } from "./timer.js";

const { Container, Graphics, Text, Rectangle } = globalThis.PIXI;
const green = 0x577166, ink = 0x35403a, muted = 0x747b70;
const white = 0xffffff, pale = 0xece7da;
const pad = n => String(n).padStart(2, "0");
export const dayKey = d => [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join("-");
const timerDay = t => dayKey(new Date(t.startedAt));
const sum = list => list.reduce((n,t) => n + t.elapsedMs, 0);
function duration(ms) {
  const s = Math.floor(ms / 1000);
  return s < 60 ? s + "秒" : s < 3600 ? Math.floor(s/60)+"分"+s%60+"秒"
    : Math.floor(s/3600)+"時間"+Math.floor(s/60)%60+"分";
}

export function createNavigation(app, state, stage, renderer, save) {
  let today = dayKey(new Date()), selected = today, page = 0;
  let month = new Date(today.slice(0,7)+"-01T12:00:00");
  const layer = new Container();
  app.stage.addChild(layer);
  // Older decorations encode their placement timestamp in the ID.
  for (const item of state.decorations) {
    const stamp = item.id.match(/-(\d{13})-/);
    item.day ??= stamp ? dayKey(new Date(Number(stamp[1]))) : today;
  }
  function draw() {
    const host = document.querySelector("#app");
    const style = getComputedStyle(host);
    const w = host.clientWidth, h = host.clientHeight - parseFloat(style.paddingTop);
    const tabHeight = 66 + (parseFloat(style.getPropertyValue("--safe-bottom")) || 0);
    const bottom = h-tabHeight;
    if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w,h);
    for (const child of layer.removeChildren()) child.destroy({children:true});
    const width = Math.min(w,620), left = (w-width)/2, mid = w/2;
    const g = layer.addChild(new Graphics());
    function box(x,y,a,b,color,r=0) {
      g.lineStyle(0).beginFill(color).drawRoundedRect(x,y,a,b,r).endFill();
    }
    function label(value,x,y,size,color=ink,anchor=0.5,bold=false) {
      const text = new Text(String(value), {fontFamily:PIXEL_ART.fontFamily,
        padding:5, fontSize:size, fill:color, fontWeight:bold?"bold":"normal"});
      text.anchor.set(anchor,0.5);
      text.position.set(Math.round(x),Math.round(y));
      layer.addChild(text);
    }
    function hit(x,y,a,b,action) {
      const target = layer.addChild(new Container());
      target.hitArea = new Rectangle(x,y,a,b);
      target.eventMode = "static";
      target.cursor = "pointer";
      target.on("pointertap", () => { action(); draw(); });
    }
    function openDay(key) { selected = key; page = 3; }
    const year = month.getFullYear(), m = month.getMonth();
    const monthly = state.timers.filter(t => timerDay(t).slice(0,7) === dayKey(month).slice(0,7));
    stage.visible = page === 3;
    if (stage.visible) {
      const timers = state.timers.filter(t => timerDay(t) === selected);
      const running = isTimerRunning(state);
      const readOnly = selected !== today && !(running && selected === timerDay(state.timerState));
      stage.eventMode = readOnly ? "none" : "static";
      const garden = renderer();
      garden.state = {...state, timers, readOnly, tabHeight,
        timerState: running ? state.timerState : timers.at(-1) ?? null,
        title: selected.replace("-", "年").replace("-", "月")+"日の庭",
        summary: "勉強時間  "+duration(sum(timers))+"   ・   "+timers.length+"回",
        decorations:state.decorations.filter(d => d.day === selected)};
      garden.draw();
    } else {
      box(0,0,w,h,0xf4f1e8);
      box(0,0,w,54,green);
      label("G A R D E N",left+18,27,17,white,0,true);
      label(["カレンダー","勉強記録","設定"][page],left+width-18,27,15,white,1);
      if (page !== 2) {
        label(year+"年 "+(m+1)+"月",mid,86,21,ink,0.5,true);
        for (const sign of [-1,1]) {
          const x = mid+sign*Math.min(120,width/2-28);
          label(sign<0?"‹":"›",x,83,31,green);
          hit(x-24,56,48,55,()=>{month=new Date(year,m+sign,1);});
        }
      }
      if (page === 0) {
        const col = (width-20)/7;
        const row = Math.min(85,(bottom-222)/6);
        box(left+10,116,width-20,32+6*row,white,12);
        const color = i => i===0?0xb55752:i===6?0x467592:ink;
        [..."日月火水木金土"].forEach((v,i)=>label(v,left+10+(i+.5)*col,132,13,color(i)));
        for(let i=0;i<42;i++){
          const date = new Date(year,m,i-month.getDay()+1);
          const key = dayKey(date), active = key===today;
          const x = left+10+(i%7+.5)*col, y = 148+Math.floor(i/7)*row;
          if(i%7===0) box(left+14,y,width-28,1,0xe8eee9);
          const current = date.getMonth()===m;
          const list = monthly.filter(t=>timerDay(t)===key);
          const cy = y+row*.36;
          if(active) box(x-15,cy-15,30,30,green,15);
          label(date.getDate(),x,cy,16,active?white:current?color(i%7):0xbac5bf);
          if(list.length && current){
            const secs = Math.floor(sum(list)/1000);
            label(secs<60?secs+"秒":Math.floor(secs/60)+"分",x,y+row*.78,10,green);
          }
          hit(x-col/2,y,col,row,()=>{month=new Date(date.getFullYear(),date.getMonth(),1);openDay(key);});
        }
        const y = 148+6*row+12;
        label("月の合計",left+18,y+9,12,muted,0);
        label(duration(sum(monthly)),left+18,y+34,18,ink,0,true);
        box(mid,y,width/2-14,46,green,12);
        label(isTimerRunning(state)?"計測中の庭へ  ›":"今日の庭へ  ›",mid+width/4-7,y+23,15,white);
        hit(mid,y,width/2-14,46,()=>{
          const day = isTimerRunning(state)?timerDay(state.timerState):today;
          month=new Date(day.slice(0,7)+"-01T12:00:00");openDay(day);
        });
      } else if(page===1){
        const total=sum(monthly), gap=Math.min(72,(bottom-220)/5);
        box(left+14,116,width-28,86,pale,12);
        label("合計 "+duration(total),left+30,144,21,green,0,true);
        label(new Set(monthly.map(timerDay)).size+"日間   /   "+monthly.length+"回",left+30,179,14,green,0);
        Object.entries(SUBJECTS).forEach(([id,s],i)=>{
          const y=222+i*gap, ms=sum(monthly.filter(t=>t.subjectId===id));
          label(s.label,left+24,y,15,ink,0);
          label(duration(ms),left+width-24,y,14,ink,1);
          box(left+24,y+16,width-48,7,0xdfe7e1,3);
          if(ms) box(left+24,y+16,(width-48)*ms/total,7,s.axisColor,3);
        });
      } else {
        const locked=isTimerRunning(state);
        label("タイマー時間",left+22,89,16,ink,0);
        label(state.durationMinutes+TIMER_CONFIG.durationUnit,mid,146,24);
        for(const step of [-1,1]){
          const x=mid+step*100;
          box(x-24,122,48,48,locked?pale:green,12);
          label(step<0?"−":"＋",x,146,22,locked?muted:white);
          if(!locked) hit(x-24,122,48,48,()=>{
            state.durationMinutes=Math.max(TIMER_CONFIG.minimumDurationMinutes,
              Math.min(TIMER_CONFIG.maximumDurationMinutes,state.durationMinutes+step));
            save(state);
          });
        }
        label("科目",left+22,206,16,ink,0);
        const gap=Math.min(58,(bottom-244)/5);
        Object.entries(SUBJECTS).forEach(([id,s],i)=>{
          const y=228+i*gap, checked=id===state.selectedSubject;
          box(left+16,y,width-32,gap-4,checked?pale:white,9);
          box(left+30,y+gap/2-9,14,14,s.patternColor,7);
          label(s.label,left+56,y+gap/2-2,15,ink,0);
          if(checked) label("選択中",left+width-32,y+gap/2-2,13,green,1);
          if(!locked) hit(left+16,y,width-32,gap-4,()=>{state.selectedSubject=id;save(state);});
        });
        if(locked) label("計測終了後に変更できます",mid,70,12,muted);
      }
    }
    box(0,bottom,w,tabHeight,white);
    box(0,bottom,w,1,0xd9e4df);
    ["カレンダー","勉強記録","設定"].forEach((name,i)=>{
      const x=left+width*(i+.5)/3, y=bottom+24;
      const active=i===(page===3?0:page), color=active?green:muted;
      if(active) box(x-25,bottom,50,3,green,1);
      g.lineStyle(2,color);
      if(i===0){
        g.drawRoundedRect(x-10,y-8,20,18,3).moveTo(x-10,y-2).lineTo(x+10,y-2);
        for(const d of [-5,5]) g.moveTo(x+d,y-11).lineTo(x+d,y-5);
      } else if(i===1){
        [9,19,14].forEach((v,j)=>box(x-10+j*8,y+9-v,5,v,color,1));
      } else {
        g.drawCircle(x,y,8).drawCircle(x,y,3);
        for(let a=0;a<8;a++){
          const dx=Math.cos(a*Math.PI/4),dy=Math.sin(a*Math.PI/4);
          g.moveTo(x+8*dx,y+8*dy).lineTo(x+11*dx,y+11*dy);
        }
      }
      label(name,x,bottom+48,12,color);
      hit(x-width/6,bottom,width/3,tabHeight,()=>{page=i;});
    });
  }
  return {draw, showingTimer:()=>page===3 && selected===timerDay(state.timerState),
    checkDate(){
      const now=dayKey(new Date());
      if(now!==today){
        if (month.getFullYear()===Number(today.slice(0,4)) && month.getMonth()+1===Number(today.slice(5,7))) {
          month=new Date(now.slice(0,7)+"-01T12:00:00");
        }
        today=now;
        draw();
      }
    }};
}
