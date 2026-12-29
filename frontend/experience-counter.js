/* Fetches only the display label. Employment dates remain server-side in Azure app settings. */
(() => {
  const endpoint = "https://aniket-portfolio-api.azurewebsites.net/api/experience";
  const nodes = document.querySelectorAll("[data-experience-counter]");
  if (!nodes.length) return;

  fetch(endpoint, { headers: { Accept: "application/json" }, cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Experience API unavailable");
      return response.json();
    })
    .then((data) => {
      if (typeof data.label !== "string" || !/^(Nearly \d+ Years|\d+\+ Years)$/.test(data.label)) {
        throw new Error("Unexpected experience API response");
      }
      nodes.forEach((node) => {
        node.textContent = data.label;
        node.setAttribute("aria-label", data.label + " of professional experience");
      });
    })
    .catch((error) => console.warn("Experience counter could not be refreshed.", error));
})();
