"""Examiner's recomputation of the values the Q1 page claims (run 1). Writes numbers.json next to this file.

Definitions from docs/domain-situation.md: renewables include pumped storage; share = renewables / total generation
of the period. "12-month mean" is the mean of monthly shares (docs/data-abstraction.md, renewable_share_roll12).
"""
import json
import sys
from pathlib import Path

# This file name shadows the stdlib `numbers` for every script in this folder (truth.py, numpy): hand those the real one.
if __name__ != "__main__":
    import importlib.util, sysconfig
    spec = importlib.util.spec_from_file_location("numbers", Path(sysconfig.get_path("stdlib")) / "numbers.py")
    real = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(real)
    sys.modules["numbers"] = real
else:
    sys.path.pop(0)  # so that pandas finds the stdlib module, not this script
    import pandas as pd


def run():
    HERE = Path(__file__).resolve().parent
    d = pd.read_csv(HERE.parents[2] / "data_cleaned.csv", parse_dates=["date"]).set_index("date")

    WIND = ["gen_Wind offshore", "gen_Wind onshore"]
    SOLAR = ["gen_Photovoltaics"]
    OTHER = ["gen_Biomass", "gen_Hydropower", "gen_Other renewable", "gen_Hydro pumped storage"]
    CONV = ["gen_Nuclear", "gen_Lignite", "gen_Hard coal", "gen_Fossil gas", "gen_Other conventional"]

    g = pd.DataFrame({k: d[c].sum(axis=1) / 1e6 for k, c in (("wind", WIND), ("solar", SOLAR), ("other", OTHER), ("conv", CONV))})


    def shares(x):
        total = x.sum(axis=1)
        return pd.DataFrame({"share": 100 * (total - x.conv) / total, "ws": 100 * (x.wind + x.solar) / total})


    months = g.resample("MS").sum()
    m = shares(months)
    mean12 = m.share.rolling(12, min_periods=1).mean()
    w = g.resample("W-MON", closed="left", label="left").sum()[g.resample("W-MON", closed="left", label="left").size() == 7]
    wk = shares(w)

    # (what, shown on the page, truth, tolerance)
    rows = [
        ("start: card, 'Months over 50 %', Wind + solar", 8, int((m.ws > 50).sum()), 0),
        ("start: card, '12-month mean to Dec 2025', Renewables %", 61.6, mean12["2025-12-01"], 0.05),
        ("start: drawn peak of the thin 'Renewables' line %", 75.96, m.share.max(), 0.5),
        ("limit dragged to 60: card, 'Months over 60 %', Renewables", 18, int((m.share > 60).sum()), 0),
        ("limit dragged to 60: card, 'Months over 60 %', Wind + solar", 1, int((m.ws > 60).sum()), 0),
        ("zoomed to 2022: card, 'Week of 26 Dec 2022', Renewables %", 72.8, wk.share["2022-12-26"], 0.05),
        ("zoomed to 2022: drawn low of the thin 'Renewables' line %", 26.37, wk.share["2022-01-03":"2022-12-26"].min(), 0.5),
        ("zoomed to 2022: thick line at the cursor, card label '12-month mean to Dec 2022' %", 48.94, mean12["2022-12-01"], 0.5),
        ("zoomed with +: card, '12-month mean to Dec 2024', Renewables %", 61.3, mean12["2024-12-01"], 0.05),
        ("Solar switched off: card, 'Months over 50 %', Wind + solar", 8, int((m.ws > 50).sum()), 0),
    ]
    out = [{"what": a, "shown": b, "truth": round(float(c), 3), "tolerance": t} for a, b, c, t in rows]
    (HERE / "numbers.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    for r in out:
        print("ok " if abs(r["shown"] - r["truth"]) <= r["tolerance"] + 1e-9 else "BAD", r["shown"], r["truth"], r["what"])

    # context for the notes, not scored
    y = shares(g.resample("YS").sum())
    print("yearly energy-weighted renewables share:", y.share.round(1).to_dict())
    print("months averaged at Jan 2021:", 1, "value", round(float(mean12.iloc[0]), 2))
    print("Dec 2025 card:", months.loc["2025-12-01"].round(3).to_dict(), round(float(m.share["2025-12-01"]), 2))
    print("Feb 2022 card:", months.loc["2022-02-01"].round(3).to_dict(), round(float(m.share["2022-02-01"]), 2))
    print("SMARD column 'Other renewable' alone, Dec 2025 TWh:", round(float(d.loc["2025-12", "gen_Other renewable"].sum() / 1e6), 3))
    print("months over 50 % within 2022 only (renewables, wind+solar):", int((m.share["2022"] > 50).sum()), int((m.ws["2022"] > 50).sum()))


if __name__ == "__main__":
    run()
