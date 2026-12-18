import { rollPattern } from "./timer.js";

// Read-only examples. These never enter the user's timers or inventory.
export function demoGardens(today, dayKey, occupied) {
  const samples = new Map();
  const cursor = new Date(today+"T12:00:00");
  function add(title, badge, patterns, items) {
    do { cursor.setDate(cursor.getDate()-1); } while (occupied.has(dayKey(cursor)));
    const day=dayKey(cursor);
    const timers=patterns.map(([seed,subjectId,minutes,frame],index)=>({
      startedAt:cursor.getTime()+index*3600000,
      durationMinutes:minutes, elapsedMs:minutes*60000, durationMs:minutes*60000,
      axisPosition:{x:.5,y:.5}, progress:1, completed:true, widePattern:true,
      patternParameters:rollPattern(seed), subjectId, frame
    }));
    const decorations=items.map(([type,x,y,size=1,rotation=0],i)=>({
      id:"sample-"+i,type,x,y,size,rotation,day,variant:0
    }));
    samples.set(day,{title,badge,timers,decorations});
  }
  // Deterministic seeds for the same four-tooth generator used during study.
  add("丸と線","丸と線",[
    [1,"mathematics",22,[.08,.02,.84,.55]],
    [10,"science",14,[0,.57,1,.4]]
  ],[]);
  add("星","星",[
    [35,"socialStudies",23,[.07,.02,.86,.84]]
  ],[["stone",.12,.81,.95],["maple",.79,.79,.87,.3],["ginkgo",.87,.85,.75,-.2]]);
  add("星とハート","星と♡",[
    [35,"mathematics",24,[.03,.01,.6,.55]],
    [307,"japanese",24,[.35,.44,.62,.54]]
  ],[["cherry",.8,.21,.88],["cherry",.87,.29,.65,.4],["stone",.15,.8,1.1],["moss",.22,.83,.82]]);
  return samples;
}
