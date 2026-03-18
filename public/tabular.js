const officerCountryCode = document.getElementById("officerCountryCode");
const jurisdictionSelect = document.getElementById("jurisdictionSelect");
const companyCountrySelect = document.getElementById("companyCountrySelect");
const officerSearchBtn = document.getElementById("officerSearchBtn");
const officerResetBtn = document.getElementById("officerResetBtn");
const officerCount = document.getElementById("officerCount");
const countsTableBody = document.getElementById("countsTableBody");
const viewPivot = document.getElementById("viewPivot");
const viewTable = document.getElementById("viewTable");
const viewTotals = document.getElementById("viewTotals");
const tableTitle = document.getElementById("tableTitle");
const headerRow = document.getElementById("countsHeaderRow");
const tabOfficer = document.getElementById("tabOfficer");
const tabJurisdiction = document.getElementById("tabJurisdiction");
const tabCompanyCountry = document.getElementById("tabCompanyCountry");
const downloadTable = document.getElementById("downloadTable");

let cachedRows = [];
let mode = "officer";
let activeSort = { key: null, dir: "asc" };
const countryNamesAlpha3 = window.COUNTRY_NAMES_ALPHA3 || {};
const countryNamesAlpha2 = window.COUNTRY_NAMES_ALPHA2 || {};
const countryNamesIOC = window.COUNTRY_NAMES_IOC || {};
const jurisdictionAliases = window.COUNTRY_JURISDICTION_ALIASES || {};

function setStatus(message) {
  officerCount.textContent = message;
}

function displayCountry(code) {
  const trimmed = String(code || "").trim().toUpperCase();
  if (!trimmed) return "Unknown";
  return (
    jurisdictionAliases[trimmed] ||
    countryNamesAlpha3[trimmed] ||
    countryNamesAlpha2[trimmed] ||
    countryNamesIOC[trimmed] ||
    trimmed
  );
}

function displayCountryWithCode(code) {
  const trimmed = String(code || "").trim().toUpperCase();
  if (!trimmed) return "Unknown";
  const name = displayCountry(trimmed);
  if (name === trimmed) return trimmed;
  return `${name} (${trimmed})`;
}

function splitCountryLabel(code) {
  const trimmed = String(code || "").trim().toUpperCase();
  if (!trimmed) return { name: "Unknown", code: "" };
  const name = displayCountry(trimmed);
  if (name === trimmed) return { name: trimmed, code: "" };
  return { name, code: trimmed };
}

function displayJurisdiction(value) {
  const trimmed = String(value || "").trim().toUpperCase();
  if (!trimmed) return "Unknown";
  const name =
    jurisdictionAliases[trimmed] ||
    countryNamesAlpha3[trimmed] ||
    countryNamesAlpha2[trimmed] ||
    countryNamesIOC[trimmed];
  if (!name) return trimmed;
  return `${name} (${trimmed})`;
}

function normalizeCount(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function buildQuantileScale(values, buckets = 10) {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!clean.length) {
    return () => 0.12;
  }
  const thresholds = [];
  for (let i = 1; i < buckets; i += 1) {
    const idx = Math.floor((i / buckets) * (clean.length - 1));
    thresholds.push(clean[idx]);
  }
  const alphas = [0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48];
  return (value) => {
    let bucket = 0;
    while (bucket < thresholds.length && value > thresholds[bucket]) {
      bucket += 1;
    }
    return alphas[bucket] ?? alphas[alphas.length - 1];
  };
}
let viewMode = "pivot";

function currentView() {
  return viewMode || "pivot";
}

function flatConfig() {
  if (mode === "officer") {
    return [
      { key: "jurisdiction", label: "Jurisdiction" },
      { key: "company_country_code", label: "Company Country" },
      { key: "company_count", label: "Company Count" },
    ];
  }
  if (mode === "jurisdiction") {
    return [
      { key: "officer_country_code", label: "Officer Country" },
      { key: "company_country_code", label: "Company Country" },
      { key: "company_count", label: "Company Count" },
    ];
  }
  return [
    { key: "jurisdiction", label: "Jurisdiction" },
    { key: "officer_country_code", label: "Officer Country" },
    { key: "company_count", label: "Company Count" },
  ];
}

function renderTableFlat(rows) {
  const columns = flatConfig();
  headerRow.innerHTML = "";
  columns.forEach((col) => {
    const th = document.createElement("th");
    const label = document.createElement("span");
    label.textContent = col.label + " ";
    const sortBtn = document.createElement("button");
    sortBtn.className = "sort_btn";
    sortBtn.setAttribute("data-sort", col.key);
    sortBtn.setAttribute("data-dir", col.key === "company_count" ? "desc" : "asc");
    sortBtn.textContent = col.key === "company_count" ? "Largest first" : "A-Z";
    th.appendChild(label);
    th.appendChild(sortBtn);
    headerRow.appendChild(th);
  });

  countsTableBody.innerHTML = "";
  if (!rows.length) {
    const emptyRow = document.createElement("tr");
    emptyRow.className = "table_empty";
    const cell = document.createElement("td");
    cell.colSpan = columns.length;
    cell.textContent = "No results.";
    emptyRow.appendChild(cell);
    countsTableBody.appendChild(emptyRow);
    return;
  }

  const counts = rows.map((row) => normalizeCount(row.company_count));
  const alphaFor = buildQuantileScale(counts);

  let sortedRows = [...rows];
  if (activeSort.key) {
    sortedRows.sort((a, b) => {
      if (activeSort.key === "company_count") {
        const aVal = normalizeCount(a.company_count);
        const bVal = normalizeCount(b.company_count);
        return activeSort.dir === "asc" ? aVal - bVal : bVal - aVal;
      }
      const aVal = String(a[activeSort.key] || "");
      const bVal = String(b[activeSort.key] || "");
      const cmp = aVal.localeCompare(bVal);
      return activeSort.dir === "asc" ? cmp : -cmp;
    });
  }

  sortedRows.forEach((row) => {
    const tr = document.createElement("tr");
    columns.forEach((col) => {
      const td = document.createElement("td");
      const raw = row[col.key] || "";
      if (col.key === "jurisdiction") {
        td.textContent = displayJurisdiction(raw);
      } else if (col.key === "officer_country_code") {
        td.textContent = displayCountryWithCode(raw);
      } else if (col.key === "company_country_code") {
        td.textContent = displayCountryWithCode(raw);
      } else {
        td.textContent = raw || "0";
      }
      td.classList.add("heat_cell");
      if (col.key === "company_count") {
        const value = normalizeCount(raw);
        const alpha = alphaFor(value);
        td.style.backgroundColor = `rgba(79, 140, 255, ${alpha.toFixed(3)})`;
      }
      tr.appendChild(td);
    });
    countsTableBody.appendChild(tr);
  });

  tableTitle.textContent = "Table View";

  headerRow.querySelectorAll(".sort_btn").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.getAttribute("data-sort");
      if (!key) return;
      if (activeSort.key === key) {
        activeSort = { key, dir: activeSort.dir === "asc" ? "desc" : "asc" };
      } else {
        activeSort = { key, dir: button.getAttribute("data-dir") || "asc" };
      }
      headerRow.querySelectorAll(".sort_btn").forEach((btn) => {
        btn.classList.remove("active");
      });
      button.classList.add("active");
      updateSortButtonLabels();
      runSearch();
    });
  });

  updateSortButtonLabels();
}

function updateSortButtonLabels() {
  headerRow.querySelectorAll(".sort_btn").forEach((btn) => {
    const btnKey = btn.getAttribute("data-sort");
    if (!btnKey) return;
    btn.classList.toggle("active", activeSort.key === btnKey);
    if (btnKey === "company_count") {
      btn.textContent =
        activeSort.key === btnKey && activeSort.dir === "asc"
          ? "Smallest first"
          : "Largest first";
    } else {
      btn.textContent =
        activeSort.key === btnKey && activeSort.dir === "desc" ? "Z-A" : "A-Z";
    }
  });
}

function downloadCurrentTable() {
  const tableEl = document.getElementById("countsTable");
  if (!tableEl) return;
  const rows = Array.from(tableEl.querySelectorAll("tr")).map((row) => {
    return Array.from(row.querySelectorAll("th, td")).map((cell) =>
      String(cell.textContent || "")
        .replace(/\"/g, '\"\"')
        .trim(),
    );
  });
  const csv = rows
    .map((row) => row.map((value) => `"${value}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const view = currentView();
  const modeLabel =
    mode === "officer" ? "officer" : mode === "jurisdiction" ? "jurisdiction" : "company";
  const selectedCode =
    mode === "officer"
      ? officerCountryCode.value.trim()
      : mode === "jurisdiction"
        ? jurisdictionSelect.value.trim()
        : companyCountrySelect.value.trim();
  const safeCode = selectedCode ? selectedCode.replace(/[^A-Za-z0-9_-]/g, "") : "all";
  link.href = url;
  link.download = `table_${modeLabel}_${safeCode}_${view}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function pivotConfig() {
  if (mode === "officer") {
    return {
      rowKey: "jurisdiction",
      colKey: "company_country_code",
      rowLabel: "Jurisdiction",
      colLabel: "Company Country",
    };
  }
  if (mode === "jurisdiction") {
    return {
      rowKey: "officer_country_code",
      colKey: "company_country_code",
      rowLabel: "Officer Country",
      colLabel: "Company Country",
    };
  }
  return {
    rowKey: "jurisdiction",
    colKey: "officer_country_code",
    rowLabel: "Jurisdiction",
    colLabel: "Officer Country",
  };
}

function renderPivot(rows) {
  const { rowKey, colKey, rowLabel, colLabel } = pivotConfig();
  const rowSet = new Set();
  const colSet = new Set();
  const matrix = new Map();

  rows.forEach((row) => {
    const rowValue = String(row[rowKey] || "Unknown");
    const colValue = String(row[colKey] || "Unknown");
    const count = normalizeCount(row.company_count);

    rowSet.add(rowValue);
    colSet.add(colValue);

    const rowMap = matrix.get(rowValue) || new Map();
    rowMap.set(colValue, (rowMap.get(colValue) || 0) + count);
    matrix.set(rowValue, rowMap);
  });

  const rowList = Array.from(rowSet).sort();
  const colList = Array.from(colSet).sort();

  const tableEl = document.getElementById("countsTable");
  if (tableEl) tableEl.classList.add("pivot_table");

  headerRow.innerHTML = "";
  const rowHeader = document.createElement("th");
  rowHeader.textContent = rowLabel;
  rowHeader.classList.add("pivot_row_header");
  headerRow.appendChild(rowHeader);
  colList.forEach((col) => {
    const th = document.createElement("th");
    if (colKey === "company_country_code" || colKey === "officer_country_code") {
      const { name, code } = splitCountryLabel(col);
      th.innerHTML = `<div>${name}</div>${code ? `<div class="code_line">${code}</div>` : ""}`;
    } else if (colKey === "jurisdiction") {
      th.textContent = displayJurisdiction(col);
    } else {
      th.textContent = col;
    }
    headerRow.appendChild(th);
  });

  countsTableBody.innerHTML = "";
  if (!rowList.length || !colList.length) {
    const emptyRow = document.createElement("tr");
    emptyRow.className = "table_empty";
    const cell = document.createElement("td");
    cell.colSpan = colList.length + 1;
    cell.textContent = "No results.";
    emptyRow.appendChild(cell);
    countsTableBody.appendChild(emptyRow);
    return;
  }

  const counts = rows.map((row) => normalizeCount(row.company_count));
  const alphaFor = buildQuantileScale(counts);

  rowList.forEach((rowValue) => {
    const tr = document.createElement("tr");
    const rowHeaderCell = document.createElement("td");
    if (rowKey === "jurisdiction") {
      rowHeaderCell.textContent = displayJurisdiction(rowValue);
    } else if (rowKey === "officer_country_code") {
      rowHeaderCell.textContent = displayCountryWithCode(rowValue);
    } else if (rowKey === "company_country_code") {
      rowHeaderCell.textContent = displayCountryWithCode(rowValue);
    } else {
      rowHeaderCell.textContent = rowValue;
    }
    tr.appendChild(rowHeaderCell);

    colList.forEach((colValue) => {
      const td = document.createElement("td");
      const rowMap = matrix.get(rowValue);
      const value = rowMap ? rowMap.get(colValue) || 0 : 0;
      td.textContent = String(value);
      td.classList.add("heat_cell");
      const alpha = alphaFor(value);
      td.style.backgroundColor = `rgba(79, 140, 255, ${alpha.toFixed(3)})`;
      tr.appendChild(td);
    });
    countsTableBody.appendChild(tr);
  });

  tableTitle.textContent = `${rowLabel} vs ${colLabel}`;
}

function renderTotals(rows) {
  const { rowKey, rowLabel } = pivotConfig();
  const totals = new Map();
  rows.forEach((row) => {
    const key = String(row[rowKey] || "Unknown");
    const count = normalizeCount(row.company_count);
    totals.set(key, (totals.get(key) || 0) + count);
  });

  const entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  headerRow.innerHTML = "";
  const headRowLabel = document.createElement("th");
  headRowLabel.textContent = rowLabel;
  const headCount = document.createElement("th");
  headCount.textContent = "Total Companies";
  headerRow.appendChild(headRowLabel);
  headerRow.appendChild(headCount);

  countsTableBody.innerHTML = "";
  if (!entries.length) {
    const emptyRow = document.createElement("tr");
    emptyRow.className = "table_empty";
    const cell = document.createElement("td");
    cell.colSpan = 2;
    cell.textContent = "No results.";
    emptyRow.appendChild(cell);
    countsTableBody.appendChild(emptyRow);
    return;
  }

  const totalsValues = entries.map((entry) => entry[1]);
  const alphaFor = buildQuantileScale(totalsValues);

  entries.forEach(([key, total]) => {
    const tr = document.createElement("tr");
    const labelCell = document.createElement("td");
    if (rowKey === "jurisdiction") {
      labelCell.textContent = displayJurisdiction(key);
    } else if (rowKey === "officer_country_code" || rowKey === "company_country_code") {
      labelCell.textContent = displayCountry(key);
    } else {
      labelCell.textContent = key;
    }
    tr.appendChild(labelCell);

    const td = document.createElement("td");
    td.textContent = String(total);
    td.classList.add("heat_cell");
    const alpha = alphaFor(total);
    td.style.backgroundColor = `rgba(79, 140, 255, ${alpha.toFixed(3)})`;
    tr.appendChild(td);

    countsTableBody.appendChild(tr);
  });

  tableTitle.textContent = `${rowLabel} Totals`;
}

function populateCountryOptions(rows) {
  const existing = new Set();
  rows.forEach((row) => {
    const code = String(row.officer_country_code || "").trim();
    if (code) existing.add(code);
  });

  const sorted = Array.from(existing).sort((a, b) =>
    displayCountry(a).localeCompare(displayCountry(b)),
  );
  sorted.forEach((code) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = displayCountry(code);
    officerCountryCode.appendChild(option);
  });
}

function populateJurisdictionOptions(rows) {
  const existing = new Set();
  rows.forEach((row) => {
    const value = String(row.jurisdiction || "").trim();
    if (value) existing.add(value);
  });
  const sorted = Array.from(existing).sort((a, b) =>
    displayJurisdiction(a).localeCompare(displayJurisdiction(b)),
  );
  sorted.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = displayJurisdiction(value);
    jurisdictionSelect.appendChild(option);
  });
}

function populateCompanyCountryOptions(rows) {
  const existing = new Set();
  rows.forEach((row) => {
    const value = String(row.company_country_code || "").trim();
    if (value) existing.add(value);
  });
  const sorted = Array.from(existing).sort((a, b) =>
    displayCountry(a).localeCompare(displayCountry(b)),
  );
  sorted.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = displayCountry(value);
    companyCountrySelect.appendChild(option);
  });
}

async function loadAllCounts() {
  setStatus("Loading...");
  try {
    const res = await fetch("/company-counts");
    const payload = await res.json();
    if (!res.ok) {
      setStatus(payload.error || "Failed to load counts");
      return;
    }
    cachedRows = payload.data || [];
    populateCountryOptions(cachedRows);
    populateJurisdictionOptions(cachedRows);
    populateCompanyCountryOptions(cachedRows);
    setStatus("0 results");
  } catch (error) {
    setStatus("Failed to load counts");
    console.error(error);
  }
}

function runSearch() {
  const selected =
    mode === "officer"
      ? officerCountryCode.value.trim()
      : mode === "jurisdiction"
        ? jurisdictionSelect.value.trim()
        : companyCountrySelect.value.trim();
  if (!selected) {
    countsTableBody.innerHTML = "";
    headerRow.innerHTML = "";
    setStatus("0 results");
    return;
  }

  let rows = cachedRows.filter((row) => {
    if (mode === "officer") {
      return (
        String(row.officer_country_code || "").toUpperCase() ===
        selected.toUpperCase()
      );
    }
    if (mode === "jurisdiction") {
      return String(row.jurisdiction || "") === selected;
    }
    return (
      String(row.company_country_code || "").toUpperCase() ===
      selected.toUpperCase()
    );
  });

  const view = currentView();
  const tableEl = document.getElementById("countsTable");
  if (tableEl) tableEl.classList.remove("pivot_table");

  if (view === "table") {
    renderTableFlat(rows);
  } else if (view === "totals") {
    renderTotals(rows);
  } else {
    renderPivot(rows);
  }
  setStatus(`${rows.length} results`);
}

officerSearchBtn.addEventListener("click", () => {
  runSearch();
});

officerCountryCode.addEventListener("change", () => {
  runSearch();
});

jurisdictionSelect.addEventListener("change", () => {
  runSearch();
});

companyCountrySelect.addEventListener("change", () => {
  runSearch();
});

officerResetBtn.addEventListener("click", () => {
  officerCountryCode.value = "";
  jurisdictionSelect.value = "";
  companyCountrySelect.value = "";
  countsTableBody.innerHTML = "";
  headerRow.innerHTML = "";
  setStatus("0 results");
});

function setView(nextView) {
  viewMode = nextView;
  viewPivot?.classList.toggle("active", viewMode === "pivot");
  viewTable?.classList.toggle("active", viewMode === "table");
  viewTotals?.classList.toggle("active", viewMode === "totals");
  runSearch();
}

viewPivot?.addEventListener("click", () => setView("pivot"));
viewTable?.addEventListener("click", () => setView("table"));
viewTotals?.addEventListener("click", () => setView("totals"));

downloadTable?.addEventListener("click", () => {
  downloadCurrentTable();
});

function updateMode(nextMode) {
  mode = nextMode;
  if (mode === "officer") {
    officerCountryCode.hidden = false;
    jurisdictionSelect.hidden = true;
    companyCountrySelect.hidden = true;
  } else if (mode === "jurisdiction") {
    officerCountryCode.hidden = true;
    jurisdictionSelect.hidden = false;
    companyCountrySelect.hidden = true;
  } else {
    officerCountryCode.hidden = true;
    jurisdictionSelect.hidden = true;
    companyCountrySelect.hidden = false;
  }
  tabOfficer.classList.toggle("active", mode === "officer");
  tabJurisdiction.classList.toggle("active", mode === "jurisdiction");
  tabCompanyCountry.classList.toggle("active", mode === "company_country");
  runSearch();
}

tabOfficer.addEventListener("click", () => updateMode("officer"));
tabJurisdiction.addEventListener("click", () => updateMode("jurisdiction"));
tabCompanyCountry.addEventListener("click", () => updateMode("company_country"));

loadAllCounts();
