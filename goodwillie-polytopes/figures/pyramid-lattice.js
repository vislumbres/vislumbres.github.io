document.querySelectorAll("[data-pyramid]").forEach(figure => {
  const model = figure.querySelector(".pyramid-model");
  const diagram = figure.querySelector(".pyramid-diagram");
  const ranks = [[], [], [], [], []];
  const faces = new Map();
  const points = new Map();
  const dual = new Map();
  const fixedEdges = [];
  const isJosehedron = figure.dataset.pyramid === "josehedron";
  const prism = figure.dataset.pyramid === "triangular-prism";
  const square = !prism && !isJosehedron;
  const elongated = figure.dataset.pyramid !== "square";
  const base = square ? [..."ABCD"] : [..."ABC"];
  const rim = elongated ? (square ? [..."EFGH"] : [..."DEF"]) : base;
  const n = base.length;
  const letters = isJosehedron ? [..."ABCDEFGHIJKL"] : prism ? [...base,...rim] : [...base, ...(elongated ? rim : []), "P"];

  function add(rank, id, label, vertices) {
    const face = {rank, id, label, vertices};
    ranks[rank].push(face);
    faces.set(id, face);
  }
  function pair(a, b) {
    dual.set(a, b);
    dual.set(b, a);
  }
  function edgeId(a, b) { return [a, b].sort().join(""); }

  add(0, "empty", "empty face", []);
  letters.forEach((id, i) => {
    if (isJosehedron) {
      points.set(id,josehedron.vertices[i].map(v => v / 6.5));
      add(1,id,"vertex " + id,[id]);
      return;
    }
    const angle = 2 * Math.PI * (i % n) / n;
    points.set(id, id === "P" ? [0, 0, elongated ? 1.52 : 1.15] :
      [Math.cos(angle), Math.sin(angle), prism ? (i<n ? -.8 : .8) : i < n ? (elongated ? -1 : -.65) : .27]);
    add(1, id, id === "P" ? "apex P" : "vertex " + id, [id]);
  });
  function facet(id, label, vertices) {
    add(3, id, label, vertices);
    vertices.forEach((a, i) => {
      const b = vertices[(i + 1) % vertices.length];
      const edge = edgeId(a, b);
      if (!faces.has(edge)) add(2, edge, "edge " + edge, [a, b]);
    });
  }
  if (isJosehedron) {
    // Compose the notebook certificate with a symmetry of the solid.
    // This involution pairs every edge with a distinct edge.
    const symmetry = "CDBAHGEFLKIJ";
    const certificate = "BGEDACFHIJKL";
    josehedron.facets.forEach((cycle,i) => {
      facet("facet"+letters[i],"facet "+cycle,[...cycle]);
      pair(letters[i],"facet"+certificate[letters.indexOf(symmetry[i])]);
    });
  } else {
    facet("base", "base " + base.join(""), [...base].reverse());
    if (prism) facet("cap","triangular end",rim);
    else pair("P", "base");
  }
  for (let i = 0; !isJosehedron && i < n; i++) {
    const j = (i + 1) % n;
    const oppositeIndex = (n - i) % n;
    if (elongated) {
      const wall = [base[i], base[j], rim[j], rim[i]];
      facet("wall" + i, "facet " + wall.join(""), wall);
      if (prism) continue;
      pair(rim[oppositeIndex], "wall" + i);
    }
    const roof = [rim[i], rim[j], "P"];
    facet("roof" + i, "facet " + roof.join(""), roof);
    pair(base[oppositeIndex], "roof" + i);
  }
  add(4, "whole", "whole solid", letters);
  if (!prism) pair("empty", "whole");
  if (!prism) for (const edge of ranks[2]) {
    const [a, b] = edge.vertices.map(v => faces.get(dual.get(v)));
    const common = a.vertices.filter(v => b.vertices.includes(v));
    dual.set(edge.id, edgeId(...common));
  }
  const covers = [];
  for (let rank = 0; rank < 4; rank++) {
    for (const lower of ranks[rank]) {
      for (const upper of ranks[rank + 1]) {
        if (lower.vertices.every(v => upper.vertices.includes(v))) covers.push([lower.id, upper.id]);
      }
    }
  }
  if (prism) {
    // A half-turn exchanges the triangular ends and fixes AD setwise.
    ranks[1] = [..."CBADFE"].map(id=>faces.get(id));
    ranks[2] = ["BC","CF","AC","AB","AD","DF","DE","BE","EF"].map(id=>faces.get(id));
    ranks[3] = ["base","wall2","wall1","wall0","cap"].map(id=>faces.get(id));
  } else {
    // A half-turn of the square base fixes only the apex and base facet
    // among proper faces. Put each other face opposite its rotated partner
    // on the same row: this realizes the rotation as a left-right reflection.
    const turn = new Map([["P","P"]]);
    if (isJosehedron) {
      // (x,y,z) -> (x,-y,-z) fixes the edges AB and CD setwise.
      letters.forEach((id,i) => turn.set(id,"BADCFEHGJILK"[i]));
    } else {
      for (const ring of [base, rim]) ring.forEach((id,i) => turn.set(id,ring[(i+2)%4]));
    }
    const bySet = new Map([...faces.values()].map(f => [[...f.vertices].sort().join(""),f]));
    function mirror(f) {
      return bySet.get(f.vertices.map(v => turn.get(v)).sort().join(""));
    }
    const first = isJosehedron ? [..."IAGEKC"] : elongated ? [..."AEBF"] : [..."AB"];
    const left = first.map(v => faces.get(v));
    ranks[1] = [...left, ...(isJosehedron ? [] : [faces.get("P")]), ...left.map(mirror).reverse()];
    // Duality commutes with this base rotation. Align each vertex with its
    // dual facet while preserving left-right symmetry on both rows.
    ranks[3] = ranks[1].map(v => faces.get(dual.get(v.id)));
    {
      const rank = 2;
      const position = f => f.vertices.reduce((sum,id) =>
        sum + ranks[1].findIndex(v => v.id === id),0) / f.vertices.length;
      const ordered = [...ranks[rank]].sort((a,b) => position(a)-position(b));
      const seen = new Set(), side = [], middle = [];
      for (const face of ordered) {
        if (seen.has(face.id)) continue;
        const partner = mirror(face);
        seen.add(partner.id);
        (partner === face ? middle : side).push(face);
      }
      ranks[rank] = [...side, ...middle, ...side.map(mirror).reverse()];
      fixedEdges.push(...middle.map(f => f.id));
    }
  }

  function svg(parent, tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  }
  const nodes = new Map();
  const links = [];
  const locations = new Map();
  const rowNames = ["Empty", "Vertices", "Edges", "Facets", "Whole"];
  ranks.forEach((row, rank) => {
    const y = 202 - rank * 45;
    svg(diagram, "text", {x: 2, y: y + 4}).textContent = rowNames[rank];
    const spacing = Math.min(29, 320 / Math.max(1, row.length - 1));
    row.forEach((f, i) => {
      const axial = fixedEdges.indexOf(f.id);
      locations.set(f.id, axial < 0 ? [216 + (i - (row.length-1)/2) * spacing, y] :
        [216, y + (axial - (fixedEdges.length-1)/2)*18]);
    });
  });
  for (const [a,b] of covers) {
    const [x1,y1] = locations.get(a), [x2,y2] = locations.get(b);
    links.push([a,b,svg(diagram,"line",{x1,y1,x2,y2,stroke:"var(--node)"})]);
  }
  for (const row of [...ranks].reverse()) for (const f of row) {
    const [cx,cy] = locations.get(f.id);
    const g = svg(diagram, "g", {"data-face":f.id, tabindex:0, role:"button","aria-label":f.label});
    svg(g, "circle", {cx,cy,r:Math.min(14,160 / Math.max(1,row.length-1)),fill:"transparent"});
    nodes.set(f.id, svg(g,"circle",{class:"node",cx,cy,r:4}));
  }

  const initialYaw = .38, initialPitch = prism ? .38 : .18;
  const initialFace = isJosehedron ? "D" : prism ? "BE" : "P";
  let yaw = initialYaw, pitch = initialPitch, pinned = null, current = initialFace, drag = null;
  let projected, overlay;
  function drawFace(parent, f, style) {
    const positions = f.vertices.map(v => projected.get(v));
    const coords = positions.map(([x,y]) => [x,y].join(",")).join(" ");
    if (f.rank === 3) return svg(parent,"polygon",{points:coords,...style});
    if (f.rank === 2) return svg(parent,"polyline",{points:coords,fill:"none",...style});
    const [cx, cy] = positions[0];
    return svg(parent,"circle",{cx,cy,...style});
  }
  function drawModel() {
    model.replaceChildren();
    projected = new Map();
    for (const [id,[x,y,z]] of points) {
      const across = x*Math.cos(yaw) - y*Math.sin(yaw);
      const toward = x*Math.sin(yaw) + y*Math.cos(yaw);
      projected.set(id,[105 + 63*across, 123 - 63*(z*Math.cos(pitch)-toward*Math.sin(pitch)),
        toward*Math.cos(pitch) + z*Math.sin(pitch)]);
    }
    const depth = f => f.vertices.reduce((sum,v) => sum + projected.get(v)[2],0)/f.vertices.length;
    for (const f of [...ranks[3]].sort((a,b) => depth(a)-depth(b))) {
      drawFace(model,f,{"data-face":f.id,fill:"var(--surface)","fill-opacity":.47,
        stroke:"var(--ink)","stroke-width":1,"stroke-opacity":.65});
    }
    for (const e of ranks[2]) drawFace(model,e,{"data-face":e.id,stroke:"transparent","stroke-width":8});
    for (const v of ranks[1]) {
      drawFace(model,v,{r:2.3,fill:"var(--ink)","pointer-events":"none"});
      drawFace(model,v,{"data-face":v.id,r:5.5,fill:"transparent"});
    }
    overlay = svg(model,"g",{"pointer-events":"none"});
    paint();
  }
  function highlight(f, color) {
    if (f.rank === 0) return;
    if (f.rank === 4) {
      ranks[3].forEach(facet => drawFace(overlay,facet,{fill:color,"fill-opacity":.12,stroke:color}));
    } else if (f.rank === 3) {
      drawFace(overlay,f,{fill:color,"fill-opacity":.28,stroke:color,"stroke-width":2.5});
    } else if (f.rank === 2) {
      drawFace(overlay,f,{stroke:color,"stroke-width":3.5,"stroke-linecap":"round"});
    } else {
      drawFace(overlay,f,{r:5,fill:color,stroke:"var(--paper)","stroke-width":1.5});
    }
  }
  function paint() {
    const partner = dual.get(current);
    const color = id => id === current ? "var(--selected)" : id === partner ? "var(--paired)" : "";
    for (const [id,node] of nodes) {
      node.setAttribute("fill", color(id) || "var(--node)");
      node.setAttribute("r",color(id) ? 6 : 3.8);
      node.parentNode.setAttribute("aria-pressed",String(pinned === id));
    }
    for (const [a,b,line] of links) {
      const ink = color(a) || color(b);
      line.setAttribute("stroke",ink || "var(--node)");
      line.setAttribute("stroke-opacity",ink ? .72 : .35);
    }
    overlay.replaceChildren();
    // Highlight facets first so an incident edge or vertex stays visible.
    (prism ? [current] : [current, partner]).sort((a,b) => faces.get(b).rank-faces.get(a).rank)
      .forEach(id => highlight(faces.get(id),color(id)));
    if (prism) {
      const names = ["Empty face","Vertex","Edge","Facet","Whole prism"];
      const groups = ["empty face","vertices","edges","facets","whole prism"];
      const rank = faces.get(current).rank;
      const counts = [covers.filter(([,b])=>b===current).length,covers.filter(([a])=>a===current).length];
      const neighbors = [rank-1,rank+1].flatMap((r,i)=>counts[i] ? [counts[i]+" "+groups[r]+(i?" above":" below")] : []);
      figure.querySelector('[data-role="face"]').textContent = names[rank];
      figure.querySelector(".prism-neighbors").textContent = neighbors.join(" · ");
    }
  }
  function select(id) { if (id && current !== id) { current = id; paint(); } }
  function hold(id) {
    if (!id) return;
    pinned = pinned === id ? null : id;
    current = id;
    paint();
  }
  const faceAt = target => target.closest("[data-face]")?.dataset.face;
  figure.addEventListener("pointerover", e => { if (!pinned && !drag) select(faceAt(e.target)); });
  diagram.addEventListener("focusin", e => { pinned = null; select(faceAt(e.target)); });
  diagram.addEventListener("click", e => hold(faceAt(e.target)));
  diagram.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hold(faceAt(e.target)); }
  });
  model.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = {x:e.clientX,y:e.clientY,yaw,pitch,id:faceAt(e.target),moved:false};
    model.setPointerCapture(e.pointerId);
  });
  model.addEventListener("pointermove", e => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    drag.moved = true;
    yaw = drag.yaw + dx*.013;
    pitch = Math.max(-1.5, Math.min(1.5, drag.pitch + dy*.013));
    drawModel();
  });
  model.addEventListener("pointerup", e => {
    if (!drag || !e.isPrimary) return;
    if (!drag.moved) hold(drag.id);
    drag = null;
  });
  model.addEventListener("lostpointercapture", () => { drag = null; });
  figure.querySelector("button").addEventListener("click", () => {
    pinned = null; current = initialFace; yaw = initialYaw; pitch = initialPitch; drawModel();
  });
  drawModel();
});
