/* Helio Loom — interactions */
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= HERO LOOM ================= */
  const canvas = document.getElementById("loom");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, DPR = 1;
  const ANCHORS = 72;          // points around the sail ring
  const threads = [];          // edge point -> ring index
  const photons = [];          // light travelling along threads
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const start = performance.now();

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildThreads();
  }

  function buildThreads() {
    threads.length = 0;
    const count = W < 700 ? 60 : 120;
    for (let i = 0; i < count; i++) {
      // pick a point on the screen edge (top, right, left mostly — the sun side)
      const side = Math.random();
      let x, y;
      if (side < 0.45) { x = Math.random() * W; y = -20; }
      else if (side < 0.8) { x = W + 20; y = Math.random() * H * 0.8; }
      else { x = -20; y = Math.random() * H * 0.5; }
      threads.push({
        x, y,
        a: Math.floor(Math.random() * ANCHORS),
        delay: Math.random() * 0.6,
        hue: Math.random() < 0.18 ? "rose" : "gold",
      });
    }
  }

  // Ring geometry: a tilted circle projected to 2D
  function ringPoint(i, t) {
    const cx = W * (W < 700 ? 0.5 : 0.68);
    const cy = H * (W < 700 ? 0.3 : 0.38);
    const R = Math.min(W, H) * (W < 700 ? 0.3 : 0.26);
    const spin = t * 0.00012;
    const ang = (i / ANCHORS) * Math.PI * 2 + spin;
    const tiltX = 1.15 + pointer.y * 0.35;     // rotation around x-axis
    const tiltZ = -0.35 + pointer.x * 0.4;     // roll
    // circle in xz plane
    let x = Math.cos(ang) * R, y = 0, z = Math.sin(ang) * R;
    // rotate around x
    const y1 = y * Math.cos(tiltX) - z * Math.sin(tiltX);
    const z1 = y * Math.sin(tiltX) + z * Math.cos(tiltX);
    // rotate around z
    const x2 = x * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
    const y2 = x * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
    const persp = 600 / (600 + z1);
    return { x: cx + x2 * persp, y: cy + y2 * persp, z: z1, cx, cy };
  }

  function spawnPhoton() {
    const th = threads[Math.floor(Math.random() * threads.length)];
    photons.push({ th, p: 0, speed: 0.004 + Math.random() * 0.006 });
  }

  const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);

  function frame(now) {
    const t = now - start;
    const intro = reduceMotion ? 1 : t / 2200; // threads draw in over 2.2s
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    ctx.clearRect(0, 0, W, H);
    const ring = [];
    for (let i = 0; i < ANCHORS; i++) ring.push(ringPoint(i, reduceMotion ? 0 : t));

    // threads
    ctx.lineWidth = 0.7;
    for (const th of threads) {
      const p = ease((intro - th.delay) / 0.6);
      if (p <= 0) continue;
      const end = ring[th.a];
      const ex = th.x + (end.x - th.x) * p;
      const ey = th.y + (end.y - th.y) * p;
      const back = end.z > 0 ? 0.5 : 1;
      ctx.strokeStyle = th.hue === "gold"
        ? `rgba(255, 201, 74, ${0.16 * back})`
        : `rgba(255, 122, 168, ${0.2 * back})`;
      ctx.beginPath(); ctx.moveTo(th.x, th.y); ctx.lineTo(ex, ey); ctx.stroke();
    }

    // sail ring: woven mesh between opposite-ish anchors
    const ringP = ease((intro - 0.7) / 0.5);
    if (ringP > 0) {
      ctx.lineWidth = 0.6;
      for (let i = 0; i < ANCHORS; i += 3) {
        const a = ring[i], b = ring[(i + Math.floor(ANCHORS * 0.38)) % ANCHORS];
        ctx.strokeStyle = `rgba(238, 241, 255, ${0.13 * ringP})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.lineWidth = 2;
      for (let i = 0; i < ANCHORS; i++) {
        const a = ring[i], b = ring[(i + 1) % ANCHORS];
        const front = a.z < 0;
        ctx.strokeStyle = `rgba(255, 201, 74, ${(front ? 0.95 : 0.35) * ringP})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      // the beam home: pulses down from ring centre to the horizon
      const c = ring[0];
      const pulse = reduceMotion ? 0.6 : 0.5 + 0.5 * Math.sin(t * 0.003);
      const grad = ctx.createLinearGradient(c.cx, c.cy, c.cx, H);
      grad.addColorStop(0, `rgba(255, 201, 74, ${0.55 * ringP})`);
      grad.addColorStop(1, `rgba(255, 122, 168, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2 + pulse * 4;
      ctx.beginPath(); ctx.moveTo(c.cx, c.cy); ctx.lineTo(c.cx, H); ctx.stroke();

      // core glow
      const g = ctx.createRadialGradient(c.cx, c.cy, 0, c.cx, c.cy, 40 + pulse * 12);
      g.addColorStop(0, `rgba(255, 220, 140, ${0.9 * ringP})`);
      g.addColorStop(1, "rgba(255, 201, 74, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(c.cx, c.cy, 60, 0, Math.PI * 2); ctx.fill();
    }

    // photons travelling into the sail
    if (!reduceMotion && intro > 1 && photons.length < 40 && Math.random() < 0.35) spawnPhoton();
    for (let i = photons.length - 1; i >= 0; i--) {
      const ph = photons[i];
      ph.p += ph.speed;
      if (ph.p >= 1) { photons.splice(i, 1); continue; }
      const end = ring[ph.th.a];
      const x = ph.th.x + (end.x - ph.th.x) * ph.p;
      const y = ph.th.y + (end.y - ph.th.y) * ph.p;
      ctx.fillStyle = ph.th.hue === "gold" ? "rgba(255, 225, 150, .9)" : "rgba(255, 170, 200, .9)";
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    }

    if (!reduceMotion) requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  });
  resize();
  requestAnimationFrame(frame);
  requestAnimationFrame(() => root.classList.add("loaded"));

  /* ================= HOW IT WORKS ================= */
  const stages = [
    { title: "Catch", text: "Mirror-thin sails, woven from 40,000 kilometres of photovoltaic thread, hold their shape by spinning slowly like a skater.", fact: "In orbit there are no clouds and no night. Each square metre collects about eight times what it would on a rooftop." },
    { title: "Convert", text: "Every thread turns light into electricity on the spot, then hands it to the sail's core, where it's shaped into a steady 5.8 GHz signal.", fact: "That's the same frequency band as your home Wi-Fi, at a fraction of the intensity of midday sunlight." },
    { title: "Beam", text: "A phased array steers the beam to a receiver below, correcting for the planet's turn hundreds of times a second.", fact: "If the beam loses its lock with the ground pilot signal, it spreads out harmlessly within milliseconds." },
    { title: "Receive", text: "On the ground, a field of fine wire mesh turns the beam back into electricity and feeds it straight into the local grid.", fact: "The mesh lets sunlight and rain through, so the land underneath stays farmland." },
  ];
  const stageBtns = [...document.querySelectorAll(".stage")];
  const panel = document.getElementById("stage-panel");
  const fill = document.querySelector(".track-fill");

  function setStage(i) {
    const s = stages[i];
    stageBtns.forEach((b, j) => {
      b.classList.toggle("is-active", j === i);
      b.classList.toggle("is-done", j < i);
      b.setAttribute("aria-selected", j === i ? "true" : "false");
      b.tabIndex = j === i ? 0 : -1;
    });
    fill.style.width = `${(i / (stages.length - 1)) * 100}%`;
    panel.querySelector(".stage-title").textContent = s.title;
    panel.querySelector(".stage-text").textContent = s.text;
    panel.querySelector(".stage-fact").textContent = s.fact;
    panel.classList.remove("swap"); void panel.offsetWidth; panel.classList.add("swap");
  }
  stageBtns.forEach((b, i) => {
    b.addEventListener("click", () => setStage(i));
    b.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = (i + (e.key === "ArrowRight" ? 1 : -1) + stages.length) % stages.length;
      setStage(n); stageBtns[n].focus();
    });
  });
  setStage(0);

  /* ================= RECEIVERS ================= */
  const cities = [
    { name: "Reykjavík", x: 120, y: 368, mw: 410, homes: 300000 },
    { name: "Lagos", x: 245, y: 318, mw: 1250, homes: 920000 },
    { name: "Atacama", x: 375, y: 320, mw: 880, homes: 640000 },
    { name: "Hokkaido", x: 495, y: 372, mw: 560, homes: 410000 },
  ];
  const svgNS = "http://www.w3.org/2000/svg";
  const recvG = document.getElementById("receivers");
  const beam = document.getElementById("beam");
  const sail = document.getElementById("sail");
  const cityBtns = [...document.querySelectorAll(".city")];
  const rMw = document.getElementById("r-mw");
  const rHomes = document.getElementById("r-homes");
  const rStatus = document.getElementById("r-status");

  const recvEls = cities.map((c) => {
    const g = document.createElementNS(svgNS, "g");
    g.setAttribute("class", "recv");
    g.innerHTML = `<circle class="pulse" cx="${c.x}" cy="${c.y}" r="6"></circle>
      <circle cx="${c.x}" cy="${c.y}" r="6"></circle>
      <text x="${c.x}" y="${c.y + 26}" text-anchor="middle">${c.name}</text>`;
    recvG.appendChild(g);
    return g;
  });

  function countTo(el, to, suffix = "") {
    if (reduceMotion) { el.textContent = to.toLocaleString("en-GB") + suffix; return; }
    const from = parseInt(el.textContent.replace(/\D/g, ""), 10) || 0;
    const t0 = performance.now();
    const step = (now) => {
      const p = ease((now - t0) / 700);
      el.textContent = Math.round(from + (to - from) * p).toLocaleString("en-GB") + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let lockTimer;
  function setCity(i, instant = false) {
    const c = cities[i];
    cityBtns.forEach((b, j) => {
      b.classList.toggle("is-active", j === i);
      b.setAttribute("aria-pressed", j === i ? "true" : "false");
    });
    recvEls.forEach((g, j) => g.classList.toggle("is-active", j === i));
    // slide the sail along its orbit above the city
    const sx = 300 + (c.x - 300) * 0.55;
    sail.setAttribute("transform", `translate(${sx} 92)`);
    beam.classList.add("retarget");
    rStatus.textContent = "Retargeting";
    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => {
      beam.setAttribute("x1", sx); beam.setAttribute("y1", 100);
      beam.setAttribute("x2", c.x); beam.setAttribute("y2", c.y);
      beam.classList.remove("retarget");
      rStatus.textContent = "Locked";
    }, instant || reduceMotion ? 0 : 650);
    countTo(rMw, c.mw, " MW");
    countTo(rHomes, c.homes);
  }
  cityBtns.forEach((b, i) => b.addEventListener("click", () => setCity(i)));
  setCity(0, true);

  /* ================= JOIN FORM ================= */
  const form = document.querySelector(".join-form");
  const email = document.getElementById("email");
  const msg = form.querySelector(".form-msg");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    if (!ok) {
      email.setAttribute("aria-invalid", "true");
      msg.className = "form-msg err";
      msg.textContent = "That email address looks incomplete. Check it has an @ and a domain, like you@example.com.";
      email.focus();
      return;
    }
    email.removeAttribute("aria-invalid");
    msg.className = "form-msg ok";
    msg.textContent = "You've joined the first beam. We'll email you when Loom-12 switches on.";
    form.querySelector("button").disabled = true;
  });
})();
