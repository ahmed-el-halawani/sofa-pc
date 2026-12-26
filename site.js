const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const film = document.getElementById("film-video");

// Groups of loops: play while in sight, start again together, one button stops them.
const groups = [...document.querySelectorAll("[data-group]")].map((el) => {
  const vids = [...el.querySelectorAll("[data-loop]")];
  const g = { el, vids, seen: false, held: calm, sync: "sync" in el.dataset };
  const play = () => vids.forEach((v) => { if (!v.dataset.done) v.play().catch(() => {}); });
  g.update = () => (g.seen && !g.held && !g.dragging ? play() : vids.forEach((v) => v.pause()));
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
  else if (!calm) { // the hero plays once; its button goes when that is over
    b.classList.add("hero-motion"); g.label(); el.after(b);
    let left = vids.length;
    vids.forEach((v) => v.addEventListener("ended", () => { if (!--left) b.remove(); }));
  }
  new IntersectionObserver(([e]) => { g.seen = e.isIntersecting; g.update(); }, { threshold: 0.15 }).observe(el);
  return g;
});

// Hero: the sofa settles, plays a while, then rests, so nothing moves for ever next to the text.
groups.filter((g) => g.el.matches(".sofa, .chair")).forEach((g) => g.vids.forEach((v) => {
  v.loop = false;
  v.addEventListener("ended", () => { v.dataset.done = 1; });
}));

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
const os = /Android/.test(ua) ? "android" : /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /Mac/.test(ua) ? "mac" : /Windows/.test(ua) ? "windows" : "";
document.querySelectorAll(`.files [data-os="${os}"]`).forEach((n) => n.classList.add("mine"));
document.querySelectorAll(`details[data-os="${os}"]`).forEach((n) => { n.open = true; });
