import { page } from "../../kit/kit";
import { loadRows } from "./data.ts";
import { SOURCES, buildDays, changes, levelDomain, monthly, windowMeans } from "./model/q3.ts";
import { drawChange } from "./charts/change.ts";
import { drawCourse, type Course } from "./charts/course.ts";
import { bands } from "./charts/layout.ts";
import "./q3.css";

const days = buildDays(loadRows());
const bars = changes(days);
const months = monthly(days);
const means = windowMeans(days);
// Rows in the bars' order; each course panel's span sets the height of its row in both columns.
const courses: Course[] = bars.map(({ id }) => ({ id, domain: levelDomain(id, months, means) }));
if (courses.length !== SOURCES.length) throw new Error("q3: a source has no row");
const rowsFor = (height: number) => bands(courses.map((c) => c.domain[1] - c.domain[0]), height).rows;

const ui = page({
  title: "Supply around the nuclear exit",
  unit: "GWh/day",
  panels: [
    { id: "change", title: "Change: year before/after 15 Apr 2023" },
    { id: "course", title: "Monthly average", unit: "GWh/day" },
  ],
  layout: { areas: ["change course"], columns: "minmax(0, 1.1fr) minmax(0, 1fr)", rows: "minmax(0, 1fr)" },
  note: "Source: SMARD",
  draw(_, panels) {
    drawChange(panels.change, bars, rowsFor(panels.change.height), ui);
    drawCourse(panels.course, courses, months, means, rowsFor(panels.course.height), ui);
  },
});
