import { rollPattern } from "./timer.js";

// Read-only examples. These never enter the user's timers or inventory.
export function demoGardens(today, dayKey, occupied) {
  const samples = new Map();
  const cursor = new Date(today+"T12:00:00");
  function add(title, badge, patterns, items) {
    do { cursor.setDate(cursor.getDate()-1); } while (occupied.has(dayKey(cursor)));
    const day=dayKey(cursor);
    const timers=patterns.map(([seed,subjectId,minutes,frame],index)=>({
      startedAt:cursor.getTime()+index*(patterns.length>12?1800000:3600000),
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
  // Draw the rare shapes last so both silhouettes stay visible.
  add("にぎやかな庭","全部",[
    [11,"science",12,[0,.01,1,.16]],
    [5,"socialStudies",14,[.02,.14,.61,.18]],
    [10,"mathematics",12,[.38,.26,.62,.22]],
    [18,"science",16,[0,.44,1,.16]],
    [8,"japanese",12,[.02,.61,.55,.21]],
    [9,"socialStudies",12,[.42,.75,.58,.19]],
    [10,"science",12,[0,.84,.78,.16]],
    [1,"mathematics",23,[.02,.03,.26,.21]],
    [2,"japanese",20,[.69,.04,.28,.23]],
    [3,"science",22,[.55,.25,.23,.19]],
    [4,"socialStudies",24,[.79,.39,.2,.16]],
    [6,"science",20,[.01,.47,.23,.2]],
    [7,"mathematics",22,[.24,.59,.28,.23]],
    [12,"japanese",18,[.04,.77,.23,.2]],
    [13,"mathematics",21,[.75,.81,.24,.18]],
    [35,"socialStudies",26,[.12,.16,.44,.39]],
    [307,"japanese",26,[.49,.49,.45,.37]]
  ],[]);
  return samples;
}
