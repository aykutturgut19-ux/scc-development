#!/usr/bin/env python3
"""Fail closed on missing SCC release modules; run against extracted release root."""
import argparse
from pathlib import Path
import sys
REQUIRED = (
 "src/index.html", "src/workspace.html", "src/presentation-executive.html",
 "src/scc-data.js", "src/scc-capacity-estimates.js",
 "src/scc-factory-details.js", "src/scc-plant-reconciliation.js",
 "src/scc-recent-activities.js", "src/api/ai.js", "src/api/crm.js",
 "src/api/metrics.js",
)
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    args = parser.parse_args()
    missing = [p for p in REQUIRED if not (args.root / p).is_file() or (args.root / p).stat().st_size == 0]
    if missing:
        print("BLOCKED: missing or empty release files:", *missing, sep="\n")
        return 1
    print("PASS: file presence only; browser and CRM tests still required.")
    return 0
if __name__ == "__main__":
    sys.exit(main())
