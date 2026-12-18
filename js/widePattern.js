// Fit the projected motif before offsetting the teeth, so spacing is measured
// in screen pixels. Keep the tap's depth and limit rotation for open strokes.
export function fitPattern(points, bounds, anchor, closed, spacing, passes = 1) {
  const { width, height, x, y } = bounds;
  const bandWidth = spacing * 4 * passes;
  const margin = bandWidth/2+1;
  const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
  const minX=Math.min(...xs), minY=Math.min(...ys);
  const spanX=Math.max(...xs)-minX || 1, spanY=Math.max(...ys)-minY || 1;
  const w=closed ? width-bandWidth+spacing+1 : width+bandWidth;
  const h=Math.min(height-2*margin,Math.max(height*(closed ? .58 : .16),w*spanY/spanX));
  const top=y+margin+(height-h-2*margin)*anchor.y;
  let path=points.map(p=>({
    x:x+(width-w)/2+(p.x-minX)*w/spanX,
    y:top+(p.y-minY)*h/spanY
  }));

  // Redistribute samples by arc length before rounding sharp bends.
  const n=path.length;
  function redistribute(path){
    if(closed) path.push(path[0]);
    const lengths=[0];
    for(let i=1;i<path.length;i++){
      lengths.push(lengths[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y));
    }
    const step=lengths.at(-1)/(closed?n:n-1);
    let j=1;
    return Array.from({length:n},(_,i)=>{
      const target=i*step;
      while(j<lengths.length-1 && lengths[j]<target) j++;
      const t=(target-lengths[j-1])/(lengths[j]-lengths[j-1] || 1);
      const a=path[j-1], b=path[j];
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    });
  }
  path=redistribute(path);
  // Round only bends with less clearance than the outermost tooth.
  // Equal arc-length samples prevent bunching near petal tips.
  for(let pass=0;pass<320;pass++){
    if(pass && pass%4===0) path=redistribute(path);
    let changed=false;
    const next=path.map((p,i)=>{
      if(!closed && (i===0 || i===n-1)) return p;
      const a=path[(i+n-1)%n], b=path[(i+1)%n];
      const u=Math.hypot(p.x-a.x,p.y-a.y),v=Math.hypot(b.x-p.x,b.y-p.y);
      const chord=Math.hypot(b.x-a.x,b.y-a.y);
      const cross=Math.abs((p.x-a.x)*(b.y-p.y)-(b.x-p.x)*(p.y-a.y));
      const tight=2*cross*bandWidth*.525>u*v*chord;
      if(!tight && pass>3) return p;
      changed=true;
      const t=tight ? .23 : .16;
      return {x:p.x+t*(a.x+b.x-2*p.x),y:p.y+t*(a.y+b.y-2*p.y)};
    });
    path=next;
    if(!changed) break;
  }
  const left=Math.min(...path.map(p=>p.x)), right=Math.max(...path.map(p=>p.x));
  for(const p of path) p.x=x+(width-w)/2+(p.x-left)*w/(right-left);
  if(closed){
    let first=0, best=Infinity;
    path.forEach((p,i)=>{
      const d=Math.hypot(p.x-x-anchor.x*width,p.y-y-anchor.y*height);
      if(d<best){first=i;best=d;}
    });
    return path.slice(first).concat(path.slice(0,first));
  }
  if((path[0].x<path.at(-1).x)!==(anchor.x<.5)) path.reverse();
  return path;
}
