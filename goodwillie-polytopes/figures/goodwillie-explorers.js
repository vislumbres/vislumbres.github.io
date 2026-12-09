document.querySelectorAll("[data-goodwillie]").forEach(figure => {
  const n = Number(figure.dataset.goodwillie), data = goodwillieData[n];
  const atlas = n === 4;
  const diagram = figure.querySelector(".gw-hasse"), gallery = figure.querySelector(".gw-models");
  const names = n===3 ? ["Empty","Vertex","Edge","Facet","Whole"] : ["Empty","Vertex","Edge","Ridge","Facet","Whole"];
  const rows = names.map((_,r)=>data.rank.flatMap((v,i)=>v===r-1 ? [i] : []));
  const initial = atlas ? data.scenes[0].parent : data.scenes[0].vertices[0];
  // Same orthographic camera and handedness as the paper subdivision export.
  const startAngle = atlas ? -.65 : Math.atan2(1.65,1);
  const startTilt = atlas ? .36 : Math.atan2(.28,Math.hypot(1.65,1));
  let active = initial, pinned = null, angle = startAngle, tilt = startTilt;
  const scenes = [], nodes = [], lines = [];
  function svg(parent,tag,attrs) {
    const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    parent.append(el); return el;
  }
  const label = id => names[data.rank[id]+1] + (rows[data.rank[id]+1].length>1 ? " "+(rows[data.rank[id]+1].indexOf(id)+1) : "");
  const width=420, center=atlas?210:235, step=atlas?88:43;
  diagram.setAttribute("viewBox",`0 0 ${width} ${step*(n+1)+(atlas?64:32)}`);
  const loc=[];
  rows.forEach((row,r)=>{
    const y=(n+1-r)*step+(atlas?38:16);
    const fixed=row.filter(i=>i===data.mirror[i]), left=row.filter(i=>i<data.mirror[i]);
    const rowsPerBand=atlas?Math.max(1,Math.ceil(left.length/10)):1;
    const cols=Math.ceil(left.length/rowsPerBand);
    left.forEach((id,i)=>{
      const col=i%cols, line=Math.floor(i/cols);
      const dx=(col+1)*(atlas?193:165)/Math.max(cols,1);
      const dy=(line-(rowsPerBand-1)/2)*13;
      loc[id]=[center-dx,y+dy]; loc[data.mirror[id]]=[center+dx,y+dy];
    });
    fixed.forEach((id,i)=>loc[id]=[center,y+(i-(fixed.length-1)/2)*12]);
    const titles=["Empty","Vertices","Edges",...(atlas?["Ridges"]:[]),"Facets","Whole"];
    svg(diagram,"text",{x:3,y:y+(atlas?-29:4)}).textContent=titles[r];
  });
  for(const [a,b] of data.covers) {
    const [x1,y1]=loc[a], [x2,y2]=loc[b];
    lines.push([a,b,svg(diagram,"line",{x1,y1,x2,y2})]);
  }
  for(const row of [...rows].reverse()) for(const id of row) {
    const [cx,cy]=loc[id], g=svg(diagram,"g",{"data-id":id,tabindex:0,role:"button","aria-label":label(id)});
    svg(g,"circle",{cx,cy,r:atlas?6:7,fill:"transparent"});
    nodes[id]=svg(g,"circle",{cx,cy,r:atlas?2.8:3.6,class:"gw-node"});
  }

  function makeScene(parent,s,index) {
    let host=parent;
    if(atlas) {
      host=document.createElement("button"); host.type="button"; host.dataset.id=s.parent;
      host.setAttribute("aria-label",s.kind+" facet "+index); parent.append(host);
    }
    const drawing=svg(host,"svg",{viewBox:"-100 -100 200 200",role:atlas?"presentation":"group",
      "aria-label":atlas?"": "Rotatable G₃"});
    const middle=[0,1,2].map(i=>s.xyz.reduce((v,p)=>v+p[i],0)/s.xyz.length);
    const xyz=s.xyz.map(p=>p.map((v,i)=>v-middle[i]));
    const scale=86/Math.max(...xyz.map(p=>Math.hypot(...p)));
    const scene={s,drawing,host,xyz,scale,parts:new Map()}; scenes.push(scene); drawScene(scene);
    return scene;
  }
  function drawScene(scene) {
    const {drawing,s,xyz,scale,parts}=scene;
    drawing.replaceChildren();parts.clear();
    const pts=xyz.map(([x,y,z])=>{
      const u=x*Math.cos(angle)-z*Math.sin(angle), d=x*Math.sin(angle)+z*Math.cos(angle);
      return [(atlas ? 1 : -1)*scale*u,scale*(-y*Math.cos(tilt)+d*Math.sin(tilt)),y*Math.sin(tilt)+d*Math.cos(tilt)];
    });
    const depth=ids=>ids.reduce((v,i)=>v+pts[i][2],0)/ids.length;
    function path(ids){return ids.map(i=>pts[i].slice(0,2).join(",")).join(" ");}
    for(const [id,ids] of [...s.polygons].sort((a,b)=>depth(a[1])-depth(b[1]))) {
      const el=svg(drawing,"polygon",{points:path(ids),class:"gw-surface","data-id":id});
      parts.set(id,el);
    }
    for(const [id,ids] of s.edges) {
      const el=svg(drawing,"polyline",{points:path(ids),class:"gw-edge","data-id":id});
      parts.set(id,el);
      if(!atlas)svg(drawing,"polyline",{points:path(ids),stroke:"transparent","stroke-width":7,"data-id":id});
    }
    s.vertices.forEach((id,i)=>{
      const [cx,cy]=pts[i];
      const el=svg(drawing,"circle",{cx,cy,r:atlas?2:2.4,class:"gw-point","data-id":id});
      parts.set(id,el);
      if(!atlas)svg(drawing,"circle",{cx,cy,r:5,fill:"transparent","data-id":id});
    });
    scene.overlay=svg(drawing,"g",{"pointer-events":"none","aria-hidden":"true"});
  }
  if(atlas) {
    for(const [kind,title] of [["cube","Cubes"],["triangular prism","Triangular prisms"],["tetrahedron","Tetrahedra"]]){
      const group=data.scenes.filter(s=>s.kind===kind);
      const heading=document.createElement("h4"); heading.textContent=`${title} (${group.length})`;gallery.append(heading);
      const grid=document.createElement("div");grid.className="gw-grid"; gallery.append(grid);
      group.forEach((s,i)=>makeScene(grid,s,i+1));
    }
  } else makeScene(gallery,data.scenes[0],0);

  function paint() {
    const dual=data.dual[active], whole=data.rank.length-1;
    const state=id=>id===active?"selected":id===dual?"paired":"";
    nodes.forEach((el,id)=>{el.dataset.state=state(id);el.parentNode.setAttribute("aria-pressed",String(id===pinned));});
    for(const [a,b,el] of lines) el.dataset.state=state(a)||state(b);
    const ids=[active,dual].sort((a,b)=>data.rank[b]-data.rank[a]);
    for(const scene of scenes) {
      const {s,host,parts,overlay}=scene;overlay.replaceChildren();
      if(atlas)host.setAttribute("aria-pressed",String(s.parent===pinned));
      for(const id of ids) {
        const all=id===whole || id===s.parent;
        const targets=all ? s.polygons.map(([key])=>parts.get(key)) : [parts.get(id)];
        for(const source of targets) if(source) {
          const el=source.cloneNode(false);el.removeAttribute("data-id");
          el.dataset.state=state(id);overlay.append(el);
          if(el.tagName==="circle")el.setAttribute("r",atlas?8:4.8);
        }
      }
    }
  }
  function target(el) {
    const hit=(atlas && gallery.contains(el)) ? el.closest("button[data-id]") : el.closest("[data-id]");
    return hit ? Number(hit.dataset.id) : null;
  }
  let drag=null, skipClick=false;
  figure.addEventListener("pointerover",e=>{const id=target(e.target);if(!drag&&pinned===null&&id!==null&&id!==active){active=id;paint();}});
  figure.addEventListener("focusin",e=>{const id=target(e.target);if(id!==null){active=id;pinned=null;paint();}});
  function hold(el){const id=target(el);if(id!==null){active=id;pinned=pinned===id?null:id;paint();}}
  figure.addEventListener("click",e=>{if(!skipClick)hold(e.target);skipClick=false;});
  diagram.addEventListener("keydown",e=>{if([" ","Enter"].includes(e.key)){e.preventDefault();hold(e.target);}});
  if(!atlas) {
    const scene=scenes[0], drawing=scene.drawing;
    drawing.addEventListener("pointerdown",e=>{
      if(e.button!==0 || !e.isPrimary)return;
      drag={x:e.clientX,y:e.clientY,angle,tilt,moved:false,id:target(e.target)};
      drawing.setPointerCapture(e.pointerId);
    });
    drawing.addEventListener("pointermove",e=>{
      if(!drag || !e.isPrimary)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved && Math.hypot(dx,dy)<4)return;
      drag.moved=true;angle=drag.angle+dx*.012;tilt=Math.max(-1.5,Math.min(1.5,drag.tilt+dy*.012));
      drawScene(scene);paint();
    });
    drawing.addEventListener("pointerup",()=>{if(drag&&!drag.moved&&drag.id!==null){active=drag.id;pinned=pinned===active?null:active;paint();}drag=null;skipClick=true;});
    drawing.addEventListener("lostpointercapture",()=>{drag=null;});
  }
  figure.querySelector(".gw-help button").addEventListener("click",()=>{
    active=initial;pinned=null;angle=startAngle;tilt=startTilt;if(!atlas)drawScene(scenes[0]);paint();
  });
  paint();
});
