"use strict";
/* One phone is the host. It keeps the real game state and sends everyone a public copy.
   Answers only appear in that copy at the reveal. Messages travel through two free public
   MQTT relays at once (so one can fail), encrypted with a key made from the room code. */
const RELAYS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const TICK = 4000, AWAY = 25000, QUIET = 15000, KEY = "odd-one-out";
const $app = document.getElementById("app");
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const rid = (n, abc = "abcdefghijkmnpqrstuvwxyz23456789") => [...crypto.getRandomValues(new Uint32Array(n))].map(x => abc[x % abc.length]).join("");
const cleanCode = s => String(s).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
const names = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

let me = null;      // {code,id,name,r,ans,guess,adds}
let S = null;       // public state
let H = null;       // host only: {A,G,seq,seen}
let net = null, picks = null, err = "", writing = false, addedMsg = "", lastState = 0, joinedAt = 0, seq = 0, lastPhase = "", advTimer = 0, wake = null;
const hosting = () => !!(me && S && H && S.host === me.id);

/* ---------- storage ---------- */
function save() { try { me ? localStorage.setItem(KEY, JSON.stringify({ me, S, H, at: Date.now() })) : localStorage.removeItem(KEY); } catch {} }
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && Date.now() - d.at < 12 * 36e5 ? d : null; } catch { return null; } }
function savedName() { try { return localStorage.getItem(KEY + "-name") || ""; } catch { return ""; } }

/* ---------- network ---------- */
async function connect(code) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("odd-one-out/v1"), iterations: 150000 }, base, 384));
  const key = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
  const topic = "odd1out/" + [...bits.slice(32)].map(b => b.toString(16).padStart(2, "0")).join("");
  const clients = RELAYS.map(url => {
    const c = mqtt.connect(url, { clientId: "o1o" + rid(14), clean: true, keepalive: 20, reconnectPeriod: 2000, connectTimeout: 8000, queueQoSZero: false });
    c.on("connect", () => { c.subscribe([topic + "/s", topic + "/p"]); setTimeout(hello, 150); render(); });
    c.on("close", render);
    c.on("error", () => {});
    c.on("message", async (t, buf) => {
      const player = t.endsWith("/p");
      if (player && !hosting()) return;
      try {
        const b = new Uint8Array(buf);
        const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, key, b.slice(12))));
        if (!net || net.topic !== topic) return;
        player ? hosting() && merge(m) : gotState(m);
      } catch (e) { if (e.name !== "OperationError") console.warn(e); }
    });
    return c;
  });
  return {
    topic, up: () => clients.some(c => c.connected),
    async send(ch, obj) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj))));
      const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
      for (const c of clients) if (c.connected) c.publish(topic + "/" + ch, out);
    },
    wakeUp() { for (const c of clients) if (!c.connected) try { c.reconnect(); } catch {} },
    close() { for (const c of clients) c.end(false); }
  };
}
const record = () => { seq = Math.max(seq + 1, Date.now()); return { ...me, code: undefined, seq }; };
function hello() { if (!me || !net) return; hosting() ? pushState() : net.send("p", record()); }
function pushMe() { save(); if (hosting()) merge(record()); else if (net) net.send("p", record()); }
function pushState() { S.v++; save(); net && net.send("s", S); render(); }

/* ---------- player side ---------- */
function newer(a, b) { return a.epoch !== b.epoch ? a.epoch > b.epoch : a.host !== b.host ? a.host > b.host : a.v > b.v; }
function gotState(s) {
  if (!me) return;
  if (S && !newer(s, S)) return;
  if (s.out.includes(me.id)) { leaveNow("The host removed you from the game."); return; }
  const handed = s.host === me.id && !H;
  S = s; lastState = Date.now();
  if (S.host !== me.id) H = null;
  if (handed) return takeOver();
  if (me.r !== S.r) { me.r = S.r; me.ans = null; me.guess = null; picks = null; }
  save(); render();
  if (!S.players.some(p => p.id === me.id) || (S.phase === "answer" && me.ans !== null || S.phase === "guess" && me.guess) && !S.done.includes(me.id)) hello();
}
function takeOver() {
  S.epoch++; S.host = me.id;
  const now = Date.now();
  H = { A: {}, G: {}, seq: {}, seen: Object.fromEntries(S.players.map(p => [p.id, now])) };
  merge(record());
  if (S.phase === "answer" || S.phase === "guess") newRound(); else pushState();
}

/* ---------- host side ---------- */
function newGame() {
  S = { v: 0, epoch: 1, host: me.id, phase: "lobby", r: 0, n: 0, mode: "count", opts: null, decks: ["chill", "confess", "takes", "ab"], players: [], out: [], used: [], extra: 0, done: [], names: {} };
  H = { A: {}, G: {}, seq: {}, seen: {} };
  merge(record());
}
function merge(m) {
  if (!m || typeof m.id !== "string" || typeof m.name !== "string" || S.out.includes(m.id) || !(m.seq > (H.seq[m.id] || 0))) return;
  H.seq[m.id] = m.seq; H.seen[m.id] = Date.now();
  const before = JSON.stringify([S, H.A, H.G]);
  if (m.gone) S.players = S.players.filter(p => p.id !== m.id);
  else {
    let p = S.players.find(p => p.id === m.id);
    if (!p) {
      if (S.players.length >= 20) return;
      const base = m.name.trim().slice(0, 16) || "Player"; let name = base, i = 2;
      while (S.players.some(q => q.name.toLowerCase() === name.toLowerCase())) name = base + " " + i++;
      p = { id: m.id, name, score: 0 }; S.players.push(p); S.names[p.id] = name;
    }
    p.on = true;
    H.adds = H.adds || {};
    for (const a of (m.adds || []).slice(0, 30)) if (a && a.id && a.text) H.adds["x" + a.id] = String(a.text).replace(/\|/g, "/").slice(0, 140);
    S.extra = Object.keys(H.adds).filter(k => !S.used.includes(k)).length;
    if (m.r === S.r && S.phase === "answer" && typeof m.ans === "boolean") H.A[m.id] = m.ans;
    if (m.r === S.r && S.phase === "guess" && m.guess && S.who.includes(m.id)) H.G[m.id] = m.guess;
  }
  settle();
  if (JSON.stringify([S, H.A, H.G]) !== before) pushState();
}
const minPlayers = () => S.mode === "who" ? 2 : 3;
const needed = () => S.players.filter(p => p.on && (S.phase === "answer" || S.who.includes(p.id))).map(p => p.id);
function settle() {
  if (S.phase !== "answer" && S.phase !== "guess") return;
  const box = S.phase === "answer" ? H.A : H.G;
  S.done = Object.keys(box);
  const ready = needed().length && needed().every(id => id in box) && (S.phase === "guess" || S.done.length >= minPlayers());
  if (!ready) { clearTimeout(advTimer); advTimer = 0; }
  else if (!advTimer) { const r = S.r, ph = S.phase; advTimer = setTimeout(() => { advTimer = 0; if (hosting() && S.r === r && S.phase === ph) advance(); }, 1200); }
}
function pickStatement() {
  const own = Object.keys(H.adds || {}).filter(k => !S.used.includes(k));
  const deck = () => S.decks.flatMap(d => DECKS[d].list.map((_, i) => d + i)).filter(k => !S.used.includes(k));
  let pool = deck();
  if (own.length && (Math.random() < .5 || !pool.length)) pool = own;
  if (!pool.length) { S.used = S.used.filter(k => k[0] === "x"); pool = deck(); }
  const k = pool[Math.floor(Math.random() * pool.length)]; S.used.push(k);
  S.extra = Object.keys(H.adds || {}).filter(k => !S.used.includes(k)).length;
  return k[0] === "x" && H.adds[k] ? H.adds[k] : DECKS[k.replace(/\d+$/, "")].list[+k.match(/\d+$/)[0]];
}
function newRound(skip) {
  clearTimeout(advTimer); advTimer = 0;
  const q = pickStatement().split("|"); S.opts = q.length === 2 ? q : null; S.text = S.opts ? `${q[0]} or ${q[1]}?` : q[0]; S.r++; if (!skip) S.n++;
  S.phase = "answer"; S.done = []; S.who = []; S.split = null; S.res = null; H.A = {}; H.G = {};
  me.r = S.r; me.ans = null; me.guess = null; picks = null;
  pushState();
}
function advance() {
  clearTimeout(advTimer); advTimer = 0;
  if (S.phase === "answer") {
    S.who = Object.keys(H.A);
    const t = S.who.filter(i => H.A[i]).length, f = S.who.length - t;
    if (S.mode === "odd") {
      if (!t || !f) return reveal();
      S.split = { t, f, target: t <= f };
    }
    S.phase = "guess"; S.done = []; picks = null; pushState();
  } else if (S.phase === "guess") reveal();
}
function reveal() {
  if (S.mode === "count") return revealCount();
  const A = H.A, G = H.G, pts = {}, spotted = {};
  const target = S.split ? S.split.target : null, M = S.who.filter(i => A[i] === target);
  for (const id of S.who) {
    const others = S.who.filter(i => i !== id), g = G[id];
    let n = 0;
    if (S.mode === "who") { if (g) n = others.filter(i => g[i] === A[i]).length; }
    else if (S.split) {
      const guessers = others.filter(i => G[i]);
      if (M.length === 1 && M[0] === id) n = guessers.length && guessers.filter(i => !G[i].includes(id)).length > guessers.length / 2 ? 1 : 0;
      else if (Array.isArray(g)) n = M.filter(i => i !== id && g.includes(i)).length;
    }
    pts[id] = n;
    const by = others.filter(i => G[i] && !(M.length === 1 && M[0] === i && S.mode === "odd"));
    spotted[id] = [by.filter(i => S.mode === "who" ? G[i][id] === A[id] : G[i].includes(id)).length, by.length];
    const p = S.players.find(p => p.id === id); if (p) p.score += n;
  }
  S.res = { A: { ...A }, G: { ...G }, pts, spotted, target };
  S.phase = "reveal"; S.done = []; pushState();
}

function revealCount() {   // only the total goes out, never who said what
  const count = S.who.filter(i => H.A[i]).length, off = {}, pts = {};
  for (const i of S.who) if (H.G[i]) off[i] = Math.abs(H.G[i].n - count);
  const best = Math.min(...Object.values(off));
  for (const i of S.who) { pts[i] = off[i] === 0 ? 2 : off[i] === best ? 1 : 0; const p = S.players.find(p => p.id === i); if (p) p.score += pts[i]; }
  S.res = { count, total: S.who.length, best, pts };
  S.phase = "reveal"; S.done = []; pushState();
}

/* ---------- joining and leaving ---------- */
async function enter(code, name, host) {
  err = ""; if (net) net.close();
  me = { code, id: rid(12), name, r: 0, ans: null, guess: null, adds: [] }; S = H = null; joinedAt = Date.now(); lastState = 0;
  try { localStorage.setItem(KEY + "-name", name); } catch {}
  if (host) newGame();
  history.replaceState(null, "", "#" + code);
  save(); render(); keepAwake();
  await open_();
}
async function open_() { const code = me.code, n = await connect(code); if (!me || me.code !== code) return n.close(); net = n; hello(); render(); }
function leaveNow(msg) { const n = net; me = S = H = net = null; err = msg || ""; writing = false; save(); history.replaceState(null, "", location.pathname); if (n) setTimeout(() => n.close(), 600); if (wake) wake.release().catch(() => {}), wake = null; render(); }
async function keepAwake() { try { if (me && !document.hidden && (!wake || wake.released)) wake = await navigator.wakeLock.request("screen"); } catch {} }

/* ---------- screens ---------- */
const btn = (a, label, cls = "go", x = "") => `<button class="${cls}" data-a="${a}" ${x}>${label}</button>`;
const nm = id => esc(S.names[id] || "Someone") + (id === me.id ? " (you)" : "");
const TF = v => S.opts ? esc(S.opts[v ? 0 : 1]) : v ? "True" : "False";
const tf = v => S.opts ? TF(v) : TF(v).toLowerCase();
function vHome() {
  const c = cleanCode(location.hash.slice(1));
  return `<div class="dots" aria-hidden="true"><i></i><i></i><i class="o"></i><i></i><i></i></div>
  <h1>Odd one out</h1>
  <p class="mt">Everyone answers in secret. Then you guess how the room voted.</p>
  ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}
  <label for="name">Your name</label><input id="name" maxlength="16" autocomplete="off" value="${esc(savedName())}">
  <label for="code">Room code</label><input id="code" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${c}" placeholder="5 letters">
  ${btn("join", "Join game")}${btn("host", "Start a new game", "alt")}`;
}
function vJoining() {
  const late = Date.now() - joinedAt > 9000;
  return `<div class="bar"><b>${me.code}</b>${btn("leave", "Cancel", "txt")}</div><h2>Joining ${me.code}</h2>
  <p class="mt">${late ? (net && net.up() ? "No game is answering on that code. Check the letters, and make sure the host has the game open on their screen." : "Can't reach the game server. Check your internet connection.") : "Finding the host's phone."}</p>`;
}
function vNet() {
  if (net && !net.up() && Date.now() - joinedAt > 6000) return `<div class="net" role="status">You're offline. Reconnecting.</div>`;
  if (!hosting() && lastState && Date.now() - lastState > QUIET) return `<div class="net" role="status">${esc(S.names[S.host] || "The host")}'s phone has gone quiet. Ask them to open the game.${btn("take", "Host from this phone instead", "txt")}</div>`;
  return "";
}
function qr(text) { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
const link = () => location.origin + location.pathname + "#" + me.code;
function vWrite() {
  if (!writing) return `${addedMsg ? `<p class="mt" role="status">${addedMsg}</p>` : ""}${btn("write", "Write a statement", "alt")}`;
  return `<label for="own">Your statement, starting with "I"</label><textarea id="own" rows="2" maxlength="140"></textarea>
  ${btn("add", "Add it to the pile", "alt")}`;
}
function vLobby() {
  const h = hosting(), n = S.players.filter(p => p.on).length, short = minPlayers() - n;
  return `<div class="join"><div><p>Room code</p><p class="code">${me.code}</p>${btn("share", "Send the link", "txt")}</div><div class="qr" role="img" aria-label="QR code to join">${qr(link())}</div></div>
  <h3>${plural(S.players.length, "player")}</h3>
  <ul class="list">${S.players.map(p => `<li class="${p.on ? "" : "off"}"><span>${nm(p.id)}</span>${p.id === S.host ? `<span class="soft">Host</span>` : ""}${p.on ? "" : "<span>Away</span>"}${S.n ? `<span class="pts">${p.score}</span>` : ""}${h && p.id !== me.id ? btn("kick", "Remove", "txt", `data-v="${p.id}" aria-label="Remove ${esc(p.name)}"`) : ""}</li>`).join("")}</ul>
  ${h ? `<h3>How to guess</h3><div class="seg">
    ${[["count", "How many said true?", "Guess the number. Only the total gets shown"], ["odd", "Find the odd ones out", "You see the split, then pick who's in the smaller group"], ["who", "Who said what", "No hints. Guess true or false for each person"]].map(([k, a, b]) => btn("mode", `${a}<small>${b}</small>`, "", `data-v="${k}" aria-pressed="${S.mode === k}"`)).join("")}</div>
  <h3>Statements</h3><div class="seg two">${Object.entries(DECKS).map(([k, d]) => btn("deck", d.name, "", `data-v="${k}" aria-pressed="${S.decks.includes(k)}"`)).join("")}</div>` : `<p class="mt soft">${esc(S.names[S.host])} starts the game when everyone's in.</p>`}
  <p class="mt soft">${S.extra ? plural(S.extra, "statement") + " written by players in the pile." : "You can add your own statements too. Nobody sees who wrote them."}</p>
  ${vWrite()}
  ${h ? btn("start", short > 0 ? `Waiting for ${plural(short, "more player")}` : S.n ? "Next statement" : "Start", "go", short > 0 ? "disabled" : "") : ""}`;
}
const waiting = () => {
  const list = (S.phase === "answer" ? S.players.filter(p => p.on).map(p => p.id) : S.players.filter(p => p.on && S.who.includes(p.id)).map(p => p.id)).filter(i => !S.done.includes(i));
  return list.length ? "Waiting for " + names(list.map(i => i === me.id ? "you" : esc(S.names[i]))) : "Everyone's in";
};
const force = () => hosting() && S.done.length >= (S.phase === "answer" ? minPlayers() : 1) && needed().some(i => !S.done.includes(i)) ? btn("force", "Carry on without them", "txt") : "";
function vAnswer() {
  const has = me.ans !== null;
  return `<p class="say">${esc(S.text)}</p>
  <div class="vote ${has ? "has" : ""} ${S.opts ? "ab" : ""}">${[true, false].map(v => btn("ans", `${TF(v)}<small>${me.ans === v ? "Your answer" : ""}</small>`, v ? "T" : "F", `data-v="${v}" aria-pressed="${me.ans === v}"`)).join("")}</div>
  <p class="mt" aria-live="polite">${has ? waiting() : S.mode === "count" ? "Be honest. Only the total gets shown." : "Be honest. Nobody sees it until the reveal."}</p>
  <div>${force()}${hosting() ? " " + btn("skip", "Skip this one", "txt") : ""}</div>`;
}
function odd() {
  const { t, f, target } = S.split, size = target ? t : f, mine = me.ans === target;
  return { size, mine, solo: mine && size === 1, need: mine && size > 1 ? size - 1 : size, target };
}
function vGuess() {
  const top = `<p class="say sm">${esc(S.text)}</p>`;
  const split = S.split ? `<div class="split"><div class="T" style="flex-grow:${S.split.t}">${S.split.t} ${tf(true)}</div><div class="F" style="flex-grow:${S.split.f}">${S.split.f} ${tf(false)}</div></div>` : "";
  if (!S.who.includes(me.id) || me.ans === null) return `${top}${split}<p class="mt">This round started without you. You're in for the next one.</p>`;
  if (me.guess) return `${top}${split}<h2 class="mt">Locked in</h2><p class="mt" aria-live="polite">${waiting()}</p>${force()}`;
  if (S.mode === "count") {
    const n = picks && picks.n;
    return `${top}<h2 class="mt">How many of the ${S.who.length} said ${tf(true)}?</h2><p class="mt soft">Count yourself. You said ${tf(me.ans)}.</p>
    <div class="nums">${Array.from({ length: S.who.length + 1 }, (_, i) => btn("num", i, n === i ? "T" : "", `data-v="${i}" aria-pressed="${n === i}"`)).join("")}</div>
    ${btn("lock", picks ? "Lock in" : "Pick a number", "go", picks ? "" : "disabled")}${force()}`;
  }
  const others = S.who.filter(i => i !== me.id);
  if (S.mode === "who") {
    picks = picks || {}; const left = others.filter(i => !(i in picks)).length;
    return `${top}<h2 class="mt">Who said what?</h2><div class="mt">${others.map(i => `<div class="who"><span>${nm(i)}</span>${[true, false].map(v => btn("tag", TF(v), picks[i] === v ? (v ? "T" : "F") : "", `data-i="${i}" data-v="${v}" aria-pressed="${picks[i] === v}" aria-label="${nm(i)}: ${TF(v)}"`)).join("")}</div>`).join("")}</div>
    ${btn("lock", left ? `${left} left to guess` : "Lock in", "go", left ? "disabled" : "")}${force()}`;
  }
  picks = picks || []; const o = odd(), T = tf(o.target), left = o.need - picks.length;
  const q = o.solo ? "It's you. Pick someone to blame." : o.mine ? `You said ${T}. Who ${o.need === 1 ? "else did" : `are the other ${o.need}`}?` : o.need === 1 ? `Who said ${T}?` : `Which ${o.need} said ${T}?`;
  return `${top}${split}<h2>${q}</h2><div class="pick">${others.map(i => btn("pick", nm(i), picks.includes(i) ? (o.target ? "T" : "F") : "", `data-v="${i}" aria-pressed="${picks.includes(i)}"`)).join("")}</div>
  ${btn("lock", left ? `Pick ${left}${picks.length ? " more" : ""}` : "Lock in", "go", left ? "disabled" : "")}${force()}`;
}
function scores(pts) {
  return `<h3>Scores</h3><ul class="list">${[...S.players].sort((a, b) => b.score - a.score).map(p => `<li><span>${nm(p.id)}</span>${pts[p.id] ? `<span>+${pts[p.id]}</span>` : ""}<span class="pts">${p.score}</span></li>`).join("")}</ul>
  ${hosting() ? btn("start", "Next statement") + btn("lobby", "Players and settings", "alt") + btn("finish", "End game", "alt") : `<p class="mt soft">${esc(S.names[S.host])} picks what's next.</p>` + vWrite()}`;
}
function vCount() {
  const { count, total, pts } = S.res, g = me.guess, got = pts[me.id];
  const line = got === undefined || !g ? "" : `You guessed ${g.n}. ` + (got === 2 ? "Spot on, 2 points." : got ? "Nobody got it exactly and you were closest, 1 point." : "No points.");
  const part = (n, v, d) => n ? `<div class="side ${v ? "T" : "F"}" style="flex:${n}"><ul><li style="--d:${d}"><b class="num">${n}</b>${tf(v)}</li></ul></div>` : "";
  return `<p class="say sm">${esc(S.text)}</p><h2 class="mt after" style="--d:700">${count === total ? "Everyone" : count ? `${count} of ${total}` : "Nobody"} said ${tf(true)}</h2>
  <div class="out tally">${part(count, true, 700)}${part(total - count, false, 700)}</div>
  <div class="after" style="--d:1500"><p class="mt"><b>${line}</b></p>${scores(pts)}</div>`;
}
function vReveal() {
  if (S.mode === "count") return vCount();
  const R = S.res, side = v => S.who.filter(i => R.A[i] === v);
  const small = side(true).length <= side(false).length, order = [!small, small];   // smaller group lands last
  const all = !side(true).length || !side(false).length;
  let d = 300; const delay = {};
  for (const v of order) { for (const i of side(v)) { delay[i] = d; d += 350; } d += 700; }
  const solo = S.split && side(small).length === 1 ? side(small)[0] : null;
  const note = i => { const [a, b] = R.spotted[i]; return b && (S.mode === "who" || R.A[i] === R.target) ? `<small>${a === b ? (b === 1 ? "Guessed right" : `All ${b} guessed right`) : a ? `${a} of ${b} guessed right` : "Nobody guessed it"}</small>` : ""; };
  const got = R.pts[me.id], line = got === undefined ? "" : all && S.mode === "odd" ? "No odd one out this time, so no points." :
    solo === me.id ? (got ? "You fooled most of them. 1 point." : "They saw through you. No points.") : got ? `You got ${plural(got, "point")}.` : "No points for you this round.";
  return `<p class="say sm">${esc(S.text)}</p>
  ${all ? `<h2 class="mt">Everyone said ${tf(side(true).length > 0)}</h2>` : ""}
  <div class="out">${[true, false].filter(v => side(v).length).map(v => `<div class="side ${v ? "T" : "F"}"><p>${TF(v)}</p><ul>${side(v).map(i => `<li style="--d:${delay[i]}">${nm(i)}${note(i)}</li>`).join("")}</ul></div>`).join("")}</div>
  <div class="after" style="--d:${d}"><p class="mt"><b>${line}</b></p>
  ${scores(R.pts)}</div>`;
}
function vFinal() {
  const top = [...S.players].sort((a, b) => b.score - a.score), win = top.filter(p => p.score === (top[0] || {}).score);
  return `<h2 style="font-size:46px">${top[0] && top[0].score ? `${names(win.map(p => p.id === me.id ? "You" : esc(p.name)))} ${win.length === 1 && win[0].id !== me.id ? "wins" : "win"}` : "Nobody scored"}</h2>
  <p class="mt">${plural(S.n, "round")} played.</p><ul class="list mt">${top.map(p => `<li><span>${nm(p.id)}</span><span class="pts">${p.score}</span></li>`).join("")}</ul>
  ${hosting() ? btn("again", "Play again") : `<p class="mt soft">${esc(S.names[S.host])} can start another game.</p>`}`;
}
let lastHtml = "";
function render() {
  let h;
  if (!me) h = vHome(); else if (!S) h = vJoining();
  else h = `<div class="bar"><b>${me.code}</b><span>${S.n && S.phase !== "final" ? "Round " + S.n : ""}</span>${btn("leave", "Leave", "txt")}</div>${vNet()}` + { lobby: vLobby, answer: vAnswer, guess: vGuess, reveal: vReveal, final: vFinal }[S.phase]();
  if (h === lastHtml) return;
  const phase = me && S ? S.phase + S.r : "";
  const keep = {}; for (const e of $app.querySelectorAll("input,textarea")) keep[e.id] = e.value;
  const act = document.activeElement, fid = act && act.id, sel = act && act.selectionStart;
  const fa = act && act.dataset && act.dataset.a ? `[data-a="${act.dataset.a}"]` + (act.dataset.v ? `[data-v="${act.dataset.v}"]` : "") + (act.dataset.i ? `[data-i="${act.dataset.i}"]` : "") : "";
  $app.innerHTML = lastHtml = h;
  for (const id in keep) { const e = document.getElementById(id); if (e) e.value = keep[id]; }
  if (fid && document.getElementById(fid)) { const e = document.getElementById(fid); e.focus(); try { e.setSelectionRange(sel, sel); } catch {} }
  else if (fa) { const e = $app.querySelector(fa); if (e) e.focus({ preventScroll: true }); }
  if (phase !== lastPhase) {
    lastPhase = phase; scrollTo(0, 0);
    $app.classList.toggle("fresh", phase.startsWith("reveal")); clearTimeout(render.t);
    render.t = setTimeout(() => $app.classList.remove("fresh"), 12000);
  }
}

/* ---------- actions ---------- */
const val = id => (document.getElementById(id) || {}).value || "";
const act = {
  join() { const n = val("name").trim(), c = cleanCode(val("code")); err = !n ? "Enter your name first." : c.length !== 5 ? "The room code is 5 letters." : ""; err ? render() : enter(c, n, false); },
  host() { const n = val("name").trim(); if (!n) { err = "Enter your name first."; return render(); } enter(rid(5, "BCDFGHJKLMNPQRSTVWXZ"), n, true); },
  leave() {
    if (S && !confirm("Leave this game?")) return;
    if (hosting()) { const next = S.players.find(p => p.id !== me.id && p.on); if (next) { S.players = S.players.filter(p => p.id !== me.id); S.epoch++; S.host = next.id; S.v++; net && net.send("s", S); } }
    else if (net) net.send("p", { ...record(), gone: true });
    leaveNow();
  },
  take() { takeOver(); },
  async share() { try { if (navigator.share) await navigator.share({ title: "Odd one out", text: "Join my game: " + me.code, url: link() }); else { await navigator.clipboard.writeText(link()); addedMsg = "Link copied."; render(); } } catch {} },
  kick(b) { S.out.push(b.dataset.v); S.players = S.players.filter(p => p.id !== b.dataset.v); pushState(); },
  mode(b) { S.mode = b.dataset.v; pushState(); },
  deck(b) { const k = b.dataset.v, on = S.decks.includes(k); if (on && S.decks.length === 1) return; S.decks = on ? S.decks.filter(x => x !== k) : [...S.decks, k]; pushState(); },
  write() { writing = true; addedMsg = ""; render(); document.getElementById("own").focus(); },
  add() { const t = val("own").trim(); if (!t) return; me.adds.push({ id: rid(6), text: t }); writing = false; addedMsg = "Added to the pile."; pushMe(); render(); },
  start() { addedMsg = ""; newRound(); },
  skip() { newRound(true); },
  force() { advance(); },
  ans(b) { me.ans = b.dataset.v === "true"; render(); pushMe(); },
  pick(b) { const i = b.dataset.v, need = odd().need; picks = picks.includes(i) ? picks.filter(x => x !== i) : need === 1 ? [i] : picks.length < need ? [...picks, i] : picks; render(); },
  num(b) { picks = { n: +b.dataset.v }; render(); },
  tag(b) { picks[b.dataset.i] = b.dataset.v === "true"; render(); },
  lock() { me.guess = picks; render(); pushMe(); },
  lobby() { S.phase = "lobby"; pushState(); },
  finish() { S.phase = "final"; pushState(); },
  again() { S.players.forEach(p => p.score = 0); S.n = 0; S.phase = "lobby"; pushState(); }
};
$app.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && !b.disabled) { keepAwake(); act[b.dataset.a](b); } });
$app.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.target.matches("input,textarea")) { e.preventDefault(); e.target.id === "own" ? act.add() : act[cleanCode(val("code")) ? "join" : "host"](); } });
document.addEventListener("visibilitychange", () => { if (!document.hidden && me) { keepAwake(); lastState = lastState && Date.now(); net && net.wakeUp(); hosting() && S.players.forEach(p => H.seen[p.id] = Date.now()); hello(); } });
window.addEventListener("hashchange", () => { if (!me) { lastHtml = ""; render(); const c = document.getElementById("code"); if (c) c.value = cleanCode(location.hash.slice(1)); } });
setInterval(() => {
  if (!me) return;
  if (hosting()) {
    H.seen[me.id] = Date.now();
    for (const p of S.players) p.on = Date.now() - (H.seen[p.id] || 0) < AWAY;
    settle(); pushState();
  } else { hello(); render(); }
}, TICK);

/* ---------- boot: pick up where this phone left off ---------- */
(async () => {
  const d = load(), c = cleanCode(location.hash.slice(1));
  if (d && d.me && (!c || c === d.me.code)) {
    ({ me, S, H } = d); joinedAt = Date.now(); lastState = S ? Date.now() : 0;
    if (H) S.players.forEach(p => H.seen[p.id] = Date.now());
    if (hosting()) settle();
    render(); keepAwake(); await open_();
  } else render();
})();
