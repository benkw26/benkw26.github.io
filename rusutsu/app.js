"use strict";
const $ = id => document.getElementById(id);
const LEVELS = {b:["Beginner","#178048"],i:["Intermediate","#cf2436"],a:["Advanced","#16181c"],e:["Expert","#7a2fc0"]};
const MOUNTAINS = {West:"West Mt.",East:"East Mt.",Isola:"Mt. Isola",Other:"Not on the resort's list"};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---------- Map ---------- */
const map = L.map("map",{zoomControl:false,minZoom:11,maxZoom:18,tapTolerance:20}).setView([42.752,140.885],13);
const gsi = 'Map: <a href="https://maps.gsi.go.jp/development/ichiran.html">GSI Japan</a>';
const tile = (id,ext,o) => L.tileLayer(`https://cyberjapandata.gsi.go.jp/xyz/${id}/{z}/{x}/{y}.${ext}`,{maxZoom:18,attribution:gsi,...o});
const terrain = L.layerGroup([tile("pale","png"),tile("hillshademap","png",{maxNativeZoom:16,opacity:.45,className:"hill"})]).addTo(map);
L.control.layers({"Terrain":terrain,"Aerial photo":tile("seamlessphoto","jpg")},null,{position:"topright"}).addTo(map);
L.control.zoom({position:"topleft"}).addTo(map);
map.attributionControl.setPrefix(false).addAttribution('Runs: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
map.createPane("lifts").style.zIndex = 390;
const wide = matchMedia("(min-width:760px)");

const Locate = L.Control.extend({onAdd(){
  const d = L.DomUtil.create("div","leaflet-bar");
  d.innerHTML = '<a href="#" role="button" aria-label="Show my location" title="Show my location"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg></a>';
  L.DomEvent.disableClickPropagation(d);
  d.firstChild.onclick = e => { e.preventDefault(); say("Finding your location"); map.locate({enableHighAccuracy:true,timeout:15000}); };
  return d;
}});
new Locate({position:"topleft"}).addTo(map);
let me;
map.on("locationfound", e => {
  say("");
  if (me) me.remove();
  me = L.layerGroup([L.circle(e.latlng,{radius:e.accuracy,weight:1,color:"#1f6fb8",fillOpacity:.12,interactive:false}),
    L.circleMarker(e.latlng,{radius:8,color:"#fff",weight:3,fillColor:"#1f6fb8",fillOpacity:1}).bindTooltip("You are here")]).addTo(map);
  if (e.latlng.distanceTo([42.752,140.885]) > 15000) say("You're not near Rusutsu, so the map stayed on the resort.",5000);
  else map.setView(e.latlng,16);
});
map.on("locationerror", () => say("Couldn't get your location. Allow location access for this site, then try again.",6000));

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
const runs = [...RUNS], lifts = L.layerGroup().addTo(map);
let selected = null;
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
    const area = tags.area==="yes" || (closed && tags.area!=="no");
    if (area) { run.lines.push({area:true,shape:L.polygon(pts,{color:LEVELS[run.level][1]})}); return; }
    run.lines.push({casing:L.polyline(pts,{interactive:false}),shape:L.polyline(pts,{color:LEVELS[run.level][1]}),hit:L.polyline(pts,{weight:24,opacity:0})});
  };
  const pts = g => (g||[]).filter(Boolean).map(p => [p.lat,p.lon]);
  for (const e of elements) if (e.type==="relation" && e.tags) for (const m of e.members||[]) if (m.type==="way" && m.geometry && m.role!=="inner") {
    inRelation.add(m.ref); add(e.tags,pts(m.geometry),e.tags.type==="multipolygon");
  }
  for (const e of elements) if (e.type==="way" && e.tags) {
    const p = pts(e.geometry);
    if (e.tags.aerialway) drawLift(e.tags,p);
    else if (!inRelation.has(e.id)) add(e.tags,p,p.length>3 && String(p[0])===String(p[p.length-1]));
  }
  for (const r of runs) {
    // Where a run has a centre line, its outline would only repeat it.
    if (r.lines.some(l => !l.area)) r.lines = r.lines.filter(l => !l.area);
    r.group = L.featureGroup(r.lines.flatMap(l => [l.casing,l.shape,l.hit].filter(Boolean)));
    for (const l of r.lines) for (const s of [l.shape,l.hit]) if (s) s.on("click",e => { L.DomEvent.stopPropagation(e); select(r); });
    const main = r.lines.reduce((a,l) => !a || size(l.shape)>size(a) ? l.shape : a,null);
    if (main && r.en!=="Unnamed run") main.bindTooltip(esc(r.en),{permanent:true,direction:"center",className:"name"});
  }
  refresh();
  fit(runs.filter(r => r.lines.length));
  fromHash();
}
const size = s => { const b = s.getBounds(); return b.getSouthWest().distanceTo(b.getNorthEast()); };
function drawLift(tags,p){
  if (p.length < 2) return;
  const known = findLift(tags), name = known ? known.en : tags["name:en"]||tags.name||"Lift";
  const type = {gondola:"Gondola",cable_car:"Cable car",magic_carpet:"Moving carpet",mixed_lift:"Mixed lift"}[tags.aerialway]||"Chairlift";
  const text = `<strong>${esc(name)}</strong><br>${type}${tags["aerialway:occupancy"] ? `, ${esc(tags["aerialway:occupancy"])} people per ${type==="Gondola"?"cabin":"chair"}` : ""}`;
  L.polyline(p,{pane:"lifts",color:"#fff",weight:5,opacity:.8,interactive:false}).addTo(lifts);
  L.polyline(p,{pane:"lifts",color:"#1f6fb8",weight:2,interactive:false}).addTo(lifts);
  L.polyline(p,{pane:"lifts",weight:18,opacity:0}).bindPopup(text).addTo(lifts);
  for (const q of [p[0],p[p.length-1]]) L.circleMarker(q,{pane:"lifts",radius:4,color:"#1f6fb8",weight:2,fillColor:"#fff",fillOpacity:1}).bindPopup(text).addTo(lifts);
}
function fit(rs){
  const b = L.latLngBounds([]); rs.forEach(r => r.group && b.extend(r.group.getBounds()));
  if (!b.isValid()) return;
  const covered = wide.matches ? 0 : $("panel").offsetHeight;
  map.fitBounds(b,{paddingTopLeft:[24,24],paddingBottomRight:[24,24+covered],maxZoom:16});
}
function style(){
  for (const r of runs) for (const l of r.lines) {
    const on = r===selected, dim = selected && !on, w = on ? 8 : 4;
    if (l.area) { l.shape.setStyle({weight:on?4:2,fillOpacity:on?.5:.25,opacity:dim?.35:1}); continue; }
    l.casing.setStyle({color:on?"#ffc21a":"#fff",weight:w+(on?8:4),opacity:dim?.3:.95});
    l.shape.setStyle({weight:w,opacity:dim?.35:1,dashArray:r.un?`${w*2} ${w*1.6}`:null,lineCap:r.un?"butt":"round"});
  }
  if (selected && selected.group) selected.group.bringToFront();
}
const names = () => map.getContainer().classList.toggle("hide-names",map.getZoom()<15);
map.on("zoomend",names); names();
map.on("click",() => selected && select(null));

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
  for (const r of runs) if (r.group) vis.includes(r) ? r.group.addTo(map) : r.group.remove();
  $("lifts").checked ? lifts.addTo(map) : lifts.remove();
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
  const had = selected; selected = r;
  $("browse").hidden = !!r; $("detail").hidden = !r;
  history.replaceState(null,"",r && slug(r) ? "#"+slug(r) : location.pathname+location.search);
  if (r) {
    $("detail").style.setProperty("--c",LEVELS[r.level][1]);
    const rows = [["Level",LEVELS[r.level][0]],["Mountain",r.mt==="Other"?"":MOUNTAINS[r.mt]],["Length",r.len?metres(r.len):""],["Average slope",r.avg?r.avg+"°":""],["Steepest",r.max?r.max+"°":""],["Snow",r.un?"Ungroomed":r.len?"Groomed":""],["Night skiing",r.night?"Yes":r.len?"No":""]].filter(x => x[1]);
    $("detail").innerHTML = `<button type="button" class="back">All runs</button><h2>${esc(r.en)}</h2><p class="ja" lang="ja">${esc(r.ja)}</p><dl>${rows.map(x => `<dt>${x[0]}</dt><dd>${x[1]}</dd>`).join("")}</dl>${drawn && !r.lines.length?"<p>OpenStreetMap has no line for this run yet.</p>":""}`;
    $("detail").querySelector(".back").onclick = () => select(null);
    open(true); $("body").scrollTop = 0;
  } else { if (had) $("body").scrollTop = listTop; }
  style();
  if (r && r.lines.length) fit([r]);
}
function fromHash(){ const h = location.hash.slice(1); const r = h && runs.find(r => slug(r)===h); if (r) select(r); }

refresh();
load();
