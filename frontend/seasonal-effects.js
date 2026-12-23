(() => {
  "use strict";

  let currentSeason = null;
  let snowContainer = null;

  function removeSnow() {
    snowContainer?.remove();
    snowContainer = null;
  }

  function createSnow() {
    removeSnow();

    if (document.documentElement.dataset.season !== "christmas") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    snowContainer = document.createElement("div");
    snowContainer.className = "christmas-snow";
    snowContainer.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 28; i++) {
      const flake = document.createElement("span");
      flake.className = "christmas-snowflake";
      flake.textContent = ["❄", "❅", "❆"][i % 3];

      flake.style.setProperty("--snow-x", `${Math.random() * 100}%`);
      flake.style.setProperty("--snow-size", `${10 + Math.random() * 12}px`);
      flake.style.setProperty("--snow-opacity", `${0.35 + Math.random() * 0.55}`);
      flake.style.setProperty("--snow-duration", `${7 + Math.random() * 9}s`);
      flake.style.setProperty("--snow-delay", `${-Math.random() * 15}s`);
      flake.style.setProperty("--snow-drift", `${-45 + Math.random() * 90}px`);

      snowContainer.appendChild(flake);
    }

    document.body.appendChild(snowContainer);
  }

  function refresh() {
    const season = document.documentElement.dataset.season || "normal";

    if (season === currentSeason) return;
    currentSeason = season;

    if (season === "christmas") {
      createSnow();
    } else {
      removeSnow();
    }
  }

  window.addEventListener("portfolio:season-change", refresh);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  window.addEventListener("focus", refresh);
  window.addEventListener("pageshow", refresh);

  refresh();
})();
