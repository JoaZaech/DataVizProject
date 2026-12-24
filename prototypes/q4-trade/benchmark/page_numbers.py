#!/usr/bin/env python3
"""Recompute the values page 1 claims, from data_cleaned.csv, and write numbers.json beside this file.

Definitions (docs/domain-situation.md, docs/data-abstraction.md): TWh = MWh / 1e6; net balance = sum of
`flow_Net export` (positive = export); per neighbour gross import = -sum of (import), gross export = sum of
(export), net = export + import; on 2023-06-17 only the three null values are left out (D5).
`shown` is what was read off the page.
"""
import sys

# The file name shadows the stdlib module `numbers`, which pandas imports: hand any such import (from this script
# or from truth.py beside it) the real one.
if __name__ != "__main__":
    import importlib.util
    import sysconfig

    spec = importlib.util.spec_from_file_location(__name__, sysconfig.get_path("stdlib") + "/numbers.py")
    real = importlib.util.module_from_spec(spec)
    sys.modules[__name__] = real
    spec.loader.exec_module(real)
else:
    import json
    from pathlib import Path

    import pandas as pd


def main():
    HERE = Path(__file__).resolve().parent
    d = pd.read_csv(HERE.parents[2] / "data_cleaned.csv", parse_dates=["date"]).set_index("date")

    TWH = 1e6
    net = d["flow_Net export"]
    exp = lambda c, a, b: d.loc[a:b, f"flow_{c} (export)"].sum() / TWH
    imp = lambda c, a, b: -d.loc[a:b, f"flow_{c} (import)"].sum() / TWH
    neighbours = [c[5:-9] for c in d.columns if c.endswith(" (export)")]

    # Analysis tab, `importing_vs_before`, for 2025: the chosen months with net imports, against the same
    # calendar months of 2021-2022, as a mean day in GWh.
    year = d.loc["2025"]
    importing = [m for m, v in year["flow_Net export"].groupby(year.index.month).sum().items() if v < 0]
    now = year[year.index.month.isin(importing)]
    base = d.loc["2021":"2022"]
    usual = base.groupby(base.index.month)[["load_grid load", "flow_Net export"]].mean()
    before_used = usual.loc[now.index.month, "load_grid load"].mean() / 1e3

    # Analysis tab, week grain: the week the tooltip names (Monday 27 Mar to Sunday 2 Apr 2023).
    week = d.loc["2023-03-27":"2023-04-02"]
    made = week[[c for c in d.columns if c.startswith("gen_")]].sum(axis=1).mean() / 1e3


    def row(what, shown, truth, tolerance=0.05):
        return {"what": what, "shown": shown, "truth": round(float(truth), 3), "tolerance": tolerance}


    rows = [
        row("Start: yearly column 2023, printed label (TWh)", -8.6, net.loc["2023"].sum() / TWH),
        row("Start: monthly column Aug 2023, read off the y axis (TWh)", -5.5, net.loc["2023-08"].sum() / TWH, 0.25),
        row("After clicking the 2022 column: Exports 2022, Switzerland (TWh)", 17.1, exp("Switzerland", "2022", "2022")),
        row("After dragging Apr-Sep 2023: Imports, France (TWh)", 7.8, imp("France", "2023-04", "2023-09")),
        row("After All years: Net balance 2021-2025, France (TWh)", -49.1,
            exp("France", "2021", "2025") - imp("France", "2021", "2025")),
        row("After From = Apr 2023: Net balance Apr 2023-Dec 2025, France (TWh)", -50.6,
            exp("France", "2023-04", "2025") - imp("France", "2023-04", "2025")),
        row("Hover Jun 2023: tooltip Imports (TWh)", 6.2, sum(imp(c, "2023-06", "2023-06") for c in neighbours)),
        row("Analysis tab, 2025: title 'Germany used N less' (GWh a day)", 82,
            before_used - now["load_grid load"].mean() / 1e3, 0.5),
        row("Analysis tab, 2025: 'Bought N a day from neighbours' (GWh a day)", 55,
            -now["flow_Net export"].mean() / 1e3, 0.5),
        row("Analysis tab, Apr-Sep 2023: first step's tooltip 'Week of 27 Mar 2023', Made (GWh a day)", 1279, made, 0.5),
    ]

    (HERE / "numbers.json").write_text(json.dumps(rows, indent=1) + "\n", encoding="utf-8")
    for r in rows:
        print("ok " if abs(r["shown"] - r["truth"]) <= r["tolerance"] else "OFF", r["shown"], r["truth"], r["what"])

    # Cross-checks, not scored.
    print("\n2025 importing months:", importing)
    for label, a, b in (("2023", "2023", "2023"), ("Jun 2023", "2023-06", "2023-06"), ("Aug 2023", "2023-08", "2023-08")):
        e, i = sum(exp(c, a, b) for c in neighbours), sum(imp(c, a, b) for c in neighbours)
        print(f"{label}: lists add to imports {i:.3f}, exports {e:.3f}, net {e - i:.3f}; flow_Net export {net.loc[a:b].sum() / TWH:.3f}")
    apr = d.loc["2023-04-01":"2023-04-02"]
    print("2 days shown as 'Week of 27 Mar': made",
          round(apr[[c for c in d.columns if c.startswith("gen_")]].sum(axis=1).mean() / 1e3, 1))


if __name__ == "__main__":
    main()
