"""Recompute values claimed by pages/1.html from data_cleaned.csv and write numbers.json."""
import sys

# This file has the same name as a stdlib module that numpy imports. With this folder on sys.path (running
# truth.py, or this script) `import numbers` would find it, so hand that import on to the real module.
if __name__ == "numbers":
    import importlib.util, sysconfig
    _spec = importlib.util.spec_from_file_location("numbers", sysconfig.get_path("stdlib") + "/numbers.py")
    sys.modules["numbers"] = _real = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(_real)
else:
    sys.path.pop(0)

    import json
    from pathlib import Path
    import pandas as pd

    here = Path(__file__).resolve().parent
    d = pd.read_csv(here.parents[2] / "data_cleaned.csv", parse_dates=["date"])
    share = d[["gen_Wind offshore", "gen_Wind onshore", "gen_Photovoltaics"]].sum(axis=1) / d["load_grid load"]
    p10 = share.quantile(0.10)
    conv = d[["gen_Nuclear", "gen_Lignite", "gen_Hard coal", "gen_Fossil gas", "gen_Other conventional"]].sum(axis=1)
    d = d.assign(share=share * 100, conv=conv / 1000, imp=-d["flow_Net export"] / 1000,
                 price=d["price_Germany/Luxembourg"], year=d.date.dt.year,
                 half=(d.date.dt.month > 6).astype(int) + 1)
    low = d[share <= p10].copy()
    low["ep"] = (low.date.diff().dt.days != 1).cumsum()
    ep = low.groupby("ep").agg(start=("date", "first"), end=("date", "last"), days=("date", "size"),
                               peak=("price", "max"), conv=("conv", "mean"), imp=("imp", "mean"), year=("year", "first"))
    top = ep.sort_values("peak", ascending=False).groupby("year").head(2)

    hy = low.groupby(["year", "half"]).price.agg(["mean", "size"])
    yr = low.groupby("year")[["conv", "imp"]].mean()
    day = low.set_index("date")
    dec12 = day.loc["2024-12-12"]
    e21 = ep[ep.start == "2021-12-20"].iloc[0]
    e22 = ep[ep.start == "2022-12-08"].iloc[0]

    def row(what, shown, truth, tol):
        return {"what": what, "shown": shown, "truth": round(float(truth), 3), "tolerance": tol}

    numbers = [
        row("highest-dot label, 19 Aug 2022, EUR/MWh", 515, low.price.max(), 0.5),
        row("half-year average label, low days Jul-Dec 2021, EUR/MWh", 220, hy.loc[(2021, 2), "mean"], 0.5),
        row("year average label, 2024 conventional, GWh/day", 798, yr.loc[2024, "conv"], 0.5),
        row("year average label, 2025 net imports, GWh/day", 189, yr.loc[2025, "imp"], 0.5),
        row("after hover dot: tooltip 12 Dec 2024 net imports, GWh/day", 319, dec12.imp, 0.5),
        row("after hover dot: tooltip 12 Dec 2024 wind+solar % of grid load", 3.4, dec12.share, 0.05),
        row("after hover average segment: Days, low days Jan-Jun 2024", 8, hy.loc[(2024, 1), "size"], 0),
        row("after hover title: low-day cut-off, % of grid load", 18.9, p10 * 100, 0.05),
        row("after hover 8-17 Dec 2022 row: days lit in the price panel", 10, e22.days, 0),
        row("after click 20-22 Dec 2021 row: highest lit dot read off price axis, EUR/MWh", 432, e21.peak, 5),
    ]
    (here / "numbers.json").write_text(json.dumps(numbers, indent=1) + "\n")
    for n in numbers:
        print("OK " if abs(n["shown"] - n["truth"]) <= n["tolerance"] else "BAD", n)

    # cross-checks of every other printed figure
    print("\nlow days", len(low), "episodes", len(ep), "cut", p10, "flow_missing among low", int(low.flow_missing.sum()))
    print(hy.round(2))
    print(yr.assign(together=low.assign(t=low.conv + low.imp).groupby("year").t.mean()).round(2))
    print(top.round(2).to_string(index=False))
    print(dec12[["price", "conv", "imp", "share"]].to_dict())
    print("2022 H1 days", hy.loc[(2022, 1), "size"], "2 Jan 2021", day.loc["2021-01-02", ["price", "conv", "imp", "share"]].to_dict())
