const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const film = document.getElementById("film-video");

// Groups of loops: play while in sight, start again together, one button stops them.
const groups = [...document.querySelectorAll("[data-group]")].map((el) => {
  const vids = [...el.querySelectorAll("[data-loop]")];
  const g = { el, vids, seen: false, held: calm, sync: "sync" in el.dataset };
  const play = () => vids.forEach((v) => v.play().catch(() => {}));
  g.update = () => (g.seen && !g.held && !g.dragging && !g.rest ? play() : vids.forEach((v) => v.pause()));
  if (g.sync) {
    const lead = vids[0];
    const again = () => { vids.forEach((v) => { v.currentTime = 0; }); g.update(); };
    lead.addEventListener("ended", () => setTimeout(again, 500));
    lead.addEventListener("timeupdate", () => { // keep the second screen in step
      const v = vids[1];
      if (!g.dragging && !v.seeking && v.readyState > 2 && Math.abs(v.currentTime - lead.currentTime) > 0.12) v.currentTime = lead.currentTime;
    });
  } else vids.forEach((v) => { v.loop = true; });

  const b = document.createElement("button");
  b.type = "button"; b.className = "motion";
  g.label = () => {
    const t = g.held ? "Play the recording" : "Pause the recording";
    if (!b.classList.contains("hero-motion")) { b.textContent = t; return; }
    b.setAttribute("aria-label", t);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.held ? "M8 5v14l11-7z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"}"/></svg>`;
  };
  b.addEventListener("click", () => { g.held = !g.held; g.label(); g.update(); });
  g.label();
  const under = el.nextElementSibling;
  if (under?.classList.contains("under")) under.append(b);
  else if (el.classList.contains("keys")) el.append(b);
  else if (el.classList.contains("stick")) el.querySelector(".emu-copy").append(b);
  else { b.classList.add("hero-motion"); g.label(); el.after(b); }
  new IntersectionObserver(([e]) => { g.seen = e.isIntersecting; g.update(); }, { threshold: 0.15 }).observe(el);
  return g;
});

// The board follows a finger: x on the phone picks the moment in both recordings.
const board = document.getElementById("board"), turn = groups.find((g) => g.el.contains(board)), finger = board.querySelector(".finger");
const T0 = 0.85, T1 = 3.45, X0 = 112 / 402, X1 = 372 / 402;
const ease = (u) => u * u * (3 - 2 * u);
const unease = (y) => { let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; ease(m) < y ? (a = m) : (b = m); } return a; };
let pos = 0, want = null;
const show = (x, on) => { finger.style.left = `${x * 100}%`; finger.style.opacity = on ? 1 : 0; };
const pump = () => { // one seek at a time, always to the newest place
  if (want === null || turn.vids.some((v) => v.seeking)) return;
  const t = want; want = null;
  turn.vids.forEach((v) => { v.currentTime = t; });
};
turn.vids.forEach((v) => v.addEventListener("seeked", pump));
const to = (p) => {
  pos = Math.min(1, Math.max(0, p));
  want = T0 + unease(pos) * (T1 - T0);
  board.setAttribute("aria-valuenow", Math.round(pos * 100));
  show(X0 + pos * (X1 - X0), true); pump();
};
let from = null, rest;
const hold = () => {
  clearTimeout(rest); turn.dragging = true; turn.update();
  turn.vids.forEach((v) => { if (v.readyState < 2) { v.preload = "auto"; v.load(); } });
  const t = turn.vids[0].currentTime; pos = t >= T1 ? 1 : t <= T0 ? 0 : ease((t - T0) / (T1 - T0));
};
const release = () => { rest = setTimeout(() => { turn.dragging = false; show(0, false); turn.update(); }, 1600); };
board.addEventListener("pointerdown", (e) => { hold(); from = [e.clientX, pos]; board.setPointerCapture(e.pointerId); to(pos); });
board.addEventListener("pointermove", (e) => { if (from) to(from[1] + (e.clientX - from[0]) / (board.clientWidth * (X1 - X0))); });
for (const n of ["pointerup", "pointercancel"]) board.addEventListener(n, () => { if (from) { from = null; release(); } });
board.addEventListener("keydown", (e) => {
  const s = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[e.key];
  if (!s && e.key !== "Home" && e.key !== "End") return;
  e.preventDefault(); if (!turn.dragging) hold();
  to(e.key === "Home" ? 0 : e.key === "End" ? 1 : pos + s); clearTimeout(rest); release();
});
(function dot() { // the finger that was there when it was recorded
  const v = turn.vids[0];
  if (!turn.dragging && turn.seen) {
    const u = (v.currentTime - T0) / (T1 - T0), on = u > -0.06 && u < 1.04 && v.currentTime > 0;
    show(X0 + ease(Math.min(1, Math.max(0, u))) * (X1 - X0), on);
  }
  requestAnimationFrame(dot);
})();

// Scroll scenes. Each [data-p] element gets --p, from 0 to 1, and the style sheet does the rest.
// Without this script, or with reduced motion, --p keeps its resting value from the style sheet.
const clamp = (v) => Math.min(1, Math.max(0, v));

// The apps: three buttons, one recording. Each button shows its own part and stops there.
const clip = document.getElementById("apps-video"), steps = [...document.querySelectorAll(".steps button")];
const PARTS = [[0, 1], [1.75, 3.6], [4.75, 10.25]]; // Chrome, Xcode, the simulator
let part = 0;
const pick = async (n) => {
  part = n; steps.forEach((b, i) => b.setAttribute("aria-pressed", i === n));
  const at = PARTS[n][calm ? 1 : 0];
  if (clip.readyState < 1) { clip.preload = "auto"; clip.load(); await new Promise((r) => clip.addEventListener("loadedmetadata", r, { once: true })); }
  if (part !== n) return;
  clip.pause();
  if (!calm) clip.animate([{ opacity: 0.25, transform: "scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" });
  clip.currentTime = at;
  if (!calm) clip.play().catch(() => {});
};
const stop = () => { if (!clip.paused && clip.currentTime >= PARTS[part][1]) clip.pause(); };
clip.addEventListener("timeupdate", stop);
steps.forEach((b, i) => { b.setAttribute("aria-pressed", i === 0); b.addEventListener("click", () => pick(i)); });
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (clip.readyState < 1) { clip.preload = "auto"; clip.load(); } } }, { rootMargin: "600px" }).observe(clip);
if (!calm) {
  document.documentElement.classList.add("moves");
  const rate = {
    leave: (r) => -r.top / r.height,
    enter: (r, h) => (h - r.top) / Math.min(h * 0.92, h * 0.5 + r.height * 0.5), // done when the part fills the screen
    pin: (r, h) => -r.top / (r.height - h),
    read: (r, h) => (h * 0.82 - r.top) / (h * 0.55),
  };
  const scenes = [...document.querySelectorAll("[data-p]")].map((el) => ({ el, by: el.dataset.p === "enter" ? el.closest("section, footer") : el, of: rate[el.dataset.p], now: null }));
  let busy = false;
  const step = () => {
    let more = false; const h = innerHeight;
    const rects = scenes.map((s) => s.by.getBoundingClientRect());
    scenes.forEach((s, i) => {
      const r = rects[i], p = clamp(s.of(r, h));
      if (s.now === p) return;
      const near = r.bottom > -h && r.top < 2 * h;
      s.now = s.now === null || !near || Math.abs(p - s.now) < 0.0008 ? p : s.now + (p - s.now) * 0.2; // a little weight
      if (s.now !== p) more = true;
      s.el.style.setProperty("--p", s.now.toFixed(4));
    });
    if (more) requestAnimationFrame(step); else busy = false;
  };
  const wake = () => { if (!busy) { busy = true; requestAnimationFrame(step); } };
  // Three recordings and a moving sofa are a lot at once: the recordings rest while the page moves.
  const seats = groups.filter((g) => g.el.matches(".sofa, .chair")); let still;
  const rest = (on) => seats.forEach((g) => { if (g.seen && g.rest !== on) { g.rest = on; g.update(); } else g.rest = on; });
  addEventListener("scroll", () => { rest(true); clearTimeout(still); still = setTimeout(rest, 160, false); }, { passive: true });
  addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); addEventListener("load", wake); wake();
}

// Film
const go = document.getElementById("film-play");
go.addEventListener("click", () => { go.hidden = true; film.controls = true; film.focus(); film.play(); });
film.addEventListener("ended", () => { film.controls = false; film.load(); go.hidden = false; });

// The bar at the top follows the light in the room.
const nav = document.querySelector(".nav"), evening = document.querySelector(".evening");
const light = () => { const r = evening.getBoundingClientRect(); nav.classList.toggle("night", r.top < 120 && r.bottom > 0); };
addEventListener("scroll", light, { passive: true }); light();

// Mark the files for this device.
const ua = navigator.userAgent;
const os = /Android/.test(ua) ? "android" : /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /Mac/.test(ua) ? "mac" : /Windows/.test(ua) ? "windows" : /Linux/.test(ua) ? "linux" : "";
document.querySelectorAll(`.files [data-os="${os}"]`).forEach((n) => n.classList.add("mine"));
document.querySelectorAll(`details[data-os="${os}"]`).forEach((n) => { n.open = true; });
