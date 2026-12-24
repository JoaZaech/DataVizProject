"""Q4 benchmark truths, recomputed from data_cleaned.csv with the docs' definitions."""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
d = pd.read_csv(ROOT / "data_cleaned.csv", parse_dates=["date"])
d["year"] = d.date.dt.year
d["ym"] = d.date.dt.strftime("%Y-%m")
d["cal"] = d.date.dt.month
NET = "flow_Net export"  # + = export; the 2023-06-17 null is skipped by sum/mean (data D5)
COUNTRIES = [c[5:-9] for c in d.columns if c.endswith(" (export)")]
SOURCES = {  # data card, made_total
    "wind": ["gen_Wind offshore", "gen_Wind onshore"],
    "solar": ["gen_Photovoltaics"],
    "water and biomass": ["gen_Hydropower", "gen_Biomass", "gen_Hydro pumped storage", "gen_Other renewable"],
    "nuclear": ["gen_Nuclear"],
    "coal": ["gen_Lignite", "gen_Hard coal"],
    "gas": ["gen_Fossil gas"],
    "other conventional": ["gen_Other conventional"],
}
RUN = ("2025-04", "2025-09")  # the run of months the T4c items ask about


def trade(x):
    """TWh per neighbour, gross (ranked, task D1) and net."""
    buy = pd.Series({c: -x[f"flow_{c} (import)"].sum() / 1e6 for c in COUNTRIES})
    sell = pd.Series({c: x[f"flow_{c} (export)"].sum() / 1e6 for c in COUNTRIES})
    return pd.DataFrame({"buy": buy, "sell": sell, "net": sell - buy})


def table(x):
    """Per day, GWh and EUR/MWh."""
    t = pd.DataFrame({k: x[v].sum(axis=1) / 1e3 for k, v in SOURCES.items()})
    t["made"] = t[list(SOURCES)].sum(axis=1)
    t["used"] = x["load_grid load"] / 1e3
    t["net"] = x[NET] / 1e3
    t["price"] = x["price_Germany/Luxembourg"]
    return t


def importing_vs_before(first, last):
    """Data card: mean day of the chosen months that imported, against the 2021-2022
    mean of each of those days' calendar month."""
    chosen = d[d.ym.between(first, last)]
    monthly = chosen.groupby("ym")[NET].sum()
    imp = monthly[monthly < 0].index
    days = chosen[chosen.ym.isin(imp)] if len(imp) else chosen
    base = d[d.year.isin([2021, 2022])]
    bm = table(base).groupby(base.cal).mean()
    return table(days).mean(), bm.loc[days.cal].mean(), monthly / 1e6


yearly = d.groupby("year")[NET].sum() / 1e6
flip = int(yearly[yearly < 0].index.min())
t25 = trade(d[d.year == 2025])
tall = trade(d)
now, before, monthly = importing_vs_before(*RUN)
diff = now - before
nov_now, nov_before, nov_net = importing_vs_before("2024-11", "2024-11")
feb_now, feb_before, feb_net = importing_vs_before("2025-02", "2025-02")
assert nov_net.iloc[0] < 0 and feb_net.iloc[0] < 0  # both are importing months
buy24 = trade(d[d.year == 2024]).buy.sort_values(ascending=False)

top = lambda t, col, n=4: list(t[col].sort_values(ascending=False).index[:n])

truths = {
    "I1": f"Germany has turned from a net electricity exporter into a net importer (since {flip}): "
          "it now buys more from its neighbours than it sells to them",
    "I2": str(flip),
    "I3": round(float(-yearly[2025]), 1),
    "I4": buy24.index[2],
    "I5": top(t25, "sell"),
    "I6": round(float(-t25.net["France"]), 1),
    "I7": round(float(nov_now.gas - nov_before.gas)),
    "I8": round(float(diff["used"])),
    "I9": round(float(feb_now.price - feb_before.price)),
    "I10": monthly.idxmin(),
}

if __name__ == "__main__":
    print(json.dumps(truths, indent=1, ensure_ascii=False))
    print("\nnet balance by year, TWh (+ export):\n", yearly.round(2).to_string())
    print("\n2025 trade, TWh:\n", t25.sort_values("buy", ascending=False).round(2).to_string())
    print("\n2021-2025 trade, TWh:\n", tall.sort_values("buy", ascending=False).round(2).to_string())
    print(f"\n{RUN}: importing days vs 2021-2022\n",
          pd.DataFrame({"now": now, "before": before, "diff": diff}).round(1).to_string())
    print("\nmonthly net in run, TWh:\n", monthly.round(2).to_string())
    print("\n2024 gross imports, TWh:\n", buy24.head(5).round(2).to_string())
    for name, a, b in (("2024-11", nov_now, nov_before), ("2025-02", feb_now, feb_before)):
        print(f"\n{name} vs same month 2021-2022\n",
              pd.DataFrame({"now": a, "before": b, "diff": a - b}).round(1).to_string())

    # cross-checks of other figures the docs state
    print("\nimport days:", int((d[NET] < 0).sum()), "(docs: 959)")
    cols = [f"flow_{c} ({k})" for c in COUNTRIES for k in ("export", "import")]
    ok = d[NET].notna()
    print("days where per-country sum is within 1 MWh of net:",
          round(float(((d.loc[ok, cols].sum(axis=1) - d.loc[ok, NET]).abs() < 1).mean() * 100), 1), "% (docs: 99.3)")
    n2, _, _ = importing_vs_before("2023-04", "2023-10")
    print("Apr-Oct 2023 used-made / net imports, GWh/day:",
          round(float(n2.used - n2.made)), "/", round(float(-n2.net)), "(docs: 73 / 97)")

    f = table(d)
    f["imports"] = -f.net
    f["residual after wind+solar"] = f.used - f.wind - f.solar
    f["price gap"] = d["price_Germany/Luxembourg"] - d["price_∅ DE/LU neighbours"]
    names = ["residual after wind+solar", "wind", "coal", "gas", "price gap", "used", "solar", "nuclear"]

    def link(mask):
        x = f.loc[mask, names + ["imports"]]
        x = x - x.groupby(d.loc[mask, "ym"]).transform("mean")
        return x.corr()["imports"].drop("imports")

    print("\nfactor_link, all days (docs: .82 -.81 ~.5 .58 .56 .17 -.08 .03):\n", link(d.year > 0).round(2).to_string())
    per = pd.DataFrame({y: link(d.year == y) for y in range(2021, 2026)})
    print("per year (docs: wind -.78..-.87, price gap .47...70):\n",
          per.loc[["wind", "price gap"]].round(2).to_string())
