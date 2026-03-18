const statusEl = document.getElementById("status");
const csvOfficerId = document.getElementById("csvOfficerId");
const csvCompanyId = document.getElementById("csvCompanyId");
const csvCountryCode = document.getElementById("csvCountryCode");
const csvYear = document.getElementById("csvYear");
const csvRelType = document.getElementById("csvRelType");
const csvSearchBtn = document.getElementById("csvSearchBtn");
const csvResetBtn = document.getElementById("csvResetBtn");
const csvResults = document.getElementById("csvResults");
const csvCount = document.getElementById("csvCount");
const officerName = document.getElementById("officerName");
const officerCountryCode = document.getElementById("officerCountryCode");
const officerSearchBtn = document.getElementById("officerSearchBtn");
const officerResetBtn = document.getElementById("officerResetBtn");
const officerCount = document.getElementById("officerCount");
const officerResults = document.getElementById("officerResults");
const companySearchId = document.getElementById("companySearchId");
const companySearchBtn = document.getElementById("companySearchBtn");
const companyResetBtn = document.getElementById("companyResetBtn");
const companyResults = document.getElementById("companyResults");
const officerPageSize = 200;
const csvSearchSection = document.getElementById("csvSearchSection");
const csvResultsSection = document.getElementById("csvResultsSection");
const companySearchSection = document.getElementById("companySearchSection");

function setStatus(message) {
  statusEl.textContent = message;
}

function clearAllTextInputs() {
  document.querySelectorAll("input[type=\"text\"], textarea").forEach((el) => {
    el.value = "";
  });
}

function setSectionEnabled(section, enabled) {
  if (!section) return;
  section.classList.toggle("disabled_section", !enabled);
  section.querySelectorAll("input, select, button, textarea").forEach((el) => {
    el.disabled = !enabled;
  });
}

function setSectionVisible(section, visible) {
  if (!section) return;
  section.classList.toggle("hidden_section", !visible);
}

function renderCsvResults(rows) {
  csvResults.innerHTML = "";
  if (!rows.length) {
    const emptyRow = document.createElement("div");
    emptyRow.className = "meta";
    emptyRow.textContent = "No CSV results.";
    csvResults.appendChild(emptyRow);
    if (csvCount) csvCount.textContent = "0 results";
    return;
  }
  rows.slice(0, 50).forEach((row) => {
    const item = document.createElement("div");
    item.className = "meta result_row";
    const companyId = row.company_id || "?";
    item.innerHTML = `Officer: ${row.officer_id || "?"} |  Relationship: ${row.rel_type || "?"} | Country: ${row.country_code || "No country"} | Year: ${row.year || "Unknown"} | Company ID: <span class="copyable" data-copy="${companyId}" data-company-id="${companyId}">${companyId}</span>`;
    item.setAttribute("data-company-id", companyId);
    csvResults.appendChild(item);
  });
  if (csvCount) csvCount.textContent = `${rows.length} results`;
}

function renderOfficerResults(rows, { append = false } = {}) {
  if (!append) {
    officerResults.innerHTML = "";
  }
  if (!rows.length) {
    const emptyRow = document.createElement("div");
    emptyRow.className = "meta";
    emptyRow.textContent = "No officers found.";
    if (!append) officerResults.appendChild(emptyRow);
    officerMoreBtn.disabled = true;
    return;
  }
  rows.forEach((row) => {
    const item = document.createElement("div");
    item.className = "meta result_row";
    const idValue = row.node_id || "?";
    item.innerHTML = `${row.name || "Unknown"} · ${row.country_codes || "No country"} · Officer ID:&nbsp;<span class="copyable" data-copy="${idValue}">${idValue}</span>`;
    item.setAttribute("data-officer-id", idValue);
    officerResults.appendChild(item);
  });
}

function renderCompanyResults(rows) {
  companyResults.innerHTML = "";
  if (!rows.length) {
    const emptyRow = document.createElement("div");
    emptyRow.className = "meta";
    emptyRow.textContent = "No related companies found.";
    companyResults.appendChild(emptyRow);
    return;
  }
  rows.slice(0, 50).forEach((row) => {
    const item = document.createElement("div");
    item.className = "meta";
    const fields = [
      ["Name", row.name || "Unknown"],
      ["ID", row.node_id || "?"],
      ["Country Code", row.country_codes || "No country code"],
      ["Jurisdiction", row.jurisdiction || "No jurisdiction"],
      ["Status", row.status || "No status"],
      ["Incorporation Date", row.incorporation_date || "No incorporation date"],
      ["Company Type", row.company_type || "No company type"],
      ["Address", row.address || "No address"],
    ];
    item.innerHTML = fields
      .map(([label, value]) => `<div><strong>${label}:</strong> ${value}</div>`)
      .join("");
    companyResults.appendChild(item);
  });
}

async function fetchCsvResults() {
  const params = new URLSearchParams();
  if (csvOfficerId.value.trim())
    params.set("officer_id", csvOfficerId.value.trim());
  if (csvCompanyId.value.trim())
    params.set("company_id", csvCompanyId.value.trim());
  if (csvCountryCode.value.trim())
    params.set("country_code", csvCountryCode.value.trim());
  if (csvYear.value.trim()) params.set("year", csvYear.value.trim());
  if (csvRelType.value.trim()) params.set("rel_type", csvRelType.value.trim());
  const url = `/linked-offshore?${params.toString()}`;
  setStatus("Loading CSV results...");
  try {
    const res = await fetch(url);
    const payload = await res.json();
    if (!res.ok) {
      setStatus(payload.error || "Failed to load CSV results");
      return;
    }
    renderCsvResults(payload.data || []);
    const rows = payload.data || [];
    setStatus(`CSV results: ${rows.length}`);
    if (rows.length > 0 && rows[0].company_id) {
      companySearchId.value = rows[0].company_id;
      fetchCompanyResults();
    }
  } catch (error) {
    setStatus("Failed to load CSV results");
    console.error(error);
  }
}

async function fetchCompanyResults() {
  const params = new URLSearchParams();
  if (companySearchId.value.trim())
    params.set("company_id", companySearchId.value.trim());
  const url = `/entities-search?${params.toString()}`;
  setStatus("Loading company results...");
  try {
    const res = await fetch(url);
    const payload = await res.json();
    if (!res.ok) {
      setStatus(payload.error || "Failed to load company results");
      return;
    }
    const rows = payload.data || [];
    renderCompanyResults(rows);
    setStatus(`Company results: ${rows.length}`);
  } catch (error) {
    setStatus("Failed to load company results");
    console.error(error);
  }
}
async function fetchOfficerResults({ append = false } = {}) {
  const params = new URLSearchParams();
  if (officerName.value.trim()) params.set("name", officerName.value.trim());
  if (officerCountryCode.value.trim()) {
    params.set("country_code", officerCountryCode.value.trim());
  }
  params.set("limit", String(officerPageSize));
  const url = `/officers-search?${params.toString()}`;
  setStatus("Loading officer results...");
  try {
    const res = await fetch(url);
    const payload = await res.json();
    if (!res.ok) {
      setStatus(payload.error || "Failed to load officer results");
      return;
    }
    const rows = payload.data || [];
    const total = payload.total ?? rows.length;
    const showing = Math.min(rows.length, total);
    officerCount.textContent = `${showing} out of ${total} results showing`;
    renderOfficerResults(rows, { append });
    if (total > rows.length) {
      setStatus(
        `Showing first ${rows.length} results. Refine your search to narrow.`,
      );
      return;
    }
    setStatus(`Officer results: ${rows.length}`);
  } catch (error) {
    setStatus("Failed to load officer results");
    console.error(error);
  }
}

csvSearchBtn.addEventListener("click", () => {
  fetchCsvResults();
});

csvResetBtn.addEventListener("click", () => {
  clearAllTextInputs();
  csvOfficerId.value = "";
  csvCompanyId.value = "";
  csvCountryCode.value = "";
  csvYear.value = "";
  csvRelType.value = "";
  csvResults.innerHTML = "";
  companyResults.innerHTML = "";
  companySearchId.value = "";
  if (csvCount) csvCount.textContent = "0 results";
  setStatus("Ready.");
});

officerSearchBtn.addEventListener("click", () => {
  csvOfficerId.value = "";
  csvCompanyId.value = "";
  csvCountryCode.value = "";
  csvYear.value = "";
  csvRelType.value = "";
  csvResults.innerHTML = "";
  companySearchId.value = "";
  companyResults.innerHTML = "";
  setStatus("Ready.");
  fetchOfficerResults({ append: false });
});

officerName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    csvOfficerId.value = "";
    csvCompanyId.value = "";
    csvCountryCode.value = "";
    csvYear.value = "";
    csvRelType.value = "";
    csvResults.innerHTML = "";
    companySearchId.value = "";
    companyResults.innerHTML = "";
    setStatus("Ready.");
    fetchOfficerResults({ append: false });
  }
});

officerCountryCode.addEventListener("change", () => {
  if (officerName.value.trim()) {
    fetchOfficerResults({ append: false });
  }
});

officerResetBtn.addEventListener("click", () => {
  clearAllTextInputs();
  officerName.value = "";
  officerCountryCode.value = "";
  officerResults.innerHTML = "";
  officerCount.textContent = "0 out of 0 results showing";
  csvResults.innerHTML = "";
  if (csvCount) csvCount.textContent = "0 results";
  companySearchId.value = "";
  companyResults.innerHTML = "";
  setStatus("Ready.");
  setSectionVisible(csvSearchSection, false);
  setSectionVisible(csvResultsSection, false);
  setSectionVisible(companySearchSection, false);
  setSectionEnabled(csvSearchSection, false);
  setSectionEnabled(csvResultsSection, false);
  setSectionEnabled(companySearchSection, false);
});

officerResults.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const container = target.closest(".result_row");
  if (!container) return;
  const idValue = container.getAttribute("data-officer-id");
  if (!idValue) return;
  officerResults.querySelectorAll(".selected_result").forEach((el) => {
    el.classList.remove("selected_result");
  });
  container.classList.add("selected_result");
  csvOfficerId.value = idValue;
  setSectionVisible(csvSearchSection, true);
  setSectionVisible(csvResultsSection, true);
  setSectionVisible(companySearchSection, true);
  setSectionEnabled(csvSearchSection, true);
  setSectionEnabled(csvResultsSection, true);
  setSectionEnabled(companySearchSection, true);
  fetchCsvResults();
});

companySearchBtn.addEventListener("click", () => {
  fetchCompanyResults();
});

companySearchId.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    fetchCompanyResults();
  }
});

companyResetBtn.addEventListener("click", () => {
  companySearchId.value = "";
  companyResults.innerHTML = "";
  setStatus("Ready.");
});

csvResults.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const companyId = target.getAttribute("data-company-id");
  if (!companyId) return;
  companySearchId.value = companyId;
  fetchCompanyResults();
});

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

setStatus("Ready.");
setSectionVisible(csvSearchSection, false);
setSectionVisible(csvResultsSection, false);
setSectionVisible(companySearchSection, false);
setSectionEnabled(csvSearchSection, false);
setSectionEnabled(csvResultsSection, false);
setSectionEnabled(companySearchSection, false);
