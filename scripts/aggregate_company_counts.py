#!/usr/bin/env python3
"""
Aggregate number of unique companies registered in a given country
by officers from another given country.

Joins:
- linked_offshore_table_2026.csv (company_id, officer country_code)
- nodes-entities.csv (company metadata: jurisdiction, country_codes)
"""

import argparse
import csv
import sys
import re
from collections import defaultdict
from pathlib import Path

def parse_args():
    parser = argparse.ArgumentParser(
        description="Count companies by jurisdiction and company country for a given officer country.")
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
        "--officer-country",
        required=True,
        help="Officer country code to filter on (e.g., USA)",
    )
    parser.add_argument(
        "--company-country",
        default="",
        help="Company country code to filter on (optional, e.g., GBR)",
    )
    parser.add_argument(
        "--output",
        default="",
        help="Optional output CSV path. Defaults to stdout.",
    )
    return parser.parse_args()

def normalize_code(value: str) -> str:
    return value.strip().upper()

def split_country_codes(raw: str):
    if not raw:
        return []
    parts = re.split(r"[^A-Z0-9]+", raw.upper())
    return [p for p in (part.strip() for part in parts) if p]

def load_linked_company_ids(linked_path: Path, officer_country: str):
    company_ids = set()
    officer_country = normalize_code(officer_country)
    with linked_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            officer_code = normalize_code(row.get("country_code", ""))
            if officer_code != officer_country:
                continue
            company_id = (row.get("company_id") or "").strip()
            if company_id:
                company_ids.add(company_id)
    return company_ids

def aggregate_entities(entities_path: Path, company_ids: set, company_country: str):
    counts = defaultdict(set)
    company_country = normalize_code(company_country) if company_country else ""

    with entities_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            node_id = (row.get("node_id") or "").strip()
            if not node_id or node_id not in company_ids:
                continue
            jurisdiction = (row.get("jurisdiction") or "Unknown").strip() or "Unknown"
            country_codes = split_country_codes(row.get("country_codes", ""))
            if not country_codes:
                country_codes = ["Unknown"]

            if company_country:
                if company_country not in country_codes:
                    continue
                key = (jurisdiction, company_country)
                counts[key].add(node_id)
            else:
                for code in country_codes:
                    key = (jurisdiction, code)
                    counts[key].add(node_id)

    return counts

def write_output(counts, output_path: str):
    rows = [
        {
            "jurisdiction": jurisdiction,
            "company_country_code": country_code,
            "company_count": len(company_ids),
        }
        for (jurisdiction, country_code), company_ids in counts.items()
    ]
    rows.sort(key=lambda r: (-r["company_count"], r["jurisdiction"], r["company_country_code"]))

    fieldnames = ["jurisdiction", "company_country_code", "company_count"]

    if output_path:
        with open(output_path, "w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rows)
    else:
        writer = csv.DictWriter(sys.stdout, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main():
    args = parse_args()
    linked_path = Path(args.linked)
    entities_path = Path(args.entities)

    if not linked_path.exists():
        raise SystemExit(f"Linked file not found: {linked_path}")
    if not entities_path.exists():
        raise SystemExit(f"Entities file not found: {entities_path}")

    company_ids = load_linked_company_ids(linked_path, args.officer_country)
    counts = aggregate_entities(entities_path, company_ids, args.company_country)
    write_output(counts, args.output)

if __name__ == "__main__":
    main()
