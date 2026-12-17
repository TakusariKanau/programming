import { DECORATION_GEOMETRY } from "./config.js";

// All item silhouettes use a 100-unit square. Lanterns are anchored at the ground.
export function itemArt(parent, type, x, y, radius, angle = 0, shadow = false) {
  const g = new PIXI.Graphics();
  if (type === "lantern") {
    const baseScale = radius / 50;
    g.position.set(
      x,
      y - 43 * baseScale * DECORATION_GEOMETRY.lanternHeightScale
    );
    g.scale.set(
      baseScale * DECORATION_GEOMETRY.lanternWidthScale,
      baseScale * DECORATION_GEOMETRY.lanternHeightScale
    );
    g.rotation = 0;
  } else {
    g.position.set(x, y);
    g.scale.set(radius / 50);
    g.rotation = angle;
  }
  parent.addChild(g);
  const face = (color, ...points) => g.beginFill(color).drawPolygon(points).endFill();
  const oval = (color, x, y, w, h) => g.beginFill(color).drawEllipse(x,y,w,h).endFill();
  const turn = (a,u,v) => [Math.cos(a)*u-Math.sin(a)*v,Math.sin(a)*u+Math.cos(a)*v];
  if (shadow && type !== "lantern") g.beginFill(0x735f4b,0.19).drawEllipse(8,type==="stone"?22:17,46,13).endFill();
  if (type === "stone") {
    face(0x7788a4,-50,21,-32,-16,-3,-35,24,-34,47,12,4,29,-20,31);
    face(0xb7c5db,-32,-16,-3,-35,24,-34,-8,-5);
    face(0x96a9c4,-50,21,-32,-16,-8,-5,-20,31);
    face(0x546881,-8,-5,24,-34,47,12,4,29);
    face(0x657894,-8,-5,4,29,-20,31);
  } else if (type === "cherry") {
    for(let i=0;i<5;i++){
      const p=(u,v)=>turn(i*Math.PI*2/5,u,v);
      g.beginFill(i%2?0xf9b8c5:0xf6a6b8).moveTo(0,0)
        .bezierCurveTo(...p(-20,-10),...p(-21,-37),...p(-6,-46))
        .lineTo(...p(0,-40)).lineTo(...p(6,-46))
        .bezierCurveTo(...p(21,-37),...p(20,-10),0,0).endFill();
      oval(0xfff5db,...p(0,-12),2.6,2.6);
    }
    oval(0xf8c662,0,0,6,6);
  } else if (type === "maple") {
    g.lineStyle(4,0xdb5141).moveTo(-16,44).quadraticCurveTo(-3,38,0,15).lineStyle(0);
    for(let i=-3;i<=3;i++){
      const p=(u,v)=>{const [a,b]=turn(i*.67,u,v);return [a,b+12];};
      const length=60-Math.abs(i)*9;
      face(0xff735f,0,12,...p(-13,-length*.52),...p(0,-length),...p(13,-length*.52));
      face(0xe95543,0,12,...p(0,-length),...p(13,-length*.52));
    }
  } else if (type === "ginkgo") {
    g.lineStyle(5,0xedae27).moveTo(0,14).quadraticCurveTo(1,29,21,39).lineStyle(0);
    g.beginFill(0xffcc42).moveTo(0,17).quadraticCurveTo(-8,-4,-48,-6)
      .quadraticCurveTo(-45,-27,-28,-33).lineTo(-23,-27).lineTo(-24,-35)
      .quadraticCurveTo(-12,-41,-3,-39).lineTo(0,-27).lineTo(4,-39)
      .quadraticCurveTo(18,-40,30,-32).lineTo(27,-25).lineTo(34,-30)
      .quadraticCurveTo(46,-21,48,-6).quadraticCurveTo(11,-3,0,17).endFill();
    face(0xf6b932,0,17,-35,-12,-48,-6,-18,1);
  } else if (type === "moss") {
    oval(0x648643,0,12,49,16);
    for(const [u,v,r] of [[-25,4,21],[2,-6,28],[28,6,20],[-6,9,25]]){
      oval(0x83a840,u,v,r,r*.67);
      oval(0xb0cb54,u-3,v-5,r*.8,r*.42);
    }
  } else if(type==="lantern"){
    oval(0x735f4b,0,43,38,9);
    face(0x687888,-33,43,-22,31,-10,28,-10,4,10,4,10,28,22,31,33,43);
    face(0xa6b4bd,-10,5,0,5,0,30,-22,31,-10,28);
    face(0x849199,-23,7,-23,-19,23,-19,23,7);
    face(0xffda87,-14,0,-14,-16,14,-16,14,0);
    oval(0x8998a4,0,-40,8,9);
    face(0x556777,-44,-16,-24,-23,0,-38,24,-23,44,-16,38,-12,-38,-12);
    face(0x9aa9b6,-44,-16,-24,-23,0,-38,-7,-16);
  }
  return g;
}
