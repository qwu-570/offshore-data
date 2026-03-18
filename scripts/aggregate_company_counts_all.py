#!/usr/bin/env python3
"""
Generate a CSV table of unique company counts by officer country.

Joins:
- linked_offshore_table_2026.csv (company_id, officer country_code)
- nodes-entities.csv (company metadata: jurisdiction, country_codes)

Output columns:
- officer_country_code
- jurisdiction
- company_country_code
- company_count
"""

import argparse
import csv
import re
from collections import defaultdict
from pathlib import Path

def parse_args():
    parser = argparse.ArgumentParser(
        description="Aggregate company counts for each officer country.")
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
        default="data/company_counts_by_officer_country.csv",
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
    officer_to_company_ids = defaultdict(set)
    with linked_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            officer_code = normalize_code(row.get("country_code", ""))
            company_id = (row.get("company_id") or "").strip()
            if officer_code and company_id:
                officer_to_company_ids[officer_code].add(company_id)
    return officer_to_company_ids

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

def aggregate(officer_to_company_ids, entity_index):
    counts = defaultdict(set)
    for officer_code, company_ids in officer_to_company_ids.items():
        for company_id in company_ids:
            if company_id not in entity_index:
                continue
            jurisdiction, country_codes = entity_index[company_id]
            for company_country in country_codes:
                key = (officer_code, jurisdiction, company_country)
                counts[key].add(company_id)
    return counts

def write_output(counts, output_path: Path):
    rows = [
        {
            "officer_country_code": officer_code,
            "jurisdiction": jurisdiction,
            "company_country_code": company_country,
            "company_count": len(company_ids),
        }
        for (officer_code, jurisdiction, company_country), company_ids in counts.items()
    ]
    rows.sort(
        key=lambda r: (
            r["officer_country_code"],
            -r["company_count"],
            r["jurisdiction"],
            r["company_country_code"],
        )
    )

    fieldnames = ["officer_country_code", "jurisdiction", "company_country_code", "company_count"]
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

    officer_to_company_ids = load_officer_company_map(linked_path)
    entity_index = load_entities_index(entities_path)
    counts = aggregate(officer_to_company_ids, entity_index)
    write_output(counts, output_path)

    print(f"Wrote {len(counts)} rows to {output_path}")

if __name__ == "__main__":
    main()
