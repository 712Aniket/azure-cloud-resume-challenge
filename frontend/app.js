(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);

  /* ---------- portfolio interaction analytics ---------- */
  const trackPortfolioEvent = (itemType, itemId, eventType) => {
    const endpoint = "https://aniket-portfolio-api.azurewebsites.net/api/portfolio-event";

    const payload = JSON.stringify({
      item_type: itemType,
      item_id: itemId,
      event_type: eventType
    });

    const blob = new Blob([payload], { type: "application/json" });

    fetch(endpoint, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true
    }).catch((error) => {
      console.warn("Portfolio analytics event could not be sent:", error);
    });
  };

  /* ---------- nav ---------- */
  const nav = $("#nav"), burger = $("#burger"), dw = $("#dw"), panel = $("#menu");
  const onScroll = () => nav.classList.toggle("solid", scrollY > 20);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  // Left drawer (Light Elves pattern): slides in from the menu button, parts come in one after another.
  const openMenu = (o) => {
    dw.classList.toggle("open", o); dw.setAttribute("aria-hidden", !o); panel.inert = !o;
    burger.setAttribute("aria-expanded", o); document.body.classList.toggle("menu-open", o);
    if (o) { const cur = $$("main section[id]").filter((sec) => sec.getBoundingClientRect().top < innerHeight * 0.4).pop()?.id;
      $$(".dw-list a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + cur));
      setTimeout(() => $(".dw-x").focus(), 60); }
    else burger.focus({ preventScroll: true });
  };
  burger.addEventListener("click", () => openMenu(true));
  $$("[data-close]", dw).forEach((el) => el.addEventListener("click", () => openMenu(false)));
  addEventListener("keydown", (e) => {
    if (!dw.classList.contains("open")) return;
    if (e.key === "Escape") openMenu(false);
    if (e.key === "Tab") { const f = $$("a, button", panel), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  });
  addEventListener("resize", () => innerWidth > 900 && dw.classList.contains("open") && openMenu(false));

  /* ---------- visitor location + local clock ---------- */

const clock = $("#clock");
const visitorLocation = $("#visitor-location");

const updateClock = () => {
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12"
  }).format(new Date());

  if (clock) clock.textContent = time;
  $$(".dw-clock").forEach((el) => (el.textContent = time));
};

const updateLocation = async () => {
  const locations = [visitorLocation, ...$$(".dw-location")];

  try {
    const response = await fetch("https://ipwho.is/", {
      cache: "no-store"
    });

    if (!response.ok) throw new Error("Location lookup failed");

    const data = await response.json();

    if (!data.success) throw new Error("Location unavailable");

    const city = data.city;
    const country = data.country;

    const locationText = [city, country]
      .filter(Boolean)
      .join(", ");

    locations.forEach((el) => {
      if (el) el.textContent = locationText || "Location unavailable";
    });
  } catch (error) {
    locations.forEach((el) => {
      if (el) el.textContent = "Location unavailable";
    });

    console.warn("Visitor location unavailable:", error);
  }
};

updateClock();
setInterval(updateClock, 15000);
updateLocation();

  /* ---------- typed command ---------- */
  const typed = $("#typed"), CMDS = ["whoami", "kubectl get engineer aniket-pawar", "terraform plan -out=career.tfplan", "az login --tenant devops"];
  if (RM) typed.textContent = CMDS[0];
  else (async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(500);
    for (let k = 0; ; k = (k + 1) % CMDS.length) {
      const c = CMDS[k];
      for (let i = 1; i <= c.length; i++) { typed.textContent = c.slice(0, i); await wait(45 + Math.random() * 45); }
      await wait(k === 0 ? 2600 : 2000);
      for (let i = c.length; i >= 0; i--) { typed.textContent = c.slice(0, i); await wait(18); }
      await wait(300);
    }
  })();

  /* ---------- globe ---------- */
  const cv = $("#globe"), g = cv.getContext("2d");
  const L = window.LAND || [];
  const PUNE = [18.52, 73.86];
  const CITIES = [[38.9, -77.4], [45.6, -121.2], [52.4, 4.9], [50.1, 8.7], [1.35, 103.8], [35.7, 139.7], [-33.9, 151.2], [-23.5, -46.6], [25.2, 55.3]];
  const NAMES = ["virginia", "oregon", "amsterdam", "frankfurt", "singapore", "tokyo", "sydney", "são paulo", "dubai"];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const STARS = Array.from({ length: 140 }, () => [rnd(), rnd(), rnd() * 1.2 + 0.3, rnd()]);
  const SATS = [{ r: 1.32, tilt: 0.42, sp: 0.22, ph: 0 }, { r: 1.5, tilt: -0.28, sp: -0.14, ph: 2.1 }];
  const R2D = Math.PI / 180;
  const vec = (lat, lon) => [Math.cos(lat * R2D) * Math.cos(lon * R2D), Math.cos(lat * R2D) * Math.sin(lon * R2D), Math.sin(lat * R2D)];
  const arcs = CITIES.map(([la, lo], i) => {
    const a = vec(...PUNE), b = vec(la, lo), d = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), N = 64, pts = [];
    for (let k = 0; k <= N; k++) { const u = k / N, s1 = Math.sin((1 - u) * d) / Math.sin(d), s2 = Math.sin(u * d) / Math.sin(d), p = [a[0] * s1 + b[0] * s2, a[1] * s1 + b[1] * s2, a[2] * s1 + b[2] * s2];
      pts.push([Math.asin(p[2]) / R2D, Math.atan2(p[1], p[0]) / R2D, 1 + Math.sin(Math.PI * u) * (0.04 + d * 0.035)]); }
    return { pts, to: [la, lo], name: NAMES[i], speed: 0.16 + (i % 4) * 0.035, off: i * 0.37 };
  });
  let W = 0, H = 0, DPR = 1, vis = true, drag = 0, dragV = 0, down = null;
  let appreciationSignalStartedAt = 0;
  const appreciationSignalDuration = 1500;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const networkSvg = document.createElementNS(SVG_NS, "svg");
  networkSvg.id = "portfolio-heart-pune-link";
  networkSvg.setAttribute("aria-hidden", "true");

  const networkPath = document.createElementNS(SVG_NS, "path");
  networkPath.setAttribute("class", "portfolio-network-path");

  // Seven small data points matching the existing globe packets.
  const signalDots = Array.from({ length: 7 }, (_, i) => {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("class", "portfolio-network-dot");
    dot.setAttribute("r", String(2.6 - i * 0.3));
    dot.setAttribute("fill", `rgb(255, ${190 + i * 6}, ${80 + i * 20})`);
    dot.style.opacity = "0";
    return dot;
  });

  networkSvg.append(networkPath, ...signalDots);  document.body.appendChild(networkSvg);

  const heartAnchor = document.querySelector(
    ".portfolio-like-control--explorer .portfolio-like-orb"
  );
  const size = () => { DPR = Math.min(innerWidth < 700 ? 1.5 : 2, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR; };
  size(); addEventListener("resize", size);
  new IntersectionObserver(([e]) => (vis = e.isIntersecting)).observe(cv);
  cv.style.pointerEvents = "auto";
  cv.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = e.clientX; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
  cv.style.cursor = "grab";
  cv.addEventListener("pointermove", (e) => { if (down == null) return; const dx = e.clientX - down; down = e.clientX; drag += dx * 0.25; dragV = dx * 0.25; });
  cv.addEventListener("pointerup", () => { down = null; cv.style.cursor = "grab"; }); cv.addEventListener("pointercancel", () => (down = null));
  function proj(lat, lon, lat0, lon0) {
    const p = lat * R2D, l = (lon - lon0) * R2D, p0 = lat0 * R2D;
    return [Math.cos(p) * Math.sin(l), Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l), Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)];
  }
  function sat(sv, t, cx, cy, Rr, front) {
    const a = t * sv.sp + sv.ph, x = Math.cos(a) * sv.r, z = Math.sin(a) * sv.r, y = z * Math.sin(sv.tilt) * 0.35 + x * Math.sin(sv.tilt) * 0.25;
    if ((z > 0) !== front) return;
    const X = cx + x * Rr, Y = cy - y * Rr;
    g.fillStyle = front ? "rgba(255,207,110,.95)" : "rgba(255,207,110,.25)"; g.beginPath(); g.arc(X, Y, front ? 3 : 2, 0, 7); g.fill();
    if (front) { g.strokeStyle = "rgba(255,207,110,.35)"; g.beginPath(); g.moveTo(X - 9, Y); g.lineTo(X + 9, Y); g.stroke(); }
  }
  function orbitPath(sv, cx, cy, Rr, front) {
    g.beginPath(); let pen = false;
    for (let k = 0; k <= 90; k++) { const a = (k / 90) * Math.PI * 2, x = Math.cos(a) * sv.r, z = Math.sin(a) * sv.r, y = z * Math.sin(sv.tilt) * 0.35 + x * Math.sin(sv.tilt) * 0.25;
      if ((z > 0) === front) { const X = cx + x * Rr, Y = cy - y * Rr; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } else pen = false; }
    g.strokeStyle = front ? "rgba(150,175,210,.16)" : "rgba(150,175,210,.07)"; g.lineWidth = 1; g.setLineDash([2, 5]); g.stroke(); g.setLineDash([]);
  }
  function updateHeartPuneConnector(puneX, puneY, visible) {
    const heartRect = heartAnchor?.getBoundingClientRect();

    if (!heartRect || !visible) {
      networkSvg.style.opacity = "0";
      signalDots.forEach(dot => dot.style.opacity = "0");
      return;
    }

    networkSvg.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);

    // Fixed heart; moving Pune destination.
    const sx = heartRect.left + heartRect.width / 2;
    const sy = heartRect.top + heartRect.height / 2;
    const ex = puneX;
    const ey = puneY;

    // Preserve the existing broad curved connection.
    const dx = ex - sx;
    const dy = ey - sy;
    const distance = Math.hypot(dx, dy) || 1;
    const bend = Math.min(220, Math.max(140, distance * 0.24));
    const nx = dy / distance;
    const ny = -dx / distance;

    const c1x = sx + dx * 0.30 + nx * bend;
    const c1y = sy + dy * 0.30 + ny * bend;
    const c2x = sx + dx * 0.70 + nx * bend;
    const c2y = sy + dy * 0.70 + ny * bend;

    networkPath.setAttribute(
      "d",
      `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`
    );

    const age = appreciationSignalStartedAt
      ? performance.now() - appreciationSignalStartedAt
      : -1;

    const duration = appreciationSignalDuration;
    const active = age >= 0 && age <= duration + 350;

    networkSvg.classList.toggle("is-active", active);

    if (!active) {
      networkSvg.style.opacity = "0";
      signalDots.forEach(dot => dot.style.opacity = "0");
      return;
    }

    const progress = Math.max(0, Math.min(1, age / duration));
    const eased = progress * progress * (3 - 2 * progress);

    const fadeIn = Math.min(1, age / 160);
    const fadeOut = Math.max(0, Math.min(1, (duration + 350 - age) / 350));
    networkSvg.style.opacity = String(Math.min(fadeIn, fadeOut));

    // IMPORTANT: obtain packet coordinates from the curved SVG path.
    // The path is recalculated each frame as Pune moves with the globe.
    const pathLength = networkPath.getTotalLength();

    signalDots.forEach((dot, i) => {
      const dotProgress = Math.max(0, eased - i * 0.018);
      const point = networkPath.getPointAtLength(
        pathLength * dotProgress
      );

      dot.setAttribute("cx", point.x);
      dot.setAttribute("cy", point.y);

      const opacity = (1 - i / 7) * 0.95;
      dot.style.opacity =
        age <= duration && eased > 0
          ? String(opacity)
          : "0";
    });
  }

  function draw(ms) {
    const t = ms / 1000;
    if (!down) { drag += dragV; dragV *= 0.94; }
    const lon0 = 64 + (RM ? 0 : 34 * Math.sin(t * 0.07)) - drag, lat0 = 14;
    const cx = W / 2, cy = H / 2, Rr = Math.min(W, H) * 0.4;
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
    // stars
    for (const [sx, sy, sr, sp] of STARS) { const tw = RM ? 0.6 : 0.45 + 0.55 * Math.sin(t * (0.6 + sp) + sp * 20); g.fillStyle = `rgba(220,230,255,${(0.18 * tw).toFixed(3)})`; g.fillRect(sx * W, sy * H, sr, sr); }
    // sphere
    const sg = g.createRadialGradient(cx - Rr * 0.3, cy - Rr * 0.35, Rr * 0.1, cx, cy, Rr);
    sg.addColorStop(0, "rgba(30,52,88,.55)"); sg.addColorStop(1, "rgba(12,22,40,.25)");
    g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, Rr, 0, 7); g.fill();
    g.strokeStyle = "rgba(150,175,210,.18)"; g.lineWidth = 1; g.stroke();
    const hg = g.createRadialGradient(cx, cy, Rr * 0.95, cx, cy, Rr * 1.18); hg.addColorStop(0, "rgba(255,178,36,.10)"); hg.addColorStop(1, "rgba(255,178,36,0)");
    g.fillStyle = hg; g.beginPath(); g.arc(cx, cy, Rr * 1.18, 0, 7); g.fill();
    for (const sv of SATS) { orbitPath(sv, cx, cy, Rr, false); sat(sv, t, cx, cy, Rr, false); }
    // land dots
    for (let i = 0; i < L.length; i += 2) {
      const [x, y, z] = proj(L[i + 1], L[i], lat0, lon0); if (z <= 0.02) continue;
      g.fillStyle = `rgba(160,182,215,${(0.22 + 0.7 * z).toFixed(3)})`;
      const s = 0.8 + 1.3 * z; g.fillRect(cx + x * Rr - s / 2, cy - y * Rr - s / 2, s, s);
    }
    // arcs + packets
    for (const a of arcs) {
      g.beginPath(); let pen = false;
      const P = a.pts.map(([la, lo, h]) => { const [x, y, z] = proj(la, lo, lat0, lon0); return [cx + x * Rr * h, cy - y * Rr * h, z + (h - 1) * 1.4]; });
      for (const [x, y, z] of P) { if (z > -0.05) { pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; } else pen = false; }
      g.strokeStyle = "rgba(255,178,36,.28)"; g.lineWidth = 1.2; g.stroke();
      const u = RM ? 0.6 : ((t * a.speed + a.off) % 1.25) / 1.0;
      if (u <= 1) for (let k = 0; k < 7; k++) {
        const uu = u - k * 0.018; if (uu < 0) break;
        const [x, y, z] = P[Math.min(P.length - 1, Math.floor(uu * (P.length - 1)))]; if (z < -0.05) continue;
        g.fillStyle = `rgba(255,${190 + k * 6},${80 + k * 20},${(1 - k / 7) * 0.95})`; g.beginPath(); g.arc(x, y, (2.6 - k * 0.3), 0, 7); g.fill();
      }
      const [ex, ey, ez] = proj(a.to[0], a.to[1], lat0, lon0);
      if (ez > 0) { const X = cx + ex * Rr, Y = cy - ey * Rr;
        g.fillStyle = "rgba(255,207,110,.9)"; g.beginPath(); g.arc(X, Y, 2.4, 0, 7); g.fill();
        if (u > 1 && u < 1.25) { const q = (u - 1) / 0.25; g.strokeStyle = `rgba(255,207,110,${(1 - q) * 0.9})`; g.lineWidth = 1.5; g.beginPath(); g.arc(X, Y, 3 + q * 22, 0, 7); g.stroke(); }
        if (ez > 0.35 && W > 500) { g.font = "500 10.5px 'Geist Mono', monospace"; g.fillStyle = `rgba(139,155,179,${Math.min(0.75, (ez - 0.35) * 2).toFixed(2)})`; g.fillText(a.name, X + 7, Y + 3); } }
    }
    for (const sv of SATS) { orbitPath(sv, cx, cy, Rr, true); sat(sv, t, cx, cy, Rr, true); }

    // Pune
    const [px, py, pz] = proj(...PUNE, lat0, lon0);

    if (pz > 0) {
      const X = cx + px * Rr;
      const Y = cy - py * Rr;
      const pu = RM ? 0.5 : (t % 2.2) / 2.2;

      const canvasRect = cv.getBoundingClientRect();

      // Update the destination on every globe frame.
      updateHeartPuneConnector(
        canvasRect.left + X,
        canvasRect.top + Y,
        true
      );

      const signalAge = appreciationSignalStartedAt
        ? performance.now() - appreciationSignalStartedAt
        : -1;

      // Brief arrival illumination at Pune.
      if (
        signalAge >= appreciationSignalDuration &&
        signalAge < appreciationSignalDuration + 850
      ) {
        const impact = 1 -
          (signalAge - appreciationSignalDuration) / 850;

        const pulseRadius = 8 + (1 - impact) * 19;

        g.save();

        // Warm golden glow surrounding the Pune node.
        const glow = g.createRadialGradient(X, Y, 1, X, Y, 25);
        glow.addColorStop(0, `rgba(220,255,235,${impact * 0.9})`);
        glow.addColorStop(0.3, `rgba(74,222,128,${impact * 0.5})`);
        glow.addColorStop(1, "rgba(74,222,128,0)");

        g.fillStyle = glow;
        g.beginPath();
        g.arc(X, Y, 25, 0, Math.PI * 2);
        g.fill();

        // Expanding golden arrival pulse.
        g.strokeStyle = `rgba(74,222,128,${impact * 0.9})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(X, Y, pulseRadius, 0, Math.PI * 2);
        g.stroke();

        // Bright golden centre.
        g.fillStyle = "#eafff1";
        g.shadowColor = "#4ade80";
        g.shadowBlur = 24;
        g.beginPath();
        g.arc(X, Y, 5.5, 0, Math.PI * 2);
        g.fill();

        g.restore();
      }

      // Existing Pune marker, unchanged.
      g.strokeStyle = `rgba(255,178,36,${(1 - pu) * 0.8})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(X, Y, 5 + pu * 26, 0, 7);
      g.stroke();

      g.fillStyle = "#ffb224";
      g.shadowColor = "#ffb224";
      g.shadowBlur = 16;
      g.beginPath();
      g.arc(X, Y, 4.5, 0, 7);
      g.fill();
      g.shadowBlur = 0;

      if (W > 500) {
        g.font = "500 12px 'Geist Mono', monospace";
        g.fillStyle = "rgba(232,238,246,.85)";
        g.fillText("pune · IST", X + 12, Y - 10);
      }

      if (
        appreciationSignalStartedAt &&
        signalAge > appreciationSignalDuration + 700
      ) {
        appreciationSignalStartedAt = 0;
      }
    } else {
      updateHeartPuneConnector(0, 0, false);
    }
  }
  // Clicking the Explorer heart launches the direct signal towards Pune.
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element
      ? event.target.closest(
          ".portfolio-like-control--explorer [data-like-button]"
        )
      : null;

    if (!button) return;

    appreciationSignalStartedAt = performance.now();
  });

  let raf;
  const loop = (ms) => { if (vis) draw(ms); raf = requestAnimationFrame(loop); };
  if (RM) { draw(0); addEventListener("resize", () => draw(0)); } else raf = requestAnimationFrame(loop);
  document.fonts?.ready.then(() => RM && draw(0));

  /* ---------- reveals + counters ---------- */
  $$(".metrics .mt, .about-r p, .e, .proj, .labs a, .layers li, .cert, .contact-r").forEach((e) => e.classList.add("rv"));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add("in"); io.unobserve(e.target); }), { rootMargin: "0px 0px -8% 0px" });
  $$(".rv").forEach((e, i) => { e.style.transitionDelay = (i % 4) * 60 + "ms"; io.observe(e); });
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const b = e.target, n = +b.dataset.count, suf = b.dataset.suffix || "", t0 = performance.now();
    if (RM) return;
    const step = (ms) => { const p = ease((ms - t0) / 1100); b.textContent = Math.round(n * p) + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((b) => cio.observe(b));

  /* ---------- country-wise visitor statistics (Azure Function + Cosmos DB) ---------- */
  const countryList = $("#country-list");
  const countryStatus = $("#country-status");
  const countrySection = document.querySelector(".country-stats");
  const local = new URLSearchParams(location.search).has("nocount");

  const showCountryMessage = (message, status) => {
    if (countrySection) countrySection.hidden = false;
    if (countryStatus) countryStatus.textContent = status;

    if (countryList) {
      const note = document.createElement("p");
      note.className = "country-empty";
      note.textContent = message;
      countryList.replaceChildren(note);
    }
  };

  const countryArray = (input) => {
    if (Array.isArray(input)) return input;

    if (input && typeof input === "object") {
      return Object.entries(input).map(([code, value]) =>
        value && typeof value === "object"
          ? { ...value, code: value.code || code }
          : { code, count: value }
      );
    }

    return [];
  };

  const renderCountries = (input) => {
    if (!countryList) return;

    const rows = countryArray(input).map((c) => ({
      name: String(c.name || c.country_name || c.country || c.code || "Unknown"),
      code: String(c.code || c.country_code || "").toUpperCase(),
      flag: String(c.flag || c.emoji || "🌐"),
      count: Number(c.count ?? c.visitor_count ?? 0)
    }))
    .filter(c => Number.isFinite(c.count) && c.count > 0)
    .sort((a, b) => b.count - a.count);

    if (!rows.length) {
      showCountryMessage(
        "Country statistics will appear when the visitor API returns country data.",
        "No country data available"
      );
      return;
    }

    countryList.replaceChildren();

    rows.forEach(c => {
      const card = document.createElement("article");
      card.className = "country-card";

      const flag = document.createElement("span");
      flag.className = "country-flag";
      flag.setAttribute("aria-hidden", "true");
      flag.textContent = c.flag;

      const name = document.createElement("span");
      name.className = "country-name";
      name.append(document.createTextNode(c.name));

      const code = document.createElement("small");
      code.textContent = c.code;
      name.appendChild(code);

      const count = document.createElement("b");
      count.textContent = c.count.toLocaleString("en-IN");

      const visits = document.createElement("span");
      visits.className = "country-visits";
      visits.textContent = "visits";

      card.append(flag, name, count, visits);
      countryList.appendChild(card);
    });

    if (countrySection) countrySection.hidden = false;
    if (countryStatus) {
      countryStatus.textContent =
        `${rows.length} ${rows.length === 1 ? "country" : "countries"} represented`;
    }
  };

  const loadCountryStats = async () => {
    if (!countryList) return;

    if (local) {
      showCountryMessage(
        "Country statistics are not loaded in this local preview.",
        "Local preview"
      );
      return;
    }

    const endpoint = "https://aniket-portfolio-api.azurewebsites.net/api/visitor-count";
    let lastError;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          mode: "cors",
          cache: "no-store",
          headers: { "Accept": "application/json" }
        });

        if (!response.ok) {
          throw new Error(`API returned HTTP ${response.status}`);
        }

        const data = await response.json();
        renderCountries(data.countries ?? data.country_visitors ?? []);
        return;

      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
        }
      }
    }

    showCountryMessage(
      "Country statistics are temporarily unavailable. Please check the API connection.",
      "API unavailable"
    );

    console.warn("Country visitor statistics unavailable:", lastError);
  };

  loadCountryStats();

  /* ---------- interactive Azure architecture walkthrough (illustrative only) ---------- */
  const arch = $(".arch-showcase");
  if (arch) {
    const flow = $(".arch-interactive-flow", arch);
    const services = $$(".arch-service", flow);
    const stages = $$(".arch-stage", arch);
    const title = $("#arch-detail-title", arch);
    const detail = $("#arch-detail-text", arch);
    const count = $("#arch-detail-count", arch);
    const playButton = $("#arch-play-toggle", arch);
    const replayButton = $("#arch-replay", arch);
    const jsonPanel = $("#arch-json-panel", arch);
    const routeSvg = $(".arch-route-svg", flow);
    const reducedMotion = RM;
    const steps = [
      {node:0, stage:0, direction:"request", title:"Visitor opens the portfolio", text:"A browser visit begins the request journey.", state:"Request created"},
      {node:1, stage:0, direction:"request", title:"Frontend sends an HTTPS request", text:"Azure Static Web Apps delivers the portfolio and forwards the API request.", state:"Forwarding request"},
      {node:2, stage:1, direction:"request", title:"Azure Functions processes the request", text:"The Python HTTP-triggered function runs the visitor-counter logic.", state:"Processing"},
      {node:3, stage:2, direction:"request", title:"Cosmos DB read / update", text:"Visitor data is illustrated as being read or updated in the database.", state:"Database operation"},
      {node:2, stage:3, direction:"response", title:"Response returns through Azure Functions", text:"The function prepares the API response for the frontend.", state:"Response prepared"},
      {node:1, stage:3, direction:"response", title:"Frontend receives the response", text:"The frontend receives the JSON payload from the API.", state:"Response received"},
      {node:0, stage:3, direction:"response", title:"Visitor receives the result", text:"The response reaches the browser and completes the cycle.", state:"Delivered"}
    ];
    let current = 0, paused = false, timer = null, packetFrame = 0, packet = null;
    const stepDuration = reducedMotion ? 1100 : 1450;
    const pauseDuration = reducedMotion ? 450 : 850;

    const getCenters = () => {
      const base = flow.getBoundingClientRect();
      return services.map(node => { const r = node.getBoundingClientRect(); return {x:r.left-base.left+r.width/2, y:r.top-base.top+r.height/2}; });
    };
    // Calculate only the visible gap between two service-card edges. Never draw
    // a guide line through the cards themselves.
    const getGap = (from,to) => {
      const base = flow.getBoundingClientRect();
      const ra = services[from].getBoundingClientRect();
      const rb = services[to].getBoundingClientRect();
      const a = {x:ra.left-base.left+ra.width/2, y:ra.top-base.top+ra.height/2};
      const b = {x:rb.left-base.left+rb.width/2, y:rb.top-base.top+rb.height/2};
      const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy) || 1;
      const ux=dx/length, uy=dy/length;
      const edgeA=Math.min((ra.width/2)/Math.max(Math.abs(ux),.0001),(ra.height/2)/Math.max(Math.abs(uy),.0001));
      const edgeB=Math.min((rb.width/2)/Math.max(Math.abs(ux),.0001),(rb.height/2)/Math.max(Math.abs(uy),.0001));
      return {a:{x:a.x+ux*edgeA,y:a.y+uy*edgeA},b:{x:b.x-ux*edgeB,y:b.y-uy*edgeB}};
    };
    const drawRoutes = () => {
      const r = flow.getBoundingClientRect();
      routeSvg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
      routeSvg.setAttribute("preserveAspectRatio", "none");
      // Clear legacy route guides; directional arrows between cards are the
      // permanent connectors, while the packet itself animates through each gap.
      routeSvg.innerHTML = "";
      if (!packet) { packet=document.createElementNS("http://www.w3.org/2000/svg","circle"); packet.setAttribute("r","7"); packet.setAttribute("class","arch-live-packet"); routeSvg.appendChild(packet); }
    };
    const clearVisuals = () => {
      services.forEach((n,i)=>{n.classList.remove("is-current","is-complete","is-returning"); $(".arch-node-state",n).textContent=["Waiting","Ready","Stored data"][i];});
      stages.forEach((s,i)=>s.classList.toggle("is-active",i===0));
      arch.classList.remove("is-response","is-processing","is-database");
      jsonPanel.classList.remove("is-revealed");
    };
    const placePacket = (from,to,direction,progress) => {
      const gap=getGap(from,to), a=gap.a, b=gap.b;
      if (!a || !b || !packet) return;
      packet.setAttribute("cx",a.x+(b.x-a.x)*progress);
      packet.setAttribute("cy",a.y+(b.y-a.y)*progress);
      packet.classList.toggle("is-green",direction==="response");
    };
    const movePacket = (from,to,direction,done) => {
      if (packetFrame) cancelAnimationFrame(packetFrame);
      const started=performance.now();
      const animate=(now)=>{
        if (paused) { packetFrame=requestAnimationFrame(animate); return; }
        const p=reducedMotion?1:clamp((now-started)/stepDuration);
        placePacket(from,to,direction,ease(p));
        if (p<1) packetFrame=requestAnimationFrame(animate); else done();
      };
      packetFrame=requestAnimationFrame(animate);
    };
    const activateStep = (index) => {
      const step=steps[index];
      services.forEach((n,i)=>{n.classList.toggle("is-current",i===step.node);n.classList.toggle("is-complete",step.direction==="request" && i<step.node);n.classList.toggle("is-returning",step.direction==="response" && i===step.node);});
      stages.forEach((s,i)=>{s.classList.toggle("is-active",i===step.stage);s.classList.toggle("is-done",i<step.stage);});
      arch.classList.toggle("is-response",step.direction==="response");
      arch.classList.toggle("is-processing",step.node===1 && step.direction==="request");
      arch.classList.toggle("is-database",step.node===2);
      title.textContent=step.title; detail.textContent=step.text; count.textContent=`${String(index+1).padStart(2,"0")} / 07`;
      $(".arch-node-state",services[step.node]).textContent=step.state;
      if(index===3) jsonPanel.classList.add("is-revealed");
    };
    const runStep = () => {
      if (paused) return;
      if (current>=steps.length) {
        clearVisuals(); current=0;
        title.textContent="Cycle complete · restarting"; detail.textContent="The next simulated visitor request is about to begin.";
        timer=setTimeout(runStep,pauseDuration); return;
      }
      const step=steps[current]; activateStep(current);
      const previous=current===0?0:steps[current-1].node;
      if(current===0){placePacket(0,0,"request",0);timer=setTimeout(()=>{current++;runStep();},pauseDuration);return;}
      movePacket(previous,step.node,step.direction,()=>{
        timer=setTimeout(()=>{current++;runStep();},step.node===2?pauseDuration:260);
      });
    };
    const start = (restart=false) => {
      clearTimeout(timer); if(packetFrame) cancelAnimationFrame(packetFrame);
      if(restart){current=0;clearVisuals();}
      paused=false; playButton.textContent="Ⅱ Pause";playButton.setAttribute("aria-pressed","false");
      drawRoutes();runStep();
    };
    playButton.addEventListener("click",()=>{
      paused=!paused;
      playButton.textContent=paused?"▶ Resume":"Ⅱ Pause";
      playButton.setAttribute("aria-pressed",String(paused));
      if(paused){clearTimeout(timer);if(packetFrame)cancelAnimationFrame(packetFrame);}
      else runStep();
    });
    replayButton.addEventListener("click",()=>start(true));
    services.forEach((node)=>{
      const inspect=()=>{const msg=node.dataset.archInfo; if(msg){title.textContent=node.querySelector("b").textContent;detail.textContent=msg;}};
      node.addEventListener("click",inspect);node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();inspect();}});
    });
    $$(".arch-support-card",arch).forEach(card=>card.addEventListener("click",()=>{title.textContent=card.querySelector("b").textContent;detail.textContent=card.dataset.archInfo;}));
    new ResizeObserver(()=>{drawRoutes();}).observe(flow);
    addEventListener("resize",drawRoutes,{passive:true});
    start(true);
  }

  /* ---------- planned observability workflow (no stages marked as implemented) ---------- */
  const plannedStages = $$("#pipe .st");
  plannedStages.forEach((stage) => stage.classList.remove("done", "cur"));

  /* ---------- isometric stack ---------- */
  const plates = $$(".plate"), items = $$("#layers li"), iso = $("#iso");
  let active = 4, hover = false;
  const setActive = (l) => { active = l; plates.forEach((p) => p.classList.toggle("on", +p.dataset.l === l)); items.forEach((li) => li.classList.toggle("on", +li.dataset.l === l)); };
  items.forEach((li) => { li.addEventListener("mouseenter", () => { hover = true; setActive(+li.dataset.l); }); li.addEventListener("mouseleave", () => (hover = false)); li.tabIndex = 0; li.addEventListener("focus", () => setActive(+li.dataset.l)); li.addEventListener("click", () => { hover = true; setActive(+li.dataset.l); clearTimeout(li._t); li._t = setTimeout(() => (hover = false), 5000); }); });
  setActive(4);
  if (!RM) setInterval(() => { if (!hover) setActive((active + 4) % 5); }, 2200);
  const spread = () => {
    const r = iso.getBoundingClientRect(), p = clamp(1 - (r.top + r.height / 2 - innerHeight / 2) / innerHeight);
    const gap = RM ? 46 : 12 + 40 * ease(p); plates.forEach((pl) => pl.style.setProperty("--z", (+pl.dataset.l) * gap)); $(".plates").style.setProperty("--top", gap * 4 + 40 + "px");
  };
  addEventListener("scroll", spread, { passive: true }); spread();


    /* ---------- certificate viewer ---------- */
  /* ---------- certificate viewer ---------- */
const modal = $("#modal");
const mimg = $("#mimg");
const mdownload = $("#mdownload");

let last;
let certificateZoom = 1;
const certificateStage = $(".document-image-stage");
const setCertificateZoom = (value) => {
  certificateZoom = Math.max(0.6, Math.min(3, value));
  mimg.style.transform = `scale(${certificateZoom})`;
  if (certificateStage) certificateStage.style.overflow = certificateZoom > 1 ? "auto" : "hidden";
};
$("#cert-zoom-out")?.addEventListener("click", () => setCertificateZoom(certificateZoom - 0.2));
$("#cert-zoom-in")?.addEventListener("click", () => setCertificateZoom(certificateZoom + 0.2));
$("#cert-zoom-fit")?.addEventListener("click", () => setCertificateZoom(1));

$$(".cert").forEach((b) => {
  b.addEventListener("click", () => {
    last = b;

    const certificateId = b.dataset.c;
    const certificatePath = `assets/certificates/${certificateId}.png`;

    // Record certificate view
    trackPortfolioEvent("certificate", certificateId, "view");

    // Display certificate
    mimg.src = certificatePath;
    mimg.alt = $("b", b).textContent + " certificate";
    setCertificateZoom(1);

    // Configure certificate download
    mdownload.href = certificatePath;
    mdownload.download = `${certificateId}-certificate.png`;

    // Open modal
    modal.hidden = false;

    $("#mclose").focus();
    document.body.style.overflow = "hidden";
  });
});

// Track certificate downloads
mdownload.addEventListener("click", () => {
  const certificateId = last?.dataset.c;

  if (certificateId) {
    trackPortfolioEvent("certificate", certificateId, "download");
  }
});

// Close modal
const close = () => {
  modal.hidden = true;
  document.body.style.overflow = "";
  last?.focus();
};

$("#mclose").addEventListener("click", close);

modal.addEventListener("click", (e) => {
  if (e.target === modal) close();
});

addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.hidden) close();
});

  /* ---------- pointer spotlight, card glow, magnetic buttons ---------- */
  const spot = $(".spot"), FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (FINE && !RM) {
    addEventListener("pointermove", (e) => {
      document.body.classList.add("ptr"); spot.style.setProperty("--mx", e.clientX + "px"); spot.style.setProperty("--my", e.clientY + "px");
      const c = e.target.closest?.(".cert, .proj, .labs a"); if (c) { const r = c.getBoundingClientRect(); c.style.setProperty("--sx", e.clientX - r.left + "px"); c.style.setProperty("--sy", e.clientY - r.top + "px"); }
    }, { passive: true });
    $$(".btn").forEach((b) => {
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`; });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }

  /* ---------- scroll progress ---------- */
  const prog = $("#prog");
  const onProg = () => prog.style.setProperty("--p", clamp(scrollY / (document.documentElement.scrollHeight - innerHeight)));
  addEventListener("scroll", onProg, { passive: true }); onProg();

  /* ---------- decode text (hero name only, on load) ---------- */
  const GL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>$#_*+=";
  function decode(el, dur = 900) {
    if (RM) return;
    const nodes = []; const walk = (n) => n.nodeType === 3 ? n.textContent.trim() && nodes.push([n, n.textContent]) : n.childNodes.forEach(walk); walk(el);
    const t0 = performance.now();
    const f = (now) => { const p = clamp((now - t0) / dur);
      for (const [n, txt] of nodes) n.textContent = [...txt].map((ch, i) => (ch === " " || i / txt.length < p * 1.15 - 0.15) ? ch : GL[(Math.random() * GL.length) | 0]).join("");
      if (p < 1) requestAnimationFrame(f); else nodes.forEach(([n, txt]) => (n.textContent = txt)); };
    requestAnimationFrame(f);
  }
  $$("[data-scr]").forEach((el, i) => setTimeout(() => decode(el, 1100), 150 + i * 160));

  /* Architecture request/response packets are animated in CSS on the live diagram. */

  /* Project 2 animated architecture walkthrough (illustrative, not live telemetry). */
  const p2Arch = $("#p2-architecture");
  if (p2Arch) {
    const p2Nodes = $$("[data-p2-step]", p2Arch);
    const p2Title = $("#p2-arch-step-title", p2Arch);
    const p2Copy = $("#p2-arch-step-copy", p2Arch);
    const p2Counter = $("#p2-arch-counter", p2Arch);
    const p2Replay = $("#p2-arch-replay", p2Arch);
    const p2Steps = [
      [0,"The project code is stored in GitHub","The repository holds the Terraform configuration and workflow files."],
      [1,"Automated checks run","GitHub Actions validates the changes; deployment requires the configured approval."],
      [2,"Terraform manages the cloud setup","Terraform describes and manages the Azure resources. Its state is stored remotely in Azure Storage."],
      [3,"The Azure resources are ready","The platform's application and monitoring resources are available in Azure."],
      [4,"The application handles requests","The portfolio frontend communicates with the Azure Function API."],
      [5,"Application activity is recorded","Application Insights collects request and application telemetry, which can be queried in Log Analytics."],
      [6,"Azure checks for problems","Azure Monitor evaluates the configured API failure and availability alerts."],
      [7,"You receive an alert and investigate","The Action Group sends an email; the Azure Monitor Workbook helps review the situation." ]
    ];
    let p2Index = 0, p2Timer = null;
    const showP2Step = (index) => {
      p2Nodes.forEach((node) => { const n = Number(node.dataset.p2Step); node.classList.toggle("is-flow-active", n === p2Steps[index][0]); node.classList.toggle("is-flow-done", n < p2Steps[index][0]); });
      p2Title.textContent = p2Steps[index][1]; p2Copy.textContent = p2Steps[index][2];
      p2Counter.textContent = `${String(index + 1).padStart(2,"0")} / ${String(p2Steps.length).padStart(2,"0")}`;
    };
    const runP2 = () => { clearInterval(p2Timer); showP2Step(p2Index); p2Timer = setInterval(() => { p2Index = (p2Index + 1) % p2Steps.length; showP2Step(p2Index); }, RM ? 3000 : 2300); };
    p2Replay?.addEventListener("click", () => { p2Index = 0; runP2(); });
    if (RM) { showP2Step(0); } else { runP2(); }
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearInterval(p2Timer); else if (!RM) runP2(); });
  }

})();

/* PROJECT 1 ARCHITECTURE INTERACTIONS — native HTML/CSS/JS */
/* Small, scoped interactions for the Project 1 architecture diagram. */
(() => {
  const initProjectOneArchitecture = (root) => {
    if (root.dataset.p1Ready === "true") return;
    root.dataset.p1Ready = "true";

    const nodes = [...root.querySelectorAll("[data-p1-node]")];
    const status = root.querySelector(".p1-arch-sr-status");

    const selectNode = (node) => {
      const wasSelected = node.classList.contains("is-selected");
      nodes.forEach((item) => {
        item.classList.remove("is-selected");
        item.setAttribute("aria-pressed", "false");
      });

      if (wasSelected) {
        if (status) status.textContent = "Architecture component selection cleared.";
        return;
      }

      node.classList.add("is-selected");
      node.setAttribute("aria-pressed", "true");
      if (status) status.textContent = node.dataset.p1Description || `${node.textContent.trim()} selected.`;
    };

    nodes.forEach((node) => {
      node.addEventListener("click", () => selectNode(node));
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectNode(node);
        }
      });
    });
  };

  const start = () => document.querySelectorAll("[data-p1-architecture]").forEach(initProjectOneArchitecture);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();

/* Duplicate Project 1 initializer removed; the earlier initializer remains active. */
