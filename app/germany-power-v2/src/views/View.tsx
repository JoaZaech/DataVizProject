// The chart pages by name, for the frame and for the pinned board.
import type { Data } from "../data";
import { LowDays } from "./LowDays";
import { Nuclear } from "./Nuclear";
import { Prices } from "./Prices";
import { Renewables } from "./Renewables";
import { Trade } from "./Trade";

export function View({ tab, data }: { tab: string; data: Data }) {
  if (tab === "renewables") return <Renewables data={data.renewables} />;
  if (tab === "prices") return <Prices data={data.prices} />;
  if (tab === "nuclear") return <Nuclear data={data.nuclear} />;
  if (tab === "trade") return <Trade data={data.trade} />;
  if (tab === "lulls") return <LowDays data={data.lulls} />;
  return null;
}
