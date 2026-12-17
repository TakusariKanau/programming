// Ground units are screen pixels at mid-depth. The vertical vanishing point
// belongs to upright objects; the sand uses only the ground homography.
export function sandPlane({x,y,width,height}) {
  const cx=x+width/2, cy=y+height/2;
  const pitch=.39, k=.32/height;
  function scale(py) { return 1+k*(py-cy); }
  function ground(p) {
    const s=scale(p.y);
    return {x:(p.x-cx)/s,y:(p.y-cy)/(pitch*s)};
  }
  function project(p) {
    const s=1/Math.max(.25,1-k*pitch*p.y);
    return {x:cx+p.x*s,y:cy+pitch*p.y*s};
  }
  return {ground,project,scale};
}

// Trace equal-distance contours. A smooth union lets the outer rings join
// between stones, without crossing a second set of parallel lines.
export function sandContours(bounds, plane, rocks, spacing, stroke) {
  const {width:w,height:h,y:top}=bounds;
  const step=Math.min(3.5,Math.max(2.5,w/180)), cols=Math.ceil(w/step)+2;
  const rows=Math.ceil(h/step)+2, blend=spacing*1.65;
  function field(x,y) {
    const p=plane.ground({x,y});
    const flow=p.y+w*(.085*Math.sin(5*p.x/w+p.y/w)+.12*p.x/w);
    if(!rocks.length) return flow;
    let weight=0;
    for(const rock of rocks){
      const dx=p.x-rock.x, dy=p.y-rock.y;
      const rx=Math.max(.1,rock.rx ?? rock.r ?? 1);
      const ry=Math.max(.1,rock.ry ?? rock.r ?? 1);
      const r=Math.hypot(dx/rx,dy/ry)-1;
      weight+=Math.exp(-r/blend);
    }
    const distance=-blend*Math.log(weight);
    // Flow past the group instead of repeating rings to the edge of the garden.
    const t=Math.min(1,Math.max(0,(distance-4*spacing)/(6*spacing)));
    return distance + t*t*(3-2*t)*.12*p.x;
  }
  const links=new Map(), vertices=new Map();
  function join(a,b) {
    if(a===b) return;
    if(!links.has(a)) links.set(a,[]);
    if(!links.has(b)) links.set(b,[]);
    links.get(a).push(b);
    links.get(b).push(a);
  }
  const row=j=>Array.from({length:cols+1},(_,i)=>field((i-1)*step,top+(j-1)*step));
  let prev=row(0);
  for(let j=0;j<rows;j++){
    const next=row(j+1);
    for(let i=0;i<cols;i++){
      const a=prev[i],b=prev[i+1],c=next[i+1],d=next[i];
      const low=Math.min(a,b,c,d), high=Math.max(a,b,c,d);
      if(Math.floor(low/spacing)===Math.floor(high/spacing)) continue;
      const level=(Math.floor(low/spacing)+1)*spacing;
      if(rocks.length && level<=0) continue;
      const edges=[];
      const edge=(u,v,col,line,vertical)=>{
        if((u<level)===(v<level)) return;
        const id=2*(line*(cols+1)+col)+vertical;
        const t=(level-u)/(v-u);
        vertices.set(id,{x:(col-1+(vertical?0:t))*step,y:top+(line-1+(vertical?t:0))*step});
        edges.push(id);
      };
      edge(a,b,i,j,0); edge(b,c,i+1,j,1);
      edge(d,c,i,j+1,0); edge(a,d,i,j,1);
      if(edges.length===4 && ((a+b+c+d)/4<level)!==(a<level)) edges.push(edges.shift());
      for(let n=0;n+1<edges.length;n+=2) join(edges[n],edges[n+1]);
    }
    prev=next;
  }
  function trace(first){
    const points=[];
    let id=first;
    while(links.has(id)){
      points.push(vertices.get(id));
      const adjacent=links.get(id);
      links.delete(id);
      id=adjacent.find(key=>links.has(key));
      if(id===undefined && adjacent.includes(first) && points.length>2) points.push(points[0]);
    }
    if(points.length>1) stroke(points);
  }
  for(const [id,list] of links) if(list.length===1) trace(id);
  for(const id of links.keys()) trace(id);
}
