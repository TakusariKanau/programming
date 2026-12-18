// Compare local midnights, including sessions spanning midnight.
export function hasVisitors(state, day) {
  const start = new Date(day + "T00:00:00");
  const previous = new Date(start);
  previous.setDate(previous.getDate()-1);
  const end = new Date(start);
  end.setDate(end.getDate()+1);
  const returning = state.firstVisitAt < start || state.timers.some(t => t.startedAt < start);
  return returning && !state.timers.some(t =>
    t.startedAt < end && (t.completed ? t.elapsedMs > 0 && t.startedAt + t.elapsedMs > previous : true));
}

function artist(parent,x,y,scale) {
  const g = parent.addChild(new PIXI.Graphics());
  g.position.set(x,y);
  g.scale.set(scale);
  const oval=(c,x,y,w,h,a=1)=>g.beginFill(c,a).drawEllipse(x,y,w,h).endFill();
  const poly=(c,...pts)=>g.beginFill(c).drawPolygon(pts).endFill();
  return {g,oval,poly};
}

function shiba(parent,x,y,scale) {
  const {g,oval,poly}=artist(parent,x,y,scale);
  const cream=0xfff2d9, fur=0xdf823a, light=0xf2a34e, dark=0x402c28;
  oval(0x765035,-3,0,46,9,.2);
  // Curled tail, haunch, bib and paws.
  oval(cream,-32,-24,19,20);
  oval(light,-30,-21,18,18);
  oval(0xc86932,-29,-19,10,10);
  oval(cream,-34,-17,8,7);
  oval(fur,-5,-26,29,28);
  oval(0xc86833,-21,-15,17,15);
  oval(cream,5,-27,17,22);
  for(const dx of [-7,14]){
    oval(light,dx,-15,8,16);
    oval(cream,dx,-3,9,6);
  }
  oval(cream,-27,-2,11,5);
  oval(0xba4936,4,-45,24,7);
  oval(0xffca56,6,-39,4,5);
  // Upright ears and white cheek markings.
  for(const side of [-1,1]){
    const a=side*24+4;
    poly(fur,a-side*18,-81,a+side*5,-106,a+side*10,-68);
    poly(0x995039,a-side*9,-82,a+side*3,-96,a+side*5,-75);
  }
  oval(light,4,-69,35,29);
  g.beginFill(cream).moveTo(-31,-68).quadraticCurveTo(-21,-57,-10,-62)
    .quadraticCurveTo(5,-76,17,-62).quadraticCurveTo(29,-58,39,-68)
    .quadraticCurveTo(34,-40,4,-40).quadraticCurveTo(-24,-41,-31,-68).endFill();
  for(const a of [-10,20]){
    oval(cream,a,-81,5,2.8);
    oval(dark,a,-72,3.6,4.4);
    oval(0xffffff,a-1,-73.5,1.1,1.2);
  }
  oval(dark,5,-63,6,4);
  g.lineStyle(1.9,dark).moveTo(5,-61).lineTo(5,-57)
    .quadraticCurveTo(0,-51,-5,-57).moveTo(5,-57).quadraticCurveTo(10,-51,15,-57);
}

function sparrow(parent,x,y,scale) {
  const {g,oval,poly}=artist(parent,x,y,scale);
  oval(0x765035,0,0,28,5,.2);
  g.lineStyle(2.5,0x80503d);
  for(const a of [-10,5])g.moveTo(a,-14).lineTo(a,0).lineTo(a-8,0);
  g.lineStyle(0);
  poly(0x614133,5,-29,44,-35,36,-24,13,-14);
  oval(0xc48851,0,-24,26,19);
  oval(0xffedcc,-6,-21,19,16);
  oval(0x955331,-12,-39,18,17);
  oval(0xffefd7,-12,-34,17,11);
  poly(0x51352d,-29,-36,-40,-32,-28,-30);
  oval(0x392d2b,-20,-39,3.7,4);
  oval(0xffffff,-21,-40,1,1);
  oval(0x54332c,-8,-34,4.5,4);
  oval(0x432e2a,-21,-27,6,4);
  g.beginFill(0x885032).moveTo(-4,-29).quadraticCurveTo(8,-41,29,-20)
    .quadraticCurveTo(1,-11,-4,-29).endFill();
  g.lineStyle(3,0xf3c98b).moveTo(2,-30).lineTo(16,-25).moveTo(4,-24).lineTo(12,-21);
}

export function drawVisitors(parent,b) {
  const size=Math.min(b.width,b.height);
  const sand=0xfbf1e0, dent=0xb69672;
  // Stagger left and right prints along two separate curved trails.
  for(const dog of [true,false]){
    const count=dog?13:16;
    for(let i=0;i<count;i++){
      const t=i/(count-1), side=i%2?1:-1;
      const u=dog ? .99-.77*t : .01+.81*t;
      const v=dog ? .36+.39*t+.085*Math.sin(6*t) : .67-.43*t+.07*Math.sin(7*t);
      const dx=(dog?-.77:.81)*b.width;
      const dy=(dog?.39+.51*Math.cos(6*t):-.43+.49*Math.cos(7*t))*b.height;
      const angle=Math.atan2(dy,dx)+Math.PI/2;
      const k=size/390*(.78+.37*v);
      const shift=side*k*(dog?9:5);
      const {g,oval}=artist(parent,b.x+u*b.width+shift*Math.cos(angle),b.y+v*b.height+shift*Math.sin(angle),k);
      g.rotation=angle;
      if(dog){
        oval(sand,0,0,11,10,.92);
        oval(dent,0,3,5.6,4.2,.82);
        for(const x of [-6,-2,2,6]) oval(dent,x,Math.abs(x)>4?-2:-5,1.75,2.5,.86);
        oval(0xd7b892,-8,7,1.7,.9);
      } else {
        for(const [w,c] of [[4,sand],[1.5,dent]]){
          g.lineStyle(w,c).moveTo(0,4).lineTo(0,-7).moveTo(-5,-4).lineTo(0,0).lineTo(5,-4);
        }
      }
    }
  }
  shiba(parent,b.x+.126*b.width,b.y+.84*b.height,size/450);
  sparrow(parent,b.x+.908*b.width,b.y+.27*b.height,size/490);
}
