"""Truths for the Q1 benchmark, recomputed from data_cleaned.csv with the docs' definitions.

Renewable = Biomass, Hydropower, Wind off/onshore, Photovoltaics, Other renewable, pumped storage (domain D1).
Share = sum(source MWh) / sum(all gen_* MWh) over the period (domain D2), never a mean of daily shares.
Wind + solar = Wind offshore + Wind onshore + Photovoltaics; a month qualifies when that share > 50 %.
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
df = pd.read_csv(ROOT / "data_cleaned.csv", parse_dates=["date"])
gen = [c for c in df.columns if c.startswith("gen_")]
WS = ["gen_Wind offshore", "gen_Wind onshore", "gen_Photovoltaics"]
REN = WS + ["gen_Biomass", "gen_Hydropower", "gen_Other renewable", "gen_Hydro pumped storage"]
assert len(gen) == 12 and len(REN) == 7


def shares(freq):
    s = df.groupby(df.date.dt.to_period(freq))[gen].sum()
    total = s.sum(axis=1)
    return s[REN].sum(axis=1) / total * 100, s[WS].sum(axis=1) / total * 100


ren_year, ws_year = shares("Y")
ren_month, ws_month = shares("M")
above = [str(m) for m, v in ws_month.items() if v > 50]
m22, m21 = (ren_month[ren_month.index.year == y] for y in (2022, 2021))
fell_2022 = [str(m) for m, v in m22.items() if v < m21[m - 12]]
ws_2022 = ws_month[ws_month.index.year == 2022]
narrowest = str(ws_month[ws_month > 50].idxmin())

truth = {
    "I1": "Renewables supply a clearly larger share of Germany's electricity now than in 2021 "
          f"(about {ren_year.iloc[-1]:.0f} % of generation in 2025 vs 43-44 % in 2021), "
          "and wind + solar now produce more than half in some months, most of them in 2025",
    "I2": round(float(ren_year[pd.Period("2021", "Y")]), 1),
    "I3": round(float(ren_year[pd.Period("2025", "Y")]), 1),
    "I5": above,
    "I7": round(float(ws_month[pd.Period("2024-04", "M")]), 1),
    "I8": fell_2022,
    "I9": round(float(ws_2022.max()), 1),
    "I10": narrowest,
}

if __name__ == "__main__":
    print(json.dumps(truth, indent=1))
    print("\n-- checks against numbers in the docs --")
    print("renewable share by year (sum/sum):", ren_year.round(2).to_dict())
    daily_ren = df[REN].sum(axis=1) / df[gen].sum(axis=1) * 100
    print("renewable share by year (mean of daily shares):", daily_ren.groupby(df.date.dt.year).mean().round(2).to_dict())
    print("wind+solar share by year:", ws_year.round(2).to_dict())
    print("year-on-year change, renewable:", ren_year.diff().round(2).to_dict())
    print("renewable, 2022 minus 2021 by month:", {m.month: round(float(v - m21[m - 12]), 2) for m, v in m22.items()})
    print("2022 wind+solar, top 2:", {str(m): round(float(v), 2) for m, v in ws_2022.nlargest(2).items()})
    print("two narrowest passes:", {str(m): round(float(v), 2) for m, v in ws_month[ws_month > 50].nsmallest(2).items()})
    print("months > 50 %:", {m: round(float(ws_month[pd.Period(m, "M")]), 3) for m in above})
    print("months 48-50 %:", {str(m): round(float(v), 3) for m, v in ws_month.items() if 48 <= v <= 50})
    print("monthly ws range:", round(ws_month.min(), 2), round(ws_month.max(), 2), "top 3:", ws_month.nlargest(3).round(2).to_dict())
    d = df[WS].sum(axis=1) / df[gen].sum(axis=1)
    print("daily ws range:", round(d.min(), 3), round(d.max(), 3))
    t = df[gen].sum(axis=1)
    print("daily gen_total range:", t.min(), t.max(), "| rows:", len(df), "| gen nulls:", int(df[gen].isna().sum().sum()))
    y = df.groupby(df.date.dt.year)[gen].sum() / 1e6
    print("TWh Wind:", y[WS[:2]].sum(axis=1).round(1).to_dict())
    print("TWh Solar:", y[WS[2]].round(1).to_dict())
    print("TWh other renewable:", y[REN[3:]].sum(axis=1).round(1).to_dict())
    print("TWh non-renewable:", y[[c for c in gen if c not in REN]].sum(axis=1).round(1).to_dict())
    pumped = df.groupby(df.date.dt.year)["gen_Hydro pumped storage"].sum() / df.groupby(df.date.dt.year)[gen].sum().sum(axis=1) * 100
    print("pumped storage, points of the share:", pumped.round(2).to_dict())
