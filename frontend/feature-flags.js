(() => {
  "use strict";

  const flags = [
    {
      id: "christmas-theme",
      enabled: true,
      start: "2026-12-24",
      end: "2026-12-27",
      season: "christmas"
    },
    {
      id: "new-year-theme",
      enabled: true,
      start: "2027-01-01",
      end: "2027-01-05",
      season: "new-year"
    }
  ];

  const localDateKey = (date = new Date()) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  function getActiveFlags() {
    const today = localDateKey();

    return flags.filter(flag =>
      flag.enabled && today >= flag.start && today <= flag.end
    );
  }

  function refresh() {
    const active = getActiveFlags();
    const root = document.documentElement;
    const seasonalFlag = active.find(flag => flag.season);

    root.dataset.season = seasonalFlag?.season || "normal";
    window.dispatchEvent(new Event("portfolio:season-change"));
    root.dataset.activeFeatures = active.map(flag => flag.id).join(" ");

    return active;
  }

  function scheduleMidnightRefresh() {
    const now = new Date();
    const midnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0, 0, 1
    );

    setTimeout(() => {
      refresh();
      scheduleMidnightRefresh();
    }, midnight.getTime() - now.getTime());
  }

  window.PortfolioFeatures = {
    refresh,
    isEnabled(id) {
      return getActiveFlags().some(flag => flag.id === id);
    },
    getActiveFlags
  };

  refresh();
  scheduleMidnightRefresh();

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });

  window.addEventListener("focus", refresh);
  window.addEventListener("pageshow", refresh);
})();
