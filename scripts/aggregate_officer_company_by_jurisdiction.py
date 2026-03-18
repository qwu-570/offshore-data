#!/usr/bin/env python3
"""
Aggregate officer-country and company-country counts by jurisdiction.

Join:
- linked_offshore_table_2026.csv (company_id, officer country_code)
- nodes-entities.csv (company metadata: jurisdiction, country_codes)

Output columns:
- jurisdiction
- officer_country_code
- company_country_code
- company_count

Counts are based on unique company_id per (jurisdiction, officer_country_code, company_country_code).
"""

import argparse
import csv
import re
from collections import defaultdict
from pathlib import Path

def parse_args():
    parser = argparse.ArgumentParser(
        description="Aggregate officer-country + company-country counts by jurisdiction.")
    parser.add_argument(
        "--linked",
        default="data/linked_offshore_table_2026.csv",
        help="Path to linked_offshore_table_2026.csv",
    )
    parser.add_argument(
        "--entities",
        default="data/full-oldb.LATEST/nodes-entities.csv",
        help="Path to nodes-entities.csv",
    )
    parser.add_argument(
        "--output",
        default="data/jurisdiction_officer_company_counts.csv",
        help="Output CSV path.",
    )
    return parser.parse_args()

def normalize_code(value: str) -> str:
    return value.strip().upper()

def split_country_codes(raw: str):
    if not raw:
        return []
    parts = re.split(r"[^A-Z0-9]+", raw.upper())
    return [p for p in (part.strip() for part in parts) if p]

def load_officer_company_map(linked_path: Path):
    officer_company = []
    with linked_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            officer_code = normalize_code(row.get("country_code", ""))
            company_id = (row.get("company_id") or "").strip()
            if officer_code and company_id:
                officer_company.append((company_id, officer_code))
    return officer_company

def load_entities_index(entities_path: Path):
    # Map company_id -> (jurisdiction, [country_codes])
    index = {}
    with entities_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            node_id = (row.get("node_id") or "").strip()
            if not node_id:
                continue
            jurisdiction = (row.get("jurisdiction") or "Unknown").strip() or "Unknown"
            country_codes = split_country_codes(row.get("country_codes", ""))
            if not country_codes:
                country_codes = ["Unknown"]
            index[node_id] = (jurisdiction, country_codes)
    return index

def aggregate(officer_company_rows, entity_index):
    counts = defaultdict(set)
    for company_id, officer_code in officer_company_rows:
        if company_id not in entity_index:
            continue
        jurisdiction, company_countries = entity_index[company_id]
        for company_country in company_countries:
            key = (jurisdiction, officer_code, company_country)
            counts[key].add(company_id)
    return counts

def write_output(counts, output_path: Path):
    rows = [
        {
            "jurisdiction": jurisdiction,
            "officer_country_code": officer_country,
            "company_country_code": company_country,
            "company_count": len(company_ids),
        }
        for (jurisdiction, officer_country, company_country), company_ids in counts.items()
    ]
    rows.sort(
        key=lambda r: (
            r["jurisdiction"],
            r["officer_country_code"],
            r["company_country_code"],
        )
    )

    fieldnames = [
        "jurisdiction",
        "officer_country_code",
        "company_country_code",
        "company_count",
    ]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main():
    args = parse_args()
    linked_path = Path(args.linked)
    entities_path = Path(args.entities)
    output_path = Path(args.output)

    if not linked_path.exists():
        raise SystemExit(f"Linked file not found: {linked_path}")
    if not entities_path.exists():
        raise SystemExit(f"Entities file not found: {entities_path}")

    officer_company_rows = load_officer_company_map(linked_path)
    entity_index = load_entities_index(entities_path)
    counts = aggregate(officer_company_rows, entity_index)
    write_output(counts, output_path)

    print(f"Wrote {len(counts)} rows to {output_path}")

if __name__ == "__main__":
    main()
