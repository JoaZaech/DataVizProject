"""Recompute values the Q2 page claims, straight from data_cleaned.csv, and write numbers.json.

Definitions: docs/domain-situation.md, docs/data-abstraction.md (crisis_range, price_breakdown, import_value/demand_value,
D5 missing flows), docs/encoding/q2.md for the line's wording. `shown` is what the screen says in the named state.
Shares no code with the prototype or truth.py.

    python numbers.py
"""
import sys


def stand_in_for_stdlib():
    """This file's name shadows the stdlib `numbers` module for every script run from this folder (numpy imports it,
    so truth.py would break). Imported under that name, hand over the real module."""
    import importlib.util
    import sysconfig

    spec = importlib.util.spec_from_file_location("numbers", sysconfig.get_path("stdlib") + "/numbers.py")
    real = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(real)
    sys.modules["numbers"] = real


def main():
    import json
    from pathlib import Path

    here = Path(__file__).resolve().parent
    sys.path = [p for p in sys.path if Path(p or ".").resolve() != here]
    import pandas as pd

    df = pd.read_csv(here.parents[2] / "data_cleaned.csv", parse_dates=["date"]).set_index("date")
    price = df["price_Germany/Luxembourg"]
    demand = df["load_grid load"] / 1000  # GWh per day
    windsolar = df[["gen_Wind onshore", "gen_Wind offshore", "gen_Photovoltaics"]].sum(axis=1, min_count=3) / 1000
    nuclear = df["gen_Nuclear"] / 1000
    month = df.index.to_period("M")
    monthly = price.groupby(month).mean()

    def crisis(line, run=3):
        """Months above the line; a stretch ends after `run` months at or below it. The one with the dearest month."""
        stretches, below = [], run
        for m, v in monthly.items():
            if v > line:
                if below >= run:
                    stretches.append([m, m])
                stretches[-1][1], below = m, 0
            else:
                below += 1
        first, last = next(s for s in stretches if s[0] <= monthly.idxmax() <= s[1])
        return (month >= first) & (month <= last)

    # base: the days before the first month above the median daily price
    base = month < monthly[monthly > price.median()].index[0]
    gap = demand - windsolar - nuclear
    x = gap[base] - gap[base].groupby(month[base]).transform("mean")
    y = price[base] - price[base].groupby(month[base]).transform("mean")
    beta = (x * y).sum() / (x * x).sum()

    def unexplained(sel):
        d = lambda s: s[sel].mean() - s[base].mean()
        return d(price) - beta * (d(demand) - d(windsolar) - d(nuclear))

    def imports_from(country):
        return -df[f"flow_{country} (import)"] / 1000  # NaN stays NaN (D5: missing values are left out of aggregates)

    countries = [c[len("flow_"):-len(" (import)")] for c in df.columns if c.endswith(" (import)")]
    imports = sum(imports_from(c) for c in countries)

    at130, at200 = crisis(130), crisis(200)
    aug22, jun23 = month == pd.Period("2022-08"), month == pd.Period("2023-06")
    day = pd.Timestamp("2022-08-26")

    # (what, shown on the page, truth, tolerance)
    rows = [
        ("untouched: crisis average price, EUR/MWh", 224, price[at130].mean(), 0.5),
        ("untouched: days above the line", 360, (price[at130] > 130).sum(), 0.5),
        ("untouched: demand cost more than at the base price, EUR billion", 99,
         (demand[at130] * (price[at130] - price[base].mean())).sum() / 1e6, 0.5),
        ("line dragged to 200: share of days below, %", 87, (price < 200).mean() * 100, 0.5),
        ("line dragged to 200: days above the line", 210, (price[at200] > 200).sum(), 0.5),
        ("pointing at Aug 2022: 'Not explained by these', EUR/MWh", 404, unexplained(aug22), 0.5),
        # read off the drawn line (screenshot: axis 0 at y=341, 500 at y=159, top of the stroke at y=171)
        ("'Highest day in month' off: monthly-average line at Aug 2022 on the rescaled axis, EUR/MWh", 465,
         monthly[pd.Period("2022-08")], 8),
        ("Aug 2022 opened, pointing at 26 Aug: 'Demand x price', EUR M/day", 891, demand[day] * price[day] / 1000, 0.5),
        ("Aug 2022 opened: 'Imports cost', EUR M/day", 64, (imports * price)[aug22].mean() / 1000, 0.5),
        ("Jun 2023 opened: 'Most imports from France', GWh/day", 42, imports_from("France")[jun23].mean(), 0.5),
    ]
    out = []
    for what, shown, truth, tol in rows:
        out.append({"what": what, "shown": shown, "truth": round(float(truth), 2), "tolerance": tol})
        print(f"{'ok ' if abs(shown - truth) <= tol else 'OFF'} shown {shown:>5}  truth {float(truth):9.2f}  {what}")
    (here / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")

    # context for the report, not part of numbers.json
    jd = pd.Timestamp("2023-06-17")
    print("beta", round(beta, 4), "| base price", round(price[base].mean(), 2), "| base days", base.sum())
    print("crisis at 130:", month[at130][0], "to", month[at130][-1], "| at 200: average", round(price[at200].mean(), 2),
          "extra bn", round((demand[at200] * (price[at200] - price[base].mean())).sum() / 1e6, 2))
    print("line at 450: share below", round((price < 450).mean() * 100, 2), "| days above in Aug 2022", (price[aug22] > 450).sum())
    print("17 Jun 2023: France import", df.loc[jd, "flow_France (import)"], "| sum of the other ten",
          round(sum(imports_from(c)[jd] for c in countries if c != "France"), 1),
          "| France 15-19 Jun", imports_from("France")["2023-06-15":"2023-06-19"].round(1).tolist())
    print("Jun 2023 imports: missing day as France=0", round(sum(imports_from(c).fillna(0) for c in countries)[jun23].mean(), 2),
          "| missing day left out", round(imports[jun23].mean(), 2))
    for d, m in [("2022-08-26", "2022-08"), ("2023-06-17", "2023-06")]:
        print(d, "nuclear minus month mean, GWh", round(nuclear[d] - nuclear[month == pd.Period(m)].mean(), 3))


if __name__ == "numbers":
    stand_in_for_stdlib()
elif __name__ == "__main__":
    main()
