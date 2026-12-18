import { rollPattern } from "./timer.js";

// Read-only examples. These never enter the user's timers or inventory.
export function demoGardens(today, dayKey, occupied) {
  const samples = new Map();
  const cursor = new Date(today+"T12:00:00");
  function add(title, badge, patterns, items, visitors = false) {
    do { cursor.setDate(cursor.getDate()-1); } while (occupied.has(dayKey(cursor)));
    const day=dayKey(cursor);
    let nextStart=cursor.getTime();
    const timers=patterns.map(([seed,subjectId,minutes,frame])=>{
      const startedAt=nextStart;
      nextStart+=minutes*60000;
      return {
        startedAt,
        durationMinutes:minutes, elapsedMs:minutes*60000, durationMs:minutes*60000,
        axisPosition:{x:.5,y:.5}, progress:1, completed:true, widePattern:true,
        patternParameters:rollPattern(seed), subjectId, frame
      };
    });
    const decorations=items.map(([type,x,y,size=1,rotation=0],i)=>({
      id:"sample-"+i,type,x,y,size,rotation,day,variant:0
    }));
    samples.set(day,{title,badge,timers,decorations,visitors});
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
    [11,"science",28,[0,.01,1,.33]],
    [5,"socialStudies",6,[.03,.08,.36,.11]],
    [10,"mathematics",17,[.26,.18,.74,.32]],
    [18,"science",8,[0,.42,.82,.12]],
    [8,"japanese",19,[0,.51,.55,.35]],
    [9,"socialStudies",7,[.58,.66,.42,.12]],
    [10,"science",26,[0,.71,1,.29]],
    [1,"mathematics",9,[.025,.025,.16,.13]],
    [2,"japanese",44,[.54,.015,.44,.36]],
    [3,"science",12,[.67,.13,.18,.12]],
    [4,"socialStudies",15,[.83,.39,.15,.11]],
    [6,"science",7,[.01,.45,.13,.12]],
    [7,"mathematics",38,[.04,.56,.43,.39]],
    [12,"japanese",10,[.13,.69,.21,.16]],
    [13,"mathematics",20,[.71,.84,.27,.15]],
    [35,"socialStudies",26,[.125,.115,.42,.4]],
    [307,"japanese",26,[.46,.435,.51,.43]]
  ],[]);
  add("足あと","足あと",[],[],true);
  return samples;
}
