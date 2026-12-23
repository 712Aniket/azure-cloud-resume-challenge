(() => {
  const STORAGE_PREFIX = "portfolio-holiday-popup-";

  const holidays = {
    christmas: {
      message: "Merry Christmas 🎄",
      start: "2026-12-24",
      end: "2026-12-28",
      testParam: "christmasTest"
    },
    newyear: {
      message: "Happy New Year 🎉",
      start: "2027-01-01",
      end: "2027-01-02",
      testParam: "newyearTest"
    }
  };

  function showPopup(type, message, force = false) {
    const storageKey = STORAGE_PREFIX + type;

    if (!force && sessionStorage.getItem(storageKey)) return;

    const isCompact = document.body.classList.contains("compact-mode");

    const overlay = document.createElement("div");
    overlay.className = `holiday-popup ${isCompact ? "compact-popup" : "explorer-popup"}`;

    const card = document.createElement("div");
    card.className = "holiday-popup-card";

    const heading = document.createElement("h1");
    heading.textContent = message;
    heading.classList.add(type === "christmas" ? "christmas-heading" : "newyear-heading");

    const closeButton = document.createElement("button");
    closeButton.className = "holiday-popup-close";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close");
    closeButton.textContent = "×";

    card.append(heading, closeButton);

    // Particle effects are exclusive to Explorer view.
    if (!isCompact) {
      const effectLayer = document.createElement("div");

      if (type === "christmas") {
        effectLayer.className = "holiday-snow";

        for (let i = 0; i < 140; i++) {
          const flake = document.createElement("span");
          const angle = (Math.PI * 2 * i / 60) + Math.random() * 0.12;
          const distance = 220 + Math.random() * 550;

          flake.className = "holiday-snowflake";
          flake.textContent = "❄";
          flake.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
          flake.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
          flake.style.fontSize = `${16 + Math.random() * 26}px`;

          effectLayer.appendChild(flake);
        }
      } else {
        effectLayer.className = "holiday-fireworks";

        const colors = [
          "#ffd700", "#ff4545", "#54c8ff",
          "#d68aff", "#ffffff", "#ff9d42"
        ];

        // Large aerial explosions at different heights.
        const bursts = [
          [16, 25], [50, 17], [83, 27],
          [30, 48], [70, 50],
          [12, 72], [49, 76], [87, 70]
        ];

        bursts.forEach(([originX, originY], burstIndex) => {
          const particleCount = 64;
          const radius = 145 + Math.random() * 85;

          for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement("span");
            const angle = (Math.PI * 2 * i / particleCount)
              + (Math.random() * 0.025);
            const distance = radius * (0.8 + Math.random() * 0.2);

            particle.className = "holiday-firework-particle";
            particle.style.left = `${originX}%`;
            particle.style.top = `${originY}%`;
            particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
            particle.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
            particle.style.setProperty(
              "--particle-color",
              colors[burstIndex % colors.length]
            );
            particle.style.animationDelay = `${burstIndex * 0.12 + Math.random() * 0.12}s`;

            effectLayer.appendChild(particle);
          }
        });
      }

      overlay.appendChild(effectLayer);
    }

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    let closed = false;

    function close() {
      if (closed) return;
      closed = true;

      document.removeEventListener("keydown", handleEscape);
      overlay.classList.remove("is-visible");
      setTimeout(() => overlay.remove(), 250);
    }

    function handleEscape(event) {
      if (event.key === "Escape") close();
    }

    closeButton.addEventListener("click", close);

    overlay.addEventListener("click", event => {
      if (event.target === overlay) close();
    });

    document.addEventListener("keydown", handleEscape);

    requestAnimationFrame(() => overlay.classList.add("is-visible"));

    if (!force) sessionStorage.setItem(storageKey, "shown");

    setTimeout(close, 3000);
  }

  function initialize() {
    const params = new URLSearchParams(window.location.search);
    const today = new Date();

    const localDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0")
    ].join("-");

    for (const [type, config] of Object.entries(holidays)) {
      if (params.get(config.testParam) === "1") {
        showPopup(type, config.message, true);
        return;
      }

      if (localDate >= config.start && localDate <= config.end) {
        showPopup(type, config.message);
        return;
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})();
