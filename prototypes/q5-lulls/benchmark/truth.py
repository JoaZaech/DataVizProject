"""Recomputes every Q5 benchmark truth from data_cleaned.csv (definitions: docs/)."""
import json
from pathlib import Path

import pandas as pd

CSV = Path(__file__).resolve().parents[3] / "data_cleaned.csv"


def load():
    d = pd.read_csv(CSV, parse_dates=["date"])
    windpv = d["gen_Wind offshore"] + d["gen_Wind onshore"] + d["gen_Photovoltaics"]
    d["share"] = windpv / d["load_grid load"]           # data-abstraction D1
    d["low"] = d["share"] <= d["share"].quantile(0.10)  # data-abstraction D2
    conv = ["gen_Nuclear", "gen_Lignite", "gen_Hard coal", "gen_Fossil gas", "gen_Other conventional"]
    d["conv"] = d[conv].sum(axis=1) / 1000              # GWh/day
    d["imp"] = -d["flow_Net export"] / 1000             # GWh/day, + = net import
    d["price"] = d["price_Germany/Luxembourg"]          # EUR/MWh
    return d


def truths():
    d = load()
    low = d[d.low]
    year = low.groupby(low.date.dt.year)[["price", "conv", "imp"]].mean()
    worst = low.loc[low.price.idxmax()]
    runs = d[d.low].groupby((d.low != d.low.shift()).cumsum()[d.low])["date"].agg(["min", "max", "size"])
    longest = runs.sort_values("size", ascending=False)
    assert longest["size"].iloc[0] > longest["size"].iloc[1], "longest run is tied"
    longest = longest.iloc[0]
    a, b = year.loc[2021], year.loc[2025]
    return {
        "I1": (f"Not clearly better: price {a.price:.0f} -> {b.price:.0f} EUR/MWh (not lower); "
               f"conventional {a.conv:.0f} -> {b.conv:.0f} GWh/day, net imports {a.imp:.0f} -> {b.imp:.0f} GWh/day"),
        "I2": worst.date.strftime("%Y-%m-%d"),
        "I3": round(float(worst.price), 2),
        "I4": round(float(worst.conv), 1),
        "I5": round(float(worst.imp), 1),
        "I6": [longest["min"].strftime("%Y-%m-%d"), longest["max"].strftime("%Y-%m-%d")],
        "I7": round(float(a.price), 2),
        "I8": round(float(b.price), 2),
        "I9": round(float(b.conv - a.conv), 1),
        "I10": round(float(b.imp - a.imp), 1),
    }


def context():
    """Figures the docs state, for cross-checking; not items."""
    d = load()
    low = d[d.low]
    return {
        "threshold": round(float(d["share"].quantile(0.10)), 4),
        "low_days": int(len(low)),
        "low_days_by_year": low.groupby(low.date.dt.year).size().to_dict(),
        "low_means": low[["price", "conv", "imp"]].mean().round(1).to_dict(),
        "all_day_means": d[["price", "conv", "imp"]].mean().round(1).to_dict(),
        "low_means_by_year": low.groupby(low.date.dt.year)[["price", "conv", "imp"]].mean().round(1).to_dict("index"),
        "low_medians_by_year": low.groupby(low.date.dt.year)[["price", "conv", "imp"]].median().round(1).to_dict("index"),
        "longest_run_days": int((d.low.groupby((d.low != d.low.shift()).cumsum()).sum()).max()),
    }


if __name__ == "__main__":
    print(json.dumps({"truths": truths(), "context": context()}, indent=1))
