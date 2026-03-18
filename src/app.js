const express = require("express");

const app = express();
app.use(express.json());
app.use(express.static("public"));

const BASE_URL = "https://offshoreleaks.icij.org/api/v1";
const DEFAULT_NAMESPACE = process.env.ICIJ_NAMESPACE || "offshore-leaks";
const LOCAL_LINKED_CSV = process.env.LINKED_OFFSHORE_CSV || "data/linked_offshore_table_2026.csv";
const LOCAL_OFFICERS_CSV =
  process.env.OFFICERS_CSV || "data/full-oldb.LATEST/nodes-officers.csv";
const LOCAL_ENTITIES_CSV =
  process.env.ENTITIES_CSV || "data/full-oldb.LATEST/nodes-entities.csv";
const LOCAL_COUNTS_CSV =
  process.env.COMPANY_COUNTS_CSV || "data/company_counts_by_officer_country.csv";

const typeMap = {
  entity: "https://offshoreleaks.icij.org/schema/oldb/entity",
  officer: "https://offshoreleaks.icij.org/schema/oldb/officer",
  intermediary: "https://offshoreleaks.icij.org/schema/oldb/intermediary",
  address: "https://offshoreleaks.icij.org/schema/oldb/address",
  other: "https://offshoreleaks.icij.org/schema/oldb/other",
};

const fetcher =
  global.fetch ||
  ((...args) => import("node-fetch").then(({ default: fetch }) => fetch(...args)));

async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return { json: await response.json(), text: null };
  }
  const text = await response.text();
  return { json: null, text };
}

function normalizeType(type) {
  if (!type) return null;
  const lowered = String(type).toLowerCase();
  return typeMap[lowered] || type;
}

function resolveNamespace(value) {
  return value || DEFAULT_NAMESPACE;
}

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"') {
      current += '"';
      i += 1;
      continue;
    }
    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  result.push(current);
  return result.map((value) => value.trim());
}

let linkedOffshoreRows = null;
let linkedOffshoreLoadError = null;
let officersRows = null;
let officersLoadError = null;
let entitiesRows = null;
let entitiesLoadError = null;
let companyCountsRows = null;
let companyCountsLoadError = null;

function loadLinkedOffshoreCsv() {
  if (linkedOffshoreRows || linkedOffshoreLoadError) return;
  const fs = require("fs");
  const path = require("path");
  const filePath = path.isAbsolute(LOCAL_LINKED_CSV)
    ? LOCAL_LINKED_CSV
    : path.join(process.cwd(), LOCAL_LINKED_CSV);
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/).filter((line) => line.length > 0);
    if (lines.length === 0) {
      linkedOffshoreRows = [];
      return;
    }
    const header = parseCsvLine(lines[0]);
    const normalizedHeader = header.map((h, i) => (h ? h : `col_${i}`));
    const rows = [];
    for (let i = 1; i < lines.length; i += 1) {
      const values = parseCsvLine(lines[i]);
      if (values.length === 1 && values[0] === "") continue;
      const row = {};
      for (let j = 0; j < normalizedHeader.length; j += 1) {
        row[normalizedHeader[j]] = values[j] ?? "";
      }
      rows.push(row);
    }
    linkedOffshoreRows = rows;
  } catch (error) {
    linkedOffshoreLoadError = error;
  }
}

function loadOfficersCsv() {
  if (officersRows || officersLoadError) return;
  const fs = require("fs");
  const path = require("path");
  const filePath = path.isAbsolute(LOCAL_OFFICERS_CSV)
    ? LOCAL_OFFICERS_CSV
    : path.join(process.cwd(), LOCAL_OFFICERS_CSV);
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/).filter((line) => line.length > 0);
    if (lines.length === 0) {
      officersRows = [];
      return;
    }
    const header = parseCsvLine(lines[0]);
    const rows = [];
    for (let i = 1; i < lines.length; i += 1) {
      const values = parseCsvLine(lines[i]);
      if (values.length === 1 && values[0] === "") continue;
      const row = {};
      for (let j = 0; j < header.length; j += 1) {
        row[header[j]] = values[j] ?? "";
      }
      rows.push(row);
    }
    officersRows = rows;
  } catch (error) {
    officersLoadError = error;
  }
}

function loadEntitiesCsv() {
  if (entitiesRows || entitiesLoadError) return;
  const fs = require("fs");
  const path = require("path");
  const filePath = path.isAbsolute(LOCAL_ENTITIES_CSV)
    ? LOCAL_ENTITIES_CSV
    : path.join(process.cwd(), LOCAL_ENTITIES_CSV);
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/).filter((line) => line.length > 0);
    if (lines.length === 0) {
      entitiesRows = [];
      return;
    }
    const header = parseCsvLine(lines[0]);
    const rows = [];
    for (let i = 1; i < lines.length; i += 1) {
      const values = parseCsvLine(lines[i]);
      if (values.length === 1 && values[0] === "") continue;
      const row = {};
      for (let j = 0; j < header.length; j += 1) {
        row[header[j]] = values[j] ?? "";
      }
      rows.push(row);
    }
    entitiesRows = rows;
  } catch (error) {
    entitiesLoadError = error;
  }
}

function loadCompanyCountsCsv() {
  if (companyCountsRows || companyCountsLoadError) return;
  const fs = require("fs");
  const path = require("path");
  const filePath = path.isAbsolute(LOCAL_COUNTS_CSV)
    ? LOCAL_COUNTS_CSV
    : path.join(process.cwd(), LOCAL_COUNTS_CSV);
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/).filter((line) => line.length > 0);
    if (lines.length === 0) {
      companyCountsRows = [];
      return;
    }
    const header = parseCsvLine(lines[0]);
    const rows = [];
    for (let i = 1; i < lines.length; i += 1) {
      const values = parseCsvLine(lines[i]);
      if (values.length === 1 && values[0] === "") continue;
      const row = {};
      for (let j = 0; j < header.length; j += 1) {
        row[header[j]] = values[j] ?? "";
      }
      rows.push(row);
    }
    companyCountsRows = rows;
  } catch (error) {
    companyCountsLoadError = error;
  }
}

function extractRelatedIds(relationships, selectedId, limit) {
  const ids = new Set();
  const selected = String(selectedId);
  const keysOfInterest = /(start|end).*id|node.*id/i;

  relationships.forEach((rel) => {
    Object.entries(rel).forEach(([key, value]) => {
      if (!keysOfInterest.test(key)) return;
      if (value === null || value === undefined) return;
      const str = String(value);
      if (!/^\d+$/.test(str)) return;
      if (str === selected) return;
      ids.add(str);
    });
  });

  return Array.from(ids).slice(0, limit);
}

function inferNodeType(node) {
  const candidates = [
    node.node_type,
    node.type,
    node.schema && Array.isArray(node.schema) ? node.schema[0]?.str : node.schema,
  ]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());

  if (candidates.some((value) => value.includes("officer"))) return "officer";
  if (candidates.some((value) => value.includes("entity"))) return "entity";
  if (candidates.some((value) => value.includes("address"))) return "address";
  if (candidates.some((value) => value.includes("intermediary"))) return "intermediary";
  if (candidates.some((value) => value.includes("other"))) return "other";
  return "unknown";
}

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/icij/manifest", async (req, res) => {
  try {
    const namespace = resolveNamespace(req.query.dataset);
    const response = await fetcher(`${BASE_URL}/reconcile/${namespace}`);
    const parsed = await parseResponse(response);
    if (!parsed.json) {
      return res.status(response.status).json({
        error: "Non-JSON response from ICIJ",
        status: response.status,
        body: parsed.text?.slice(0, 500),
      });
    }
    res.status(response.status).json(parsed.json);
  } catch (error) {
    console.error("Failed to fetch manifest:", error);
    res.status(500).json({ error: "Failed to fetch manifest" });
  }
});

app.get("/linked-offshore", (req, res) => {
  loadLinkedOffshoreCsv();
  if (linkedOffshoreLoadError) {
    return res.status(500).json({ error: "Failed to load linked_offshore_table_2026.csv" });
  }
  const {
    officer_id,
    company_id,
    country_code,
    year,
    rel_type,
    limit = "50",
    offset = "0",
  } = req.query || {};

  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  let results = linkedOffshoreRows || [];
  if (officer_id) {
    results = results.filter((row) => String(row.officer_id) === String(officer_id));
  }
  if (company_id) {
    results = results.filter((row) => String(row.company_id) === String(company_id));
  }
  if (country_code) {
    results = results.filter(
      (row) => String(row.country_code || "").toLowerCase() === String(country_code).toLowerCase()
    );
  }
  if (year) {
    results = results.filter((row) => String(row.year) === String(year));
  }
  if (rel_type) {
    results = results.filter(
      (row) => String(row.rel_type || "").toLowerCase() === String(rel_type).toLowerCase()
    );
  }

  const paged = results.slice(safeOffset, safeOffset + safeLimit);
  res.json({
    total: results.length,
    limit: safeLimit,
    offset: safeOffset,
    data: paged,
  });
});

app.get("/officers-search", (req, res) => {
  loadOfficersCsv();
  if (officersLoadError) {
    return res.status(500).json({ error: "Failed to load nodes-officers.csv" });
  }
  const { name, country_code, limit = "50", offset = "0" } = req.query || {};
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  let results = officersRows || [];
  if (name) {
    const needle = String(name).toLowerCase();
    results = results.filter((row) => String(row.name || "").toLowerCase().includes(needle));
  }
  if (country_code) {
    const code = String(country_code).toLowerCase();
    results = results.filter((row) => {
      const raw = String(row.country_codes || "");
      if (!raw) return false;
      if (raw.toLowerCase() === code) return true;
      const codes = raw
        .split(/[^A-Z0-9]+/i)
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
      return codes.includes(code);
    });
  }

  const paged = results.slice(safeOffset, safeOffset + safeLimit);
  res.json({
    total: results.length,
    limit: safeLimit,
    offset: safeOffset,
    data: paged,
  });
});

app.get("/entities-search", (req, res) => {
  loadEntitiesCsv();
  if (entitiesLoadError) {
    return res.status(500).json({ error: "Failed to load nodes-entities.csv" });
  }
  const { company_id, limit = "50", offset = "0" } = req.query || {};
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  let results = entitiesRows || [];
  if (company_id) {
    results = results.filter((row) => String(row.node_id) === String(company_id));
  }

  const paged = results.slice(safeOffset, safeOffset + safeLimit);
  res.json({
    total: results.length,
    limit: safeLimit,
    offset: safeOffset,
    data: paged,
  });
});

app.get("/company-counts", (req, res) => {
  loadCompanyCountsCsv();
  if (companyCountsLoadError) {
    return res
      .status(500)
      .json({ error: "Failed to load company_counts_by_officer_country.csv" });
  }
  const { officer_country_code } = req.query || {};
  let results = companyCountsRows || [];
  if (officer_country_code) {
    const code = String(officer_country_code).toUpperCase();
    results = results.filter(
      (row) =>
        String(row.officer_country_code || "").toUpperCase() === code,
    );
  }
  res.json({
    total: results.length,
    data: results,
  });
});

app.get("/icij/search", async (req, res) => {
  const query = req.query.q || req.query.query;
  const namespace = resolveNamespace(req.query.dataset);
  const type = normalizeType(req.query.type);

  if (!query) {
    return res.status(400).json({ error: "q is required" });
  }

  try {
    const response = await fetcher(`${BASE_URL}/reconcile/${namespace}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, type }),
    });
    const parsed = await parseResponse(response);
    if (!parsed.json) {
      return res.status(response.status).json({
        error: "Non-JSON response from ICIJ",
        status: response.status,
        body: parsed.text?.slice(0, 500),
      });
    }
    res.status(response.status).json(parsed.json);
  } catch (error) {
    console.error("Failed to search:", error);
    res.status(500).json({ error: "Failed to search" });
  }
});

app.get("/icij/nodes/:id", async (req, res) => {
  try {
    const response = await fetcher(`${BASE_URL}/rest/nodes/${encodeURIComponent(req.params.id)}`);
    const parsed = await parseResponse(response);
    if (!parsed.json) {
      return res.status(response.status).json({
        error: "Non-JSON response from ICIJ",
        status: response.status,
        body: parsed.text?.slice(0, 500),
      });
    }
    res.status(response.status).json(parsed.json);
  } catch (error) {
    console.error("Failed to fetch node:", error);
    res.status(500).json({ error: "Failed to fetch node" });
  }
});

app.get("/icij/nodes/:id/relationships", async (req, res) => {
  try {
    const response = await fetcher(
      `${BASE_URL}/rest/nodes/${encodeURIComponent(req.params.id)}/relationships`
    );
    const parsed = await parseResponse(response);
    if (!parsed.json) {
      return res.status(response.status).json({
        error: "Non-JSON response from ICIJ",
        status: response.status,
        body: parsed.text?.slice(0, 500),
      });
    }
    res.status(response.status).json(parsed.json);
  } catch (error) {
    console.error("Failed to fetch relationships:", error);
    res.status(500).json({ error: "Failed to fetch relationships" });
  }
});

app.get("/icij/company-links", async (req, res) => {
  const query = req.query.q || req.query.query;
  const requestedId = req.query.id;
  const dataset = req.query.dataset;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

  if (!query && !requestedId) {
    return res.status(400).json({ error: "q is required" });
  }

  try {
    let top = null;
    if (requestedId) {
      top = { id: requestedId, name: query || "Selected company" };
    } else {
    const search = await fetcher(`${BASE_URL}/reconcile/${resolveNamespace(dataset)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        type: typeMap.entity,
      }),
    });
    const searchParsed = await parseResponse(search);
    if (!searchParsed.json) {
      return res.status(search.status).json({
        error: "Non-JSON response from ICIJ",
        status: search.status,
        body: searchParsed.text?.slice(0, 500),
      });
    }
    const searchData = searchParsed.json;
      top = searchData?.result?.[0];
      if (!top) {
        return res.status(404).json({ error: "No matching company found" });
      }
    }

    const nodeResponse = await fetcher(`${BASE_URL}/rest/nodes/${encodeURIComponent(top.id)}`);
    const nodeParsed = await parseResponse(nodeResponse);
    const node = nodeParsed.json || { error: "Non-JSON response", body: nodeParsed.text };

    let relationships = [];
    try {
      const relResponse = await fetcher(
        `${BASE_URL}/rest/nodes/${encodeURIComponent(top.id)}/relationships`
      );
        if (relResponse.ok) {
          const relParsed = await parseResponse(relResponse);
          relationships = relParsed.json || [];
        }
    } catch (relError) {
      console.warn("Relationships fetch failed:", relError);
    }

    const relatedIds = extractRelatedIds(relationships, top.id, limit);
    const linked = {
      entities: [],
      officers: [],
      addresses: [],
      intermediaries: [],
      others: [],
      unknown: [],
    };

    for (const relatedId of relatedIds) {
      try {
        const detailResponse = await fetcher(`${BASE_URL}/rest/nodes/${encodeURIComponent(relatedId)}`);
        if (!detailResponse.ok) continue;
        const detail = await detailResponse.json();
        const bucket = inferNodeType(detail);
        if (bucket === "entity") linked.entities.push(detail);
        else if (bucket === "officer") linked.officers.push(detail);
        else if (bucket === "address") linked.addresses.push(detail);
        else if (bucket === "intermediary") linked.intermediaries.push(detail);
        else if (bucket === "other") linked.others.push(detail);
        else linked.unknown.push(detail);
      } catch (detailError) {
        console.warn("Failed to fetch related node:", detailError);
      }
    }

    res.json({
      query,
      match: top,
      node,
      relationshipsCount: relationships.length,
      relatedCount: relatedIds.length,
      linked,
      note:
        "Linked nodes are based on the public REST endpoints. If relationships are unavailable, use the CSV import flow.",
    });
  } catch (error) {
    console.error("Failed to fetch company links:", error);
    res.status(500).json({ error: "Failed to fetch company links" });
  }
});

module.exports = { app };
