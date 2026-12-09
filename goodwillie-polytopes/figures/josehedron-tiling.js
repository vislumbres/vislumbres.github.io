(() => {
  const model = document.querySelector("#josehedron .pyramid-model");
  const dialog = document.getElementById("josehedron-tiling");
  const canvas = dialog.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const cycles = josehedron.facets.map(s => [...s].map(v => v.charCodeAt(0)-65));
  const lifetime = 10000;
  let frame, timeout, start, tiles, width, height, lastDraw;
  const radius = 108;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0);
  const sub = (a,b) => a.map((v,i) => v-b[i]);

  // Hue, saturation and midtone lightness for each material. Facing and
  // distance change its shading, while the material stays with the cell.
  const palettes = {
    mineral: [[168,46,34],[177,51,33],[154,35,40],[188,45,36],[44,49,49]],
    amethyst: [[261,38,45],[277,34,44],[247,40,51],[231,39,49],[322,30,56]],
    ember: [[12,51,43],[22,48,47],[8,39,40],[32,56,50],[191,29,39]],
  };
  const requested = new URLSearchParams(location.search).get("tiling");
  const palette = Object.hasOwn(palettes,requested) ? palettes[requested] : palettes.mineral;
  const shapes = josehedron.orientations.map(axes => {
    const points = josehedron.vertices.map(v => axes.map(a => Math.sign(a)*v[Math.abs(a)-1]));
    const faces = cycles.map(ids => {
      const [p,q,r] = ids.map(i => points[i]);
      const a = sub(q,p), b = sub(r,p);
      const n = [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const sign = Math.sign(dot(n,p));
      const normal = n.map(c => sign*c/Math.hypot(...n));
      const offset = dot(normal,p);
      // Across a Voronoi wall the next seed is the reflection of this seed.
      const neighbor = normal.map(c => Math.round(2*offset*c));
      const midpoint = [0,1,2].map(i=>ids.reduce((s,v)=>s+points[v][i],0)/ids.length);
      return {ids,normal,offset,neighbor,midpoint};
    });
    return {points,faces};
  });

  function prepareTiles() {
    if (tiles) return;
    tiles = [];
    const byCenter = new Map();
    const periods = Math.ceil(radius/24)+1;
    for (let i=-periods;i<=periods;i++) for (let j=-periods;j<=periods;j++) {
      for (let k=-periods;k<=periods;k++) josehedron.sites.forEach(([x,y,z,orientation],index) => {
        const center = [24*i+3*x-3,24*j+3*y,24*k+3*z-18];
        const distance = Math.hypot(...center);
        if(distance>radius) return;
        const shape = shapes[orientation-1];
        const seed = Math.abs(i*61+j*37+k*59+index*23);
        const material = palette[seed%11===0 ? 4 : seed%4];
        const tile = {center,distance,shape,material};
        byCenter.set(center.join(),tile);
        tiles.push(tile);
      });
    }
    for(const tile of tiles) {
      tile.neighbors = tile.shape.faces.map(f =>
        byCenter.get(tile.center.map((v,i)=>v+f.neighbor[i]).join()));
    }
    const seed = byCenter.get("0,0,0");
    const ring = new Set(seed.neighbors);
    // Begin with direct neighbors; show a camera-facing attachment first.
    const openingOrder = tile => tile===seed ? 0 : ring.has(tile) ? 1 : 2;
    tiles.sort((a,b)=>openingOrder(a)-openingOrder(b) || a.distance-b.distance ||
      dot(b.center,[.4,.75,.5])-dot(a.center,[.4,.75,.5]));
    const ringEnd = ring.size;
    const firstWaveEnd = 125 + (ringEnd-1)*148 - 3*(ringEnd-1)*(ringEnd-2);
    tiles.forEach((tile,i)=>{
      if(i===0) {
        tile.start = -150; tile.duration = 150; tile.anchor = [0,0,0];
      } else {
        let arrival;
        if(i<=ringEnd) {
          const j=i-1;
          arrival=125+j*148-3*j*(j-1);
        } else {
          // Cell count grows roughly as radius cubed. Stagger individual
          // arrivals even when an entire shell has identical seed distances.
          const r=(Math.cbrt(i)-Math.cbrt(ringEnd))/(Math.cbrt(tiles.length-1)-Math.cbrt(ringEnd));
          const t=2*r/(.62+Math.sqrt(.62*.62+1.52*r));
          arrival=firstWaveEnd+(7110-firstWaveEnd)*t;
        }
        let parent;
        tile.neighbors.forEach((neighbor,j)=>{
          if(neighbor?.end!==undefined && (!parent || neighbor.end<parent.end)) {
            parent={end:neighbor.end,face:tile.shape.faces[j]};
          }
        });
        tile.anchor=parent.face.midpoint;
        tile.start=Math.max(arrival,parent.end);
        tile.duration=i<=ringEnd ? 143-5*i : 132;
      }
      tile.end=tile.start+tile.duration;
    });
    if(palette===palettes.mineral) {
      // One accent of each hue in the growing cluster, one on its outer shell.
      const accents=[
        [[13,56,50],[12,18,9],[57,79,44]],
        [[26,61,51],[-16,26,24],[20,98,37]],
        [[269,36,50],[29,42,14],[33,72,72]],
      ];
      for(const [color,...targets] of accents) for(const target of targets) {
        let closest, best=Infinity;
        for(const tile of tiles) {
          if(tile.accent || (Math.hypot(...target)>80 && tile.neighbors.every(Boolean))) continue;
          const delta=sub(tile.center,target), d=dot(delta,delta);
          if(d<best) { best=d; closest=tile; }
        }
        closest.material=color; closest.accent=true;
      }
    }
  }
  function prepare() {
    prepareTiles();
    width = dialog.clientWidth; height = dialog.clientHeight;
    const density = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.round(width*density); canvas.height = Math.round(height*density);
    ctx.setTransform(density,0,0,density,0,0);
    lastDraw = -Infinity;
  }

  function renderCluster(time, t) {
    const angle = -.58+.23*t, elevation = .48+.09*t;
    const right = [Math.cos(angle),Math.sin(angle),0];
    const eye = [-Math.sin(angle)*Math.cos(elevation),Math.cos(angle)*Math.cos(elevation),Math.sin(elevation)];
    const up = [Math.sin(angle)*Math.sin(elevation),-Math.cos(angle)*Math.sin(elevation),Math.cos(elevation)];
    const cameraDistance = 181-22*t;
    const camera = eye.map(v=>v*cameraDistance);
    const focal = Math.max(width,height)*1.1;
    const surface = [];
    for(const tile of tiles) {
      if(tile.start>=time || (tile.end<=time && tile.neighbors.every(n=>n && n.end<=time))) continue;
      const toEye = sub(camera,tile.center);
      surface.push({tile,toEye,depth:dot(toEye,toEye)});
    }
    // A ray crosses a Voronoi bisector from the nearer seed's side.
    // Distance to the camera therefore gives a valid back-to-front order.
    surface.sort((a,b)=>b.depth-a.depth);
    ctx.clearRect(0,0,width,height);
    for(const {tile,toEye} of surface) {
      const phase=Math.min(1,(time-tile.start)/tile.duration);
      const size=phase*phase*(3-2*phase);
      const visible = tile.shape.faces.filter((face,i)=>
        (size<1 || !tile.neighbors[i] || tile.neighbors[i].end>time) &&
        dot(face.normal,toEye)>size*face.offset+(1-size)*dot(face.normal,tile.anchor));
      if (!visible.length) continue;
      const screen = tile.shape.points.map(p=>{
        const world=p.map((v,i)=>tile.center[i]+size*v+(1-size)*tile.anchor[i]);
        const k=focal/(cameraDistance-dot(world,eye));
        return [width/2+k*dot(world,right),height/2-k*dot(world,up)];
      });
      const [h,s,l]=tile.material;
      const depthLight=dot(tile.center,eye)/radius*5;
      for(const face of visible) {
        const light=dot(face.normal,[-.56,-.27,.78]);
        ctx.beginPath();
        face.ids.forEach((v,i)=>{const [x,y]=screen[v]; if(i) ctx.lineTo(x,y); else ctx.moveTo(x,y);});
        ctx.closePath();
        ctx.fillStyle=`hsl(${h-7*light} ${s}% ${l+light*20+depthLight}%)`;
        ctx.fill();
        ctx.lineWidth=.7;ctx.strokeStyle=`hsl(${h} ${s*.7}% ${l+light*12-13}%)`;
        ctx.stroke();
      }
    }
  }
  function draw(now) {
    const elapsed = now-start;
    if (elapsed>=lifetime) { dialog.close(); return; }
    const progress = reduced.matches ? 1 : Math.min(1,elapsed/7300);
    if (now-lastDraw>=32) {
      lastDraw = now;
      renderCluster(reduced.matches ? Infinity : elapsed,
        reduced.matches ? 1 : Math.min(1,elapsed/9000));
    }
    if (!reduced.matches) dialog.style.opacity=String(Math.min(1,(lifetime-elapsed)/550,(elapsed+80)/160));
    if (!reduced.matches || progress<1) frame=requestAnimationFrame(draw);
  }
  function resize() {
    if (dialog.open) { prepare(); cancelAnimationFrame(frame); frame=requestAnimationFrame(draw); }
  }
  function open() {
    if (dialog.open || !ctx) return;
    previousTap = null;
    dialog.style.opacity="1"; dialog.showModal();
    prepare(); start=performance.now(); draw(start);
    timeout=setTimeout(() => { if(dialog.open) dialog.close(); },lifetime);
    window.addEventListener("resize",resize);
  }
  dialog.querySelector("button").addEventListener("click",() => dialog.close());
  dialog.addEventListener("close",() => {
    clearTimeout(timeout); cancelAnimationFrame(frame); window.removeEventListener("resize",resize);
    canvas.width=canvas.height=1;
  });
  model.addEventListener("dblclick",open);
  model.addEventListener("keydown",e => {
    if(e.target===model && e.key==="Enter" && !e.repeat){e.preventDefault();open();}
  });
  let previousTap = null, down = null;
  model.addEventListener("pointerdown",e => {
    if (e.pointerType==="touch" && e.isPrimary) down=[e.clientX,e.clientY];
  });
  model.addEventListener("pointerup",e => {
    if(e.pointerType!=="touch" || !e.isPrimary || !down) return;
    const [x,y]=down; down=null;
    if(Math.hypot(e.clientX-x,e.clientY-y)>8){ previousTap=null; return; }
    const now=performance.now();
    if(previousTap && now-previousTap.time<420 && Math.hypot(x-previousTap.x,y-previousTap.y)<24) open();
    else previousTap={time:now,x,y};
  });
  model.addEventListener("pointercancel",() => { down=previousTap=null; });
  if ("requestIdleCallback" in window) window.requestIdleCallback(prepareTiles);
})();
