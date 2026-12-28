"use strict";
const $ = id => document.getElementById(id);
const LEVELS = {b:["Beginner","#178048"],i:["Intermediate","#cf2436"],a:["Advanced","#16181c"],e:["Expert","#7a2fc0"]};
const MOUNTAINS = {West:"West Mt.",East:"East Mt.",Isola:"Mt. Isola",Other:"Not on the resort's list"};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---------- Map ---------- */
const HOME = {center:[140.885,42.752],zoom:12.6,pitch:60,bearing:0};
const TALLER = 1.3;                                  // vertical exaggeration, mentioned in the page footer
const TILT = 62;
const gsi = 'Map: <a href="https://maps.gsi.go.jp/development/ichiran.html">GSI Japan</a>';
const raster = (id,ext) => ({type:"raster",tiles:[`https://cyberjapandata.gsi.go.jp/xyz/${id}/{z}/{x}/{y}.${ext}`],tileSize:256,minzoom:5,maxzoom:18,attribution:gsi});
const dem = () => ({type:"raster-dem",encoding:"terrarium",tiles:["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],tileSize:256,maxzoom:14,attribution:'<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a>'});
const empty = {type:"FeatureCollection",features:[]};
const wide = matchMedia("(min-width:760px)");
const isUn = ["==",["get","un"],true], isArea = ["==",["get","area"],true];
let map = null, ready = false, flat = false, photo = false;
try {
  map = new maplibregl.Map({container:"map",...HOME,minZoom:10.5,maxZoom:18,maxPitch:80,attributionControl:false,
    style:{version:8,
      sources:{pale:raster("pale","png"),photo:raster("seamlessphoto","jpg"),dem:dem(),shade:dem(),
        runs:{type:"geojson",data:empty,attribution:'Runs: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'},
        lifts:{type:"geojson",data:empty},stations:{type:"geojson",data:empty}},
      terrain:{source:"dem",exaggeration:TALLER},
      sky:{"sky-color":"#8fbbe0","horizon-color":"#e6eff6","fog-color":"#e6eff6","sky-horizon-blend":.6,"horizon-fog-blend":.6,"fog-ground-blend":.75},
      layers:[
        {id:"snow",type:"background",paint:{"background-color":"#f7fafc"}},
        {id:"pale",type:"raster",source:"pale",paint:{"raster-opacity":.6}},
        {id:"photo",type:"raster",source:"photo",layout:{visibility:"none"}},
        {id:"shade",type:"hillshade",source:"shade",paint:{"hillshade-exaggeration":.55,"hillshade-shadow-color":"#2f5a80","hillshade-highlight-color":"#ffffff","hillshade-accent-color":"#5f86a8"}},
        {id:"areas",type:"fill",source:"runs",filter:isArea,paint:{"fill-color":["get","color"],"fill-opacity":.28}},
        {id:"lift-case",type:"line",source:"lifts",paint:{"line-color":"#fff","line-width":4.5}},
        {id:"lift",type:"line",source:"lifts",paint:{"line-color":"#1f6fb8","line-width":2}},
        {id:"case",type:"line",source:"runs",layout:{"line-join":"round","line-cap":"round"}},
        {id:"solid",type:"line",source:"runs",filter:["!",isUn],layout:{"line-join":"round","line-cap":"round"},paint:{"line-color":["get","color"]}},
        {id:"dashed",type:"line",source:"runs",filter:isUn,layout:{"line-join":"round"},paint:{"line-color":["get","color"],"line-dasharray":[2,1.4]}},
        {id:"stations",type:"circle",source:"stations",paint:{"circle-radius":4,"circle-color":"#fff","circle-stroke-color":"#1f6fb8","circle-stroke-width":2}}
      ]}});
  map.once("style.load",() => { ready = true; refresh(); if (drawn) arrive(); });
  map.addControl(new maplibregl.AttributionControl({compact:true}),"bottom-right");
  map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),"top-left");
  const button = (pos,html,label,onclick) => {
    const box = document.createElement("div"); box.className = "maplibregl-ctrl maplibregl-ctrl-group";
    const b = document.createElement("button"); b.type = "button"; b.innerHTML = html; b.setAttribute("aria-label",label); b.title = label;
    b.onclick = () => onclick(b); box.append(b);
    map.addControl({onAdd:() => box,onRemove:() => box.remove()},pos);
    return b;
  };
  button("top-left",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg>',"Show my location",locate);
  button("top-right","2D","Switch to flat map",b => {
    flat = !flat; stopSkiing();
    map.setTerrain(flat ? null : {source:"dem",exaggeration:TALLER});
    map.easeTo({pitch:flat?0:TILT,bearing:flat?0:map.getBearing(),duration:900});
    b.textContent = flat?"3D":"2D"; b.title = flat?"Switch to 3D map":"Switch to flat map"; b.setAttribute("aria-label",b.title);
  }).classList.add("word");
  button("top-right","Photo","Switch to aerial photo",b => {
    photo = !photo;
    map.setLayoutProperty("photo","visibility",photo?"visible":"none");
    map.setLayoutProperty("pale","visibility",photo?"none":"visible");
    map.setPaintProperty("shade","hillshade-exaggeration",photo?.2:.55);
    b.textContent = photo?"Map":"Photo"; b.title = photo?"Switch to map":"Switch to aerial photo"; b.setAttribute("aria-label",b.title);
  }).classList.add("word");
  map.on("click",e => {
    if (!ready) return;
    const {x,y} = e.point, near = (d,layers) => map.queryRenderedFeatures([[x-d,y-d],[x+d,y+d]],{layers});
    for (const d of [3,12]) {
      const f = near(d,["case"])[0]; if (f) return select(runs[f.properties.id]);
      const l = near(d,["lift","stations"])[0];
      if (l) return new maplibregl.Popup({closeButton:false,maxWidth:"240px"}).setLngLat(e.lngLat).setHTML(l.properties.text).addTo(map);
    }
    const a = near(1,["areas"])[0]; select(a ? runs[a.properties.id] : null);
  });
  map.on("mousemove",e => { if (ready && !skiing) map.getCanvas().style.cursor = map.queryRenderedFeatures([[e.point.x-5,e.point.y-5],[e.point.x+5,e.point.y+5]],{layers:["case","lift"]}).length ? "pointer" : ""; });
  for (const ev of ["mousedown","touchstart","wheel"]) map.on(ev,() => stopSkiing());
} catch (e) { console.error(e); map = null; }

let me;
function locate(){
  if (!navigator.geolocation) return say("This browser can't share your location.",5000);
  say("Finding your location");
  navigator.geolocation.getCurrentPosition(p => {
    say("");
    const at = new maplibregl.LngLat(p.coords.longitude,p.coords.latitude);
    if (at.distanceTo(maplibregl.LngLat.convert(HOME.center)) > 15000) return say("You're not near Rusutsu, so the map stayed on the resort.",5000);
    if (!me) { const d = document.createElement("div"); d.className = "me"; d.title = "You are here"; me = new maplibregl.Marker({element:d}); }
    me.setLngLat(at).addTo(map); map.flyTo({center:at,zoom:15.5});
  },() => say("Couldn't get your location. Allow location access for this site, then try again.",6000),{enableHighAccuracy:true,timeout:15000});
}

let sayTimer;
function say(text,ms,retry){
  clearTimeout(sayTimer);
  $("status").hidden = !text; $("statusText").textContent = text; $("retry").hidden = !retry;
  if (ms) sayTimer = setTimeout(() => say(""),ms);
}

/* ---------- Matching OpenStreetMap names to the resort's list ---------- */
const norm = s => (s||"").normalize("NFKC").toLowerCase()
  .replace(/ヴァ/g,"バ").replace(/ヴィ/g,"ビ").replace(/ヴェ/g,"ベ").replace(/ヴォ/g,"ボ").replace(/ヴ/g,"ブ")
  .replace(/スチーム/g,"スティーム").replace(/グランド/g,"グラン").replace(/ティニュ/g,"ティーニュ")
  .replace(/コース|courses?/g,"").replace(/number|no(?=[\s.]*\d)/g,"")
  .replace(/[^\p{L}\p{N}]|ー/gu,"");
const normLift = s => norm((s||"").normalize("NFKC").replace(/一/g,"1").replace(/二/g,"2").replace(/超高速|高速|リフト|第|号線|フード付き?/g,"").replace(/high.?speed|\blift\b|\bline\b|chair/gi,""));
function finder(items,n){
  const keys = items.flatMap(x => [[n(x.en),x],[n(x.ja),x]]);
  return tags => {
    const names = ["name:en","name:ja","name","alt_name","official_name"].map(k => n(tags[k])).filter(Boolean);
    for (const s of names) { const k = keys.find(k => k[0]===s); if (k) return k[1]; }
    const part = keys.filter(k => k[0].length>=4 && names.some(s => s.includes(k[0]))).sort((a,b) => b[0].length-a[0].length)[0];
    return part && part[1];
  };
}
const findRun = finder(RUNS,norm), findLift = finder(LIFTS,normLift);

/* ---------- Data ---------- */
const BOX = "42.70,140.80,42.80,140.96", CACHE = "rusutsu-osm-1";
const QUERY = `[out:json][timeout:40];(way["piste:type"="downhill"](${BOX});relation["piste:type"="downhill"](${BOX});way["aerialway"~"^(gondola|chair_lift|mixed_lift|cable_car|magic_carpet)$"](${BOX}););out tags geom;`;
const SERVERS = ["https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter","https://overpass.kumi.systems/api/interpreter"];
function readCache(){ try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; } }
async function fetchData(){
  for (const url of SERVERS) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(),25000);
    try {
      const r = await fetch(url,{method:"POST",body:new URLSearchParams({data:QUERY}),signal:stop.signal});
      if (!r.ok) continue;
      const j = await r.json();
      if (!j.elements || !j.elements.some(e => (e.tags||{})["piste:type"])) continue;
      try { localStorage.setItem(CACHE,JSON.stringify({at:Date.now(),elements:j.elements})); } catch {}
      return j.elements;
    } catch {} finally { clearTimeout(t); }
  }
  return null;
}
let drawn = false;
async function load(){
  const old = readCache();
  if (old && old.elements) { draw(old.elements); if (Date.now()-old.at < 7*864e5) return; }
  else say("Loading run lines");
  const got = await fetchData();
  if (got) { say(""); if (!drawn) draw(got); }          // a refreshed copy is used on the next visit
  else if (!drawn) { say("Couldn't load the run lines from OpenStreetMap. Check your connection. The run list still works.",0,true); }
}
$("retry").onclick = load;

/* ---------- Drawing ---------- */
const runs = [...RUNS], liftLines = [], stations = [];
let selected = null;
const feature = (type,coordinates,properties) => ({type:"Feature",geometry:{type,coordinates},properties});
function draw(elements){
  drawn = true;
  const inRelation = new Set();
  const add = (tags,pts,closed) => {
    if (pts.length < 2) return;
    let run = findRun(tags);
    if (!run) {
      const name = tags["name:en"] || tags.name || "Unnamed run";
      run = name !== "Unnamed run" && runs.find(r => r.mt==="Other" && r.en===name);
      if (!run) runs.push(run = {id:runs.length,mt:"Other",en:name,ja:tags.name && tags.name!==name ? tags.name : "",lines:[],un:tags["piste:grooming"]==="backcountry",night:tags.lit==="yes",
        level:{novice:"b",easy:"b",intermediate:"i",advanced:"a",expert:"e",freeride:"e",extreme:"e"}[tags["piste:difficulty"]]||"i"});
    }
    run.lines.push({pts,area:tags.area==="yes" || (closed && tags.area!=="no")});
  };
  const pts = g => (g||[]).filter(Boolean).map(p => [p.lon,p.lat]);
  for (const e of elements) if (e.type==="relation" && e.tags) for (const m of e.members||[]) if (m.type==="way" && m.geometry && m.role!=="inner") {
    inRelation.add(m.ref); add(e.tags,pts(m.geometry),e.tags.type==="multipolygon");
  }
  for (const e of elements) if (e.type==="way" && e.tags) {
    const p = pts(e.geometry);
    if (e.tags.aerialway) addLift(e.tags,p);
    else if (!inRelation.has(e.id)) add(e.tags,p,p.length>3 && String(p[0])===String(p[p.length-1]));
  }
  for (const r of runs) {
    // Where a run has a centre line, its outline would only repeat it.
    if (r.lines.some(l => !l.area)) r.lines = r.lines.filter(l => !l.area);
    r.path = longestPath(r.lines.filter(l => !l.area).map(l => l.pts));
    const all = r.lines.flatMap(l => l.pts), mid = r.path.length ? along(r.path,.5) : all.length && all.reduce((a,p) => [a[0]+p[0]/all.length,a[1]+p[1]/all.length],[0,0]);
    if (map && mid && r.en!=="Unnamed run") {
      const d = document.createElement("div"); d.className = "name"; d.textContent = r.en;
      r.label = new maplibregl.Marker({element:d,anchor:"bottom",opacityWhenCovered:"0"}).setLngLat(mid);
    }
  }
  refresh();
  if (ready) arrive();
}
function arrive(){ fit(runs.filter(r => r.lines.length),0); fromHash(); }
function addLift(tags,p){
  if (p.length < 2) return;
  const known = findLift(tags), name = known ? known.en : tags["name:en"]||tags.name||"Lift";
  const type = {gondola:"Gondola",cable_car:"Cable car",magic_carpet:"Moving carpet",mixed_lift:"Mixed lift"}[tags.aerialway]||"Chairlift";
  const text = `<strong>${esc(name)}</strong><br>${type}${tags["aerialway:occupancy"] ? `, ${esc(tags["aerialway:occupancy"])} people per ${type==="Gondola"?"cabin":"chair"}` : ""}`;
  liftLines.push(feature("LineString",p,{text}));
  for (const q of [p[0],p[p.length-1]]) stations.push(feature("Point",q,{text}));
}

/* ---------- Geometry ---------- */
const flatXY = p => [p[0]*81700,p[1]*111100];          // metres, close enough at this latitude
const dist = (a,b) => { const p = flatXY(a), q = flatXY(b); return Math.hypot(p[0]-q[0],p[1]-q[1]); };
const lengthOf = p => p.reduce((s,q,i) => i ? s+dist(p[i-1],q) : 0,0);
const heading = (a,b) => { const p = flatXY(a), q = flatXY(b); return Math.atan2(q[0]-p[0],q[1]-p[1])*180/Math.PI; };
function along(p,t){
  let want = lengthOf(p)*Math.min(1,Math.max(0,t));
  for (let i=1;i<p.length;i++) { const d = dist(p[i-1],p[i]); if (d>0 && want<=d) { const k = want/d; return [p[i-1][0]+(p[i][0]-p[i-1][0])*k,p[i-1][1]+(p[i][1]-p[i-1][1])*k]; } want -= d; }
  return p[p.length-1];
}
// OpenStreetMap often splits one run into pieces: join pieces whose ends touch and keep the longest result.
function longestPath(pieces){
  const left = pieces.map(p => [...p]), done = [];
  while (left.length) {
    let c = left.shift();
    for (let again = true; again;) {
      again = false;
      for (let i=0;i<left.length;i++) {
        const p = left[i], end = c[c.length-1];
        if (dist(end,p[0])<25) c = c.concat(p.slice(1));
        else if (dist(p[p.length-1],c[0])<25) c = p.concat(c.slice(1));
        else if (dist(end,p[p.length-1])<25) c = c.concat([...p].reverse().slice(1));
        else if (dist(p[0],c[0])<25) c = [...p].reverse().concat(c.slice(1));
        else continue;
        left.splice(i,1); again = true; break;
      }
    }
    done.push(c);
  }
  return done.sort((a,b) => lengthOf(b)-lengthOf(a))[0] || [];
}
// Put the top of the run first, using the terrain when it has loaded.
function downhill(r){
  const p = r.path, a = !flat && map.queryTerrainElevation(p[0]), b = !flat && map.queryTerrainElevation(p[p.length-1]);
  return Number.isFinite(a) && Number.isFinite(b) && b-a>5 ? [...p].reverse() : p;
}

/* ---------- Camera ---------- */
// On phones the map ends where the panel starts, so nothing is drawn behind it.
function sizeMap(){
  const h = wide.matches ? "" : $("panel").offsetHeight+"px";
  if ($("map").style.bottom===h) return;
  $("map").style.bottom = h; if (map) map.resize();
}
new ResizeObserver(sizeMap).observe($("panel")); wide.addEventListener("change",sizeMap);
function fit(rs,bearing){
  if (!map) return;
  sizeMap();
  const b = new maplibregl.LngLatBounds(); rs.forEach(r => r.lines.forEach(l => l.pts.forEach(p => b.extend(p))));
  if (b.isEmpty()) return;
  map.fitBounds(b,{padding:{top:wide.matches?70:40,left:30,right:30,bottom:30},maxZoom:15.5,pitch:flat?0:TILT,bearing:flat?0:bearing||0,duration:1400});
}
let skiing = 0;
function stopSkiing(){
  if (!skiing) return;
  cancelAnimationFrame(skiing); skiing = 0;
  $("panel").classList.remove("skiing");
  const b = $("ski"); if (b) b.textContent = "Ski it";
}
function ski(r){
  if (skiing) return stopSkiing();
  map.stop();
  const p = downhill(r), total = lengthOf(p), ms = Math.min(45000,Math.max(9000,total*14)), look = Math.min(.25,140/total);
  const aim = t => heading(along(p,t),along(p,Math.min(1,t+look)));
  let start = 0, last = 0, bearing = aim(0);
  $("ski").textContent = "Stop"; $("panel").classList.add("skiing"); sizeMap();
  const step = now => {
    if (!start) start = last = now;
    const t = (now-start)/ms;
    if (t>=1) return stopSkiing();
    if (t<1-look) { const turn = ((aim(t)-bearing+540)%360)-180; bearing += turn*(1-Math.exp((last-now)/900)); }
    last = now;
    map.jumpTo({center:along(p,t),bearing,pitch:flat?0:70,zoom:15.9});
    skiing = requestAnimationFrame(step);
  };
  map.easeTo({center:p[0],bearing,pitch:flat?0:70,zoom:15.9,duration:1600});
  const wait = performance.now()+1650;
  const hold = now => { skiing = requestAnimationFrame(now<wait ? hold : step); };
  skiing = requestAnimationFrame(hold);
}

function style(){
  if (!ready) return;
  const id = selected ? selected.id : -1, on = ["==",["get","id"],id], pick = (a,b) => ["case",on,a,b];
  map.setPaintProperty("case","line-color",pick("#ffc21a","#fff"));
  map.setPaintProperty("case","line-width",["case",on,15,isArea,3,7.5]);
  for (const l of ["solid","dashed"]) map.setPaintProperty(l,"line-width",["case",on,8,isArea,1.5,4]);
  for (const l of ["case","solid","dashed"]) { map.setPaintProperty(l,"line-opacity",selected?pick(1,.4):1); map.setLayoutProperty(l,"line-sort-key",pick(1,0)); }
}
function labels(vis){
  if (!map) return;
  const close = map.getZoom()>=14.2;
  for (const r of runs) if (r.label) {
    const want = (close || r===selected) && (vis||runs.filter(shown)).includes(r);
    if (want && !r.labelled) r.label.addTo(map); else if (!want && r.labelled) r.label.remove();
    r.labelled = want;
  }
}
if (map) map.on("zoomend",() => { if (!skiing) labels(); });

/* ---------- Panel ---------- */
const levelsOn = new Set("biae");
for (const [k,[label,c]] of Object.entries(LEVELS)) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = label; b.style.setProperty("--c",c); b.setAttribute("aria-pressed","true");
  b.onclick = () => { levelsOn.has(k) ? levelsOn.delete(k) : levelsOn.add(k); b.setAttribute("aria-pressed",levelsOn.has(k)); refresh(); };
  $("levels").append(b);
}
function shown(r){
  const q = norm($("search").value), m = $("mountain").value;
  return levelsOn.has(r.level) && (!m || r.mt===m) && (!$("ungroomed").checked || r.un) && (!$("night").checked || r.night) && (!q || norm(r.en).includes(q) || norm(r.ja).includes(q));
}
const metres = n => n.toLocaleString("en-GB")+" m";
function refresh(){
  if (selected && !shown(selected)) select(null);
  const vis = runs.filter(shown);
  if (ready) {
    map.getSource("runs").setData({type:"FeatureCollection",features:vis.flatMap(r => r.lines.map(l => feature(l.area?"Polygon":"LineString",l.area?[l.pts]:l.pts,{id:r.id,un:!!r.un,area:l.area,color:LEVELS[r.level][1]})))});
    const on = $("lifts").checked;
    map.getSource("lifts").setData({type:"FeatureCollection",features:on?liftLines:[]});
    map.getSource("stations").setData({type:"FeatureCollection",features:on?stations:[]});
  }
  labels(vis);
  $("list").innerHTML = Object.entries(MOUNTAINS).map(([m,label]) => {
    const rs = vis.filter(r => r.mt===m && r.en!=="Unnamed run");
    return rs.length ? `<h2>${label}</h2><ul>${rs.map(r => `<li><button type="button" data-id="${r.id}" style="--c:${LEVELS[r.level][1]}"><span class="key${r.un?" un":""}" role="img" aria-label="${LEVELS[r.level][0]}${r.un?", ungroomed":""}"></span><span>${esc(r.en)}${drawn && !r.lines.length?'<span class="off">No line on the map yet</span>':""}</span><span class="len">${r.len?metres(r.len):""}</span></button></li>`).join("")}</ul>` : "";
  }).join("") || '<p class="none">No runs match. Turn a level back on or clear the search.</p>';
  style();
}
$("list").onclick = e => { const b = e.target.closest("button"); if (b) select(runs[b.dataset.id]); };
["search","mountain","ungroomed","night","lifts"].forEach(id => $(id).addEventListener("input",refresh));
$("mountain").addEventListener("change",() => fit(runs.filter(r => shown(r) && r.lines.length)));
function open(on){ $("panel").classList.toggle("open",on); $("toggle").setAttribute("aria-expanded",on); $("toggle").textContent = on?"Hide":"Show list"; }
$("toggle").onclick = () => { const on = !$("panel").classList.contains("open"); if (!on && selected) select(null); open(on); };

let listTop = 0;
const slug = r => r.en.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function select(r){
  if (r && !selected) listTop = $("body").scrollTop;
  stopSkiing();
  const had = selected; selected = r;
  $("browse").hidden = !!r; $("detail").hidden = !r;
  history.replaceState(null,"",r && slug(r) ? "#"+slug(r) : location.pathname+location.search);
  if (r) {
    $("detail").style.setProperty("--c",LEVELS[r.level][1]);
    const rows = [["Level",LEVELS[r.level][0]],["Mountain",r.mt==="Other"?"":MOUNTAINS[r.mt]],["Length",r.len?metres(r.len):""],["Average slope",r.avg?r.avg+"°":""],["Steepest",r.max?r.max+"°":""],["Snow",r.un?"Ungroomed":r.len?"Groomed":""],["Night skiing",r.night?"Yes":r.len?"No":""]].filter(x => x[1]);
    $("detail").innerHTML = `<button type="button" class="back">All runs</button><h2>${esc(r.en)}</h2><p class="ja" lang="ja">${esc(r.ja)}</p>${map && ready && r.path && r.path.length?'<button type="button" id="ski">Ski it</button>':""}<dl>${rows.map(x => `<dt>${x[0]}</dt><dd>${x[1]}</dd>`).join("")}</dl>${drawn && !r.lines.length?"<p>OpenStreetMap has no line for this run yet.</p>":""}`;
    $("detail").querySelector(".back").onclick = () => select(null);
    if ($("ski")) $("ski").onclick = () => ski(r);
    open(true); $("body").scrollTop = 0;
  } else { if (had) $("body").scrollTop = listTop; }
  style(); labels();
  // Look up the run from its foot.
  if (r && r.lines.length && map) { const p = r.path.length ? downhill(r) : null; fit([r],p ? heading(p[p.length-1],p[0]) : 0); }
}
function fromHash(){ const h = location.hash.slice(1); const r = h && runs.find(r => slug(r)===h); if (r) select(r); }

refresh();
if (map) load();
else say("This browser can't show the 3D map. Turn on hardware acceleration or try another browser. The run list still works.");
