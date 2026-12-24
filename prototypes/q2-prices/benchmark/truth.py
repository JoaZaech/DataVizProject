"""Recompute every truth of test.json from data_cleaned.csv, with the docs' definitions.

Run: /opt/anaconda3/bin/python truth.py   (prints truths, doc checks; exit 1 if test.json differs)
"""
import json
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[2] / "data_cleaned.csv"


def load():
    return pd.read_csv(DATA, parse_dates=["date"]).set_index("date")


def band(price):
    """Normal range: 10th-90th percentile of all loaded daily prices (domain D4, data D6)."""
    return price.quantile(0.10), price.quantile(0.90)


def recovery_month(price):
    """First month of the first 3 consecutive monthly averages inside the band after the peak month."""
    lo, hi = band(price)
    monthly = price.resample("MS").mean()
    peak = monthly.idxmax()
    inside = monthly[monthly.index > peak].between(lo, hi)
    run = inside.astype(int).rolling(3).sum()
    third = run[run == 3].index[0]
    return third - pd.DateOffset(months=2)


def truths():
    d = load()
    price = d["price_Germany/Luxembourg"]
    coal = (d["gen_Lignite"] + d["gen_Hard coal"]) / 1000          # GWh per day
    gas = d["gen_Fossil gas"] / 1000
    gross_import = -d.filter(like="(import)").sum(axis=1, min_count=1)
    import_cost = gross_import * price / 1e6                       # EUR million per day
    net = d["flow_Net export"].resample("MS").sum()        # positive = net exporter
    peak = price.idxmax()
    back = recovery_month(price)
    return {
        "I1": f"Prices peaked in August 2022 (daily high {price.max():.0f} EUR/MWh) and were back "
              f"to normal within months, from {back:%B %Y}",
        "I2": [f"{peak:%Y-%m-%d}", f"{peak.day} {peak:%B %Y}"],
        "I4": [f"{back:%Y-%m}", f"{back:%B %Y}"],
        "I5": round(float(coal.loc["2022-08"].mean()), 1),
        "I6": round(float(gas.loc["2022-08"].mean()), 1),
        "I7": round(float(coal.loc["2021-08"].mean()), 1),
        "I9": round(float(import_cost.loc["2022-08"].mean()), 1),
        "I11": round(float(price.loc["2022-08"].min()), 1),
        "I12": [f"{price.loc['2022-04'].idxmax():%Y-%m-%d}",
                f"{price.loc['2022-04'].idxmax().day} April 2022"],
        "I13": [f"{m:%Y-%m}" for m, v in net.loc["2021":"2022"].items() if v < 0],
    }


def doc_checks():
    """Figures and statements in the docs, set against the data."""
    d = load()
    price = d["price_Germany/Luxembourg"]
    lo, hi = band(price)
    monthly = price.resample("MS").mean()
    uncovered = d["load_grid load"] - d[["gen_Wind offshore", "gen_Wind onshore",
                                         "gen_Photovoltaics"]].sum(axis=1)
    peak = price.idxmax()
    print("\nDoc checks")
    print(f"  band {lo:.1f}..{hi:.1f} (docs 47..225)")
    print(f"  monthly price {monthly.min():.1f}..{monthly.max():.1f}, peak month {monthly.idxmax():%Y-%m} "
          "(docs 47.1..465.2, 2022-08)")
    print(f"  daily peak {price.max():.2f} on {peak:%Y-%m-%d} (docs 699.4, 2022-08-26)")
    print(f"  recovery from {recovery_month(price):%Y-%m} (docs 2023-01)")
    print(f"  months above 130: {[f'{m:%Y-%m}' for m in monthly[monthly > 130].index]}")
    print(f"  uncovered demand (load - wind - solar) on price-peak day {uncovered[peak] / 1000:.0f} GWh, "
          f"rank {int((uncovered > uncovered[peak]).sum()) + 1} of {len(uncovered)}; "
          f"its Aug 2022 max is {uncovered.loc['2022-08'].idxmax():%Y-%m-%d}, "
          f"all-time max {uncovered.idxmax():%Y-%m-%d}")


if __name__ == "__main__":
    t = truths()
    print(json.dumps(t, indent=2))
    doc_checks()
    test = HERE / "test.json"
    if test.exists():
        bad = [i["id"] for i in json.loads(test.read_text())["items"]
               if i["kind"] != "claim" and i["truth"] != t[i["id"]]]
        print("\ntest.json differs:" if bad else "\ntest.json matches", *bad)
        sys.exit(1 if bad else 0)
