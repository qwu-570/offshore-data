const grid = document.getElementById("grid");
const empty = document.getElementById("empty");
const statusEl = document.getElementById("status");
const nameFilter = document.getElementById("nameFilter");
const datasetSelect = document.getElementById("datasetSelect");
const datasetCustom = document.getElementById("datasetCustom");
const searchBtn = document.getElementById("searchBtn");
const resetBtn = document.getElementById("resetBtn");
const typeSelect = document.getElementById("typeSelect");
const matchesList = document.getElementById("matches");
const linkedList = document.getElementById("linked");

let currentType = "";
let lastResults = [];

function setStatus(message) {
  statusEl.textContent = message;
}

function renderMatches(matches) {
  matchesList.innerHTML = "";
  linkedList.innerHTML = "";
  matches.slice(0, 10).forEach((match) => {
    const button = document.createElement("button");
    button.innerHTML = `
      <div><strong>${match.name || "Unknown"}</strong></div>
      <div class="meta">ID:&nbsp;<span class="copyable" data-copy="${match.id || ""}" title="Click to copy">${match.id || "?"}</span> · Score: ${match.score ?? "n/a"}</div>
    `;
    button.addEventListener("click", () => {
      loadLinked(match.id);
    });
    const wrapper = document.createElement("div");
    wrapper.className = "list";
    wrapper.appendChild(button);
    matchesList.appendChild(wrapper);
  });
}

async function fetchPlanets(name) {
  if (!name) {
    grid.innerHTML = "";
    empty.hidden = false;
    matchesList.innerHTML = "";
    linkedList.innerHTML = "";
    setStatus("Enter a search query");
    return;
  }
  const params = new URLSearchParams();
  params.set("q", name);
  if (currentType) params.set("type", currentType);
  const dataset =
    datasetSelect.value === "custom"
      ? datasetCustom.value.trim()
      : datasetSelect.value;
  if (dataset) params.set("dataset", dataset);
  const url = `/icij/search?${params.toString()}`;
  setStatus("Loading...");
  try {
    const res = await fetch(url);
    const payload = await res.json();
    const planets = payload.result || [];
    lastResults = planets;
    renderMatches(planets);
    setStatus(`${planets.length} result${planets.length === 1 ? "" : "s"}`);
  } catch (error) {
    setStatus("Failed to load results");
    console.error(error);
  }
}

async function loadLinked(nodeId) {
  if (!nodeId) return;
  const params = new URLSearchParams();
  params.set("q", nameFilter.value.trim());
  const dataset =
    datasetSelect.value === "custom"
      ? datasetCustom.value.trim()
      : datasetSelect.value;
  if (dataset) params.set("dataset", dataset);
  params.set("limit", "250");
  params.set("id", nodeId);
  const url = `/icij/company-links?${params.toString()}`;
  setStatus("Loading linked nodes...");
  try {
    const res = await fetch(url);
    const payload = await res.json();
    if (!res.ok) {
      setStatus(payload.error || "Failed to load linked nodes");
      return;
    }
    renderLinked(payload.linked || {});
    setStatus("Linked nodes loaded");
  } catch (error) {
    setStatus("Failed to load linked nodes");
    console.error(error);
  }
}

function renderLinked(linked) {
  linkedList.innerHTML = "";
  const sections = [
    ["Entities", linked.entities || []],
    ["Officers", linked.officers || []],
    ["Addresses", linked.addresses || []],
    ["Intermediaries", linked.intermediaries || []],
    ["Other", linked.others || []],
    ["Unknown", linked.unknown || []],
  ];
  sections.forEach(([label, items]) => {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<div><strong>${label}</strong> (${items.length})</div>`;
    items.slice(0, 10).forEach((item) => {
      const row = document.createElement("div");
      row.className = "meta";
      const idValue = item.node_id || item.id || "?";
      row.innerHTML = `${item.name || "Unknown"} (ID:&nbsp;<span class="copyable" data-copy="${idValue}" title="Click to copy">${idValue}</span>)`;
      wrapper.appendChild(row);
    });
    linkedList.appendChild(wrapper);
  });
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const value = target.getAttribute("data-copy");
  if (!value) return;
  navigator.clipboard?.writeText(value).then(
    () => setStatus(`Copied ID: ${value}`),
    () => setStatus("Failed to copy"),
  );
});

searchBtn.addEventListener("click", () => {
  fetchPlanets(nameFilter.value.trim());
});

resetBtn.addEventListener("click", () => {
  nameFilter.value = "";
  grid.innerHTML = "";
  matchesList.innerHTML = "";
  linkedList.innerHTML = "";
  empty.hidden = false;
  setStatus("Enter a search query");
});

nameFilter.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    fetchPlanets(nameFilter.value.trim());
  }
});

typeSelect?.addEventListener("change", () => {
  currentType = typeSelect.value || "";
  if (nameFilter.value.trim()) {
    fetchPlanets(nameFilter.value.trim());
  }
});

datasetSelect.addEventListener("change", () => {
  const isCustom = datasetSelect.value === "custom";
  datasetCustom.style.display = isCustom ? "block" : "none";
  if (!isCustom) {
    datasetCustom.value = "";
  }
});

setStatus("Enter a search query");
