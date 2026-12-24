"""Recompute page values from data_cleaned.csv; writes numbers.json.

Run: /opt/anaconda3/bin/python numbers.py
Windows are the ones the page prints: before 2022-04-16..2023-04-15, after 2023-04-16..2024-04-15.
A week or month value is the mean day of the dates its label names. GWh/day.
"shown" was read from pages/1.html (printed text, tooltip, or a drawn mark read against its axis).
"""
import sys

if __name__ == "numbers":
    # This file shadows the stdlib `numbers` module for every script run from this folder (truth.py
    # too, since numpy imports it). Hand those importers the real one and do nothing else.
    import importlib.util
    import sysconfig
    _spec = importlib.util.spec_from_file_location("numbers", sysconfig.get_path("stdlib") + "/numbers.py")
    sys.modules["numbers"] = _real = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(_real)

if __name__ == "__main__":
    import json
    from pathlib import Path

    import pandas as pd

    here = Path(__file__).resolve().parent
    d = pd.read_csv(here.parents[2] / "data_cleaned.csv", parse_dates=["date"]).set_index("date")
    g = d.filter(regex="^(gen|load|flow_Net)") / 1000
    coal = g["gen_Lignite"] + g["gen_Hard coal"]
    ren = g[["gen_" + s for s in ["Biomass", "Hydropower", "Wind offshore", "Wind onshore", "Photovoltaics",
                                  "Other renewable", "Hydro pumped storage"]]].sum(axis=1)
    imports = -g["flow_Net export"]  # the missing day stays NaN and is skipped by mean()
    france = -(d["flow_France (export)"] + d["flow_France (import)"]) / 1000

    B, A = slice("2022-04-16", "2023-04-15"), slice("2023-04-16", "2024-04-15")
    change = lambda s: s[A].mean() - s[B].mean()
    mean = lambda s, a, b: s[a:b].mean()

    w = slice("2023-08-13", "2023-08-19")
    stack_no_coal = (g["gen_Nuclear"][w].mean() + g["gen_Fossil gas"][w].mean() + g["gen_Other conventional"][w].mean()
                     + ren[w].mean() + max(imports[w].mean(), 0))

    rows = [  # what, shown, truth, tolerance
        ("start, source list: net imports change", 111.0, change(imports), 0.05),
        ("start, source list: coal change", -156.7, change(coal), 0.05),
        ("start, country list: France change", 58.0, change(france), 0.05),
        ("start, source list: demand (grid load) before", 1281.9, g["load_grid load"][B].mean(), 0.05),
        ("Month interval, column tooltip: net imports 1-31 Aug 2023", 176.2, mean(imports, "2023-08-01", "2023-08-31"), 0.05),
        ("Month interval, drawn After line: net imports Dec 2023", -89.0, mean(imports, "2023-12-01", "2023-12-31"), 4),
        ("Coal hidden, drawn column top 13-19 Aug 2023 (shown sources)", 975.5, stack_no_coal, 8),
        ("Renewables row picked, line tooltip: 13-19 Aug 2022", 497.6, mean(ren, "2022-08-13", "2022-08-19"), 0.05),
        ("France row picked, line tooltip: 10-16 Dec 2022", -58.6, mean(france, "2022-12-10", "2022-12-16"), 0.05),
        ("Day interval, column tooltip: renewables 10 Mar 2024", 1004.5, ren["2024-03-10"], 0.05),
    ]
    out = [{"what": n, "shown": s, "truth": round(float(t), 3), "tolerance": tol} for n, s, t, tol in rows]
    (here / "numbers.json").write_text(json.dumps(out, indent=1) + "\n")
    for r in out:
        print("ok " if abs(r["shown"] - r["truth"]) <= r["tolerance"] + 1e-9 else "BAD", r["shown"], r["truth"], r["what"])

    assert (len(d[B]), len(d[A])) == (365, 366)
    print("max nuclear after:", g["gen_Nuclear"][A].max(), "| nuclear change", round(change(g["gen_Nuclear"]), 3))
