"""Q3 test truths, recomputed from the raw data with the docs' definitions.
Run: /opt/anaconda3/bin/python truth.py  (prints JSON: item id -> truth, then checks).
Definitions: before = up to and incl. 2023-04-15, after = from 2023-04-16; change =
after daily mean - before daily mean, GWh/day; coal = lignite + hard coal; renewables
include pumped storage; net imports = -flow_Net export (the null day is skipped)."""
import json
from pathlib import Path

import pandas as pd

d = pd.read_csv(Path(__file__).resolve().parents[3] / "data_cleaned.csv",
                parse_dates=["date"]).set_index("date")
before, after = d[:"2023-04-15"], d["2023-04-16":]

REN = ["Biomass", "Hydropower", "Wind offshore", "Wind onshore", "Photovoltaics",
       "Other renewable", "Hydro pumped storage"]


def change(series):
    return (series[after.index].mean() - series[before.index].mean()) / 1000


nuclear = change(d["gen_Nuclear"])
coal = change(d["gen_Lignite"] + d["gen_Hard coal"])
ren = change(d[["gen_" + s for s in REN]].sum(axis=1))
gas = change(d["gen_Fossil gas"])
imports = change(-d["flow_Net export"])

sources = pd.Series({c[4:]: change(d[c]) for c in d if c.startswith("gen_")})
countries = pd.Series({
    c[5:-9]: change(-(d[c] + d[c.replace("(export)", "(import)")]))
    for c in d if c.startswith("flow_") and c.endswith("(export)")})
monthly = (-d["flow_Net export"]).resample("MS").mean()["2023-05":]  # April 2023 straddles the exit
renewable_change = sources[REN]

# the glance claim holds only if these directions hold
assert coal < 0 < ren < imports and gas < ren

TRUTH = {
    "I1": "Coal did not replace nuclear: coal generation fell after April 2023; net imports "
          "rose the most and renewables rose too (concurrent changes, not proven cause).",
    "I3": round(coal, 1),
    "I4": round(ren, 1),
    "I5": round(imports, 1),
    "I6": round(gas, 1),
    "I8": list(countries.nlargest(3).index),
    "I9": [monthly.idxmax().strftime("%Y-%m"), monthly.idxmax().strftime("%B %Y")],
    "I10": [m.strftime("%Y-%m") for m in monthly[monthly < 0].index],
    "I11": list(renewable_change[renewable_change < 0].index),
}

if __name__ == "__main__":
    print(json.dumps(TRUTH, indent=1))
    print("days before/after:", len(before), len(after))
    print("days with zero nuclear:", int((d["gen_Nuclear"] == 0).sum()))
    # numbers printed in the docs (MWh/day)
    for name, got, doc in [("nuclear", nuclear, -125714), ("coal", coal, -162407),
                           ("gas", gas, 8218), ("renewables", ren, 75921),
                           ("net imports", imports, 129865)]:
        print(f"{name}: {got * 1000:,.0f} vs doc {doc:,} ->",
              "ok" if abs(got * 1000 - doc) <= 1 else "CONTRADICTION")
    print("\nby source:\n", sources.sort_values().round(2).to_string())
    print("\nnet imports by country:\n", countries.sort_values().round(2).to_string())
    print("\nnet imports by month, GWh/day:\n", monthly.div(1000).round(1).to_string())
    print("\ntop months:\n", monthly.nlargest(3).round(1).div(1000).to_string())
    # sensitivity: 12 months each side of the exit instead of the whole record
    y0, y1 = slice("2022-04-16", "2023-04-15"), slice("2023-04-16", "2024-04-15")
    print("\n12 months either side (GWh/day):")
    for name, s in [("nuclear", d["gen_Nuclear"]),
                    ("coal", d["gen_Lignite"] + d["gen_Hard coal"]),
                    ("renewables", d[["gen_" + s for s in REN]].sum(axis=1)),
                    ("gas", d["gen_Fossil gas"]), ("net imports", -d["flow_Net export"])]:
        print(f"  {name}: {(s[y1].mean() - s[y0].mean()) / 1000:+.1f}")
    print("load change:", round(change(d["load_grid load"]), 1))
