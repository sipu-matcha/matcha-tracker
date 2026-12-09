"""Clean the published copy of the stock data (run on the _public folder at deploy time).

The working data in site/data keeps full error messages and diagnostics for the owner (they're in the repo and the
Actions logs). The public website must never show account / login details, secret names or diagnostics, so the
copy that gets published keeps only a generic "check failed" flag.

Usage: python scraper/public_data.py _public
"""
import json
import sys
from pathlib import Path

PRIVATE_KEYS = ("diag", "ship_diag", "access")   # login state and page diagnostics


def main(root):
    p = Path(root) / "data" / "brands.json"
    if not p.exists():
        return
    d = json.loads(p.read_text(encoding="utf-8"))
    for b in d.get("brands", []):
        if b.get("error"):
            b["error"] = "check failed"
        for k in PRIVATE_KEYS:
            b.pop(k, None)
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    print("public data cleaned:", p)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "_public")
