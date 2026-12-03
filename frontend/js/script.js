// Country-wise visitor statistics only.
// The API still records analytics in Azure, but the aggregate total is never displayed.
const countryPillsElement = document.getElementById("country-visitor-pills");
const API_URL = "https://aniket-portfolio-api.azurewebsites.net/api/visitor-count";

function showClassicCountryMessage(message) {
  const section = countryPillsElement?.closest(".country-visitors");

  if (section) section.hidden = false;

  if (countryPillsElement) {
    const note = document.createElement("span");
    note.className = "country-visitors-pending";
    note.textContent = message;
    countryPillsElement.replaceChildren(note);
  }
}

async function loadCountryVisitorStats() {
  if (!countryPillsElement) return;

  const countrySection = countryPillsElement.closest(".country-visitors");
  if (countrySection) countrySection.hidden = false;

  showClassicCountryMessage("Loading country statistics...");

  try {
    const response = await fetch(API_URL, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      headers: { "Accept": "application/json" }
    });

    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const raw = data.countries ?? data.country_visitors ?? [];

    const source = Array.isArray(raw)
      ? raw
      : raw && typeof raw === "object"
        ? Object.entries(raw).map(([code, value]) =>
            value && typeof value === "object"
              ? { ...value, code: value.code || code }
              : { code, count: value }
          )
        : [];

    const countries = source
      .map(country => ({
        flag: String(country.flag || country.emoji || "🌐"),
        name: String(country.name || country.country_name || country.country || country.code || "Unknown"),
        count: Number(country.count ?? country.visitor_count ?? 0)
      }))
      .filter(country => Number.isFinite(country.count) && country.count > 0)
      .sort((a, b) => b.count - a.count);

    if (!countries.length) {
      showClassicCountryMessage(
        "Country statistics will appear when the API returns country data."
      );
      return;
    }

    countryPillsElement.replaceChildren();

    countries.forEach(country => {
      const pill = document.createElement("span");
      pill.className = "country-visitor-pill";

      const flag = document.createElement("span");
      flag.className = "country-flag";
      flag.textContent = country.flag;

      const name = document.createElement("span");
      name.className = "country-name";
      name.textContent = country.name;

      const count = document.createElement("strong");
      count.className = "country-count";
      count.textContent = country.count.toLocaleString("en-IN");

      pill.append(flag, name, count);
      countryPillsElement.appendChild(pill);
    });

    if (countrySection) countrySection.hidden = false;

  } catch (error) {
    console.warn("Country visitor statistics unavailable:", error);
    showClassicCountryMessage(
      "Country statistics are temporarily unavailable. Please check the API connection."
    );
  }
}

loadCountryVisitorStats();

// Theme: saved preference wins; otherwise use the operating-system preference.
const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");
const root = document.documentElement;
const storedTheme = localStorage.getItem("portfolio-theme");
const systemPrefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
let currentTheme = storedTheme || (systemPrefersDark ? "dark" : "light");

function applyTheme(theme, animate = false) {
  currentTheme = theme;
  root.dataset.theme = theme;
  if (themeIcon) themeIcon.textContent = theme === "dark" ? "🌙" : "☀️";
  if (themeToggle) {
    themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    themeToggle.setAttribute("title", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    if (animate) {
      themeToggle.classList.remove("is-switching");
      void themeToggle.offsetWidth;
      themeToggle.classList.add("is-switching");
      window.setTimeout(() => themeToggle.classList.remove("is-switching"), 450);
    }
  }
}
applyTheme(currentTheme);

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const nextTheme = currentTheme === "dark" ? "light" : "dark";
    localStorage.setItem("portfolio-theme", nextTheme);
    applyTheme(nextTheme, true);
  });
}

// One-time greeting balloon: appears, holds briefly, then bursts away.
function showGreetingBalloon() {
  const greeting = document.getElementById("time-greeting");
  if (!greeting) return;
  const hour = new Date().getHours();
  let message;
  if (hour >= 5 && hour < 12) message = "Good morning! ☀️";
  else if (hour >= 12 && hour < 17) message = "Good afternoon! 🌤️";
  else if (hour >= 17 && hour < 21) message = "Good evening! 🌆";
  else message = "Good night! 🌙";
  greeting.textContent = message;
  greeting.classList.add("greeting-visible");
  window.setTimeout(() => {
    greeting.classList.remove("greeting-visible");
    greeting.classList.add("greeting-burst");
    window.setTimeout(() => {
      greeting.remove();
    }, 650);
  }, 3000);
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", showGreetingBalloon, { once: true });
} else {
  showGreetingBalloon();
}

// Lightweight, one-time scroll reveal. No library; elements stay visible after first reveal.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!document.body.classList.contains("compact-mode") && !reduceMotion && "IntersectionObserver" in window) {
  const revealTargets = document.querySelectorAll(
    "main section, .skill-category, .project-card, .certification-card, .contact-section"
  );
  revealTargets.forEach((element, index) => {
    element.classList.add("js-reveal");
    if (element.matches(".skill-category, .project-card, .certification-card")) {
      element.style.setProperty("--reveal-delay", `${(index % 4) * 65}ms`);
    }
  });
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
  revealTargets.forEach(element => revealObserver.observe(element));
}

/* Classic View responsive navigation */
(() => {
  const button = document.getElementById("classic-menu-toggle");
  const menu = document.getElementById("classic-mobile-nav");

  if (!button || !menu) return;

  const mobileViewport = window.matchMedia("(max-width: 680px)");

  const setMenuOpen = (requestedState) => {
    const open = mobileViewport.matches && Boolean(requestedState);

    button.setAttribute("aria-expanded", String(open));
    button.setAttribute(
      "aria-label",
      open ? "Close navigation menu" : "Open navigation menu"
    );
    button.textContent = open ? "×" : "☰";

    menu.classList.toggle("is-open", open);

    if (mobileViewport.matches) {
      menu.setAttribute("aria-hidden", String(!open));
      menu.inert = !open;
    } else {
      menu.removeAttribute("aria-hidden");
      menu.inert = false;
    }
  };

  button.addEventListener("click", () => {
    const isOpen = button.getAttribute("aria-expanded") === "true";
    setMenuOpen(!isOpen);
  });

  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenuOpen(false));
  });

  document.addEventListener("pointerdown", (event) => {
    const isOpen = button.getAttribute("aria-expanded") === "true";

    if (
      mobileViewport.matches &&
      isOpen &&
      !menu.contains(event.target) &&
      !button.contains(event.target)
    ) {
      setMenuOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    const isOpen = button.getAttribute("aria-expanded") === "true";

    if (event.key === "Escape" && isOpen) {
      setMenuOpen(false);
      button.focus();
    }
  });

  const syncViewport = () => setMenuOpen(false);

  if (typeof mobileViewport.addEventListener === "function") {
    mobileViewport.addEventListener("change", syncViewport);
  } else {
    mobileViewport.addListener(syncViewport);
  }

  /* Keep desktop navigation accessible and close mobile navigation initially. */
  syncViewport();
})();
