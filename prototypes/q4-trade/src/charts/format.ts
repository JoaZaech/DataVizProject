// TWh to one decimal; a balance carries its sign (shared-encoding "Formats").
const one = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const twh = (v: number) => one.format(Math.abs(v));
/** The sign follows the printed figure, so −0.04 reads 0.0 and not −0.0. */
export const signed = (v: number) => {
  const text = one.format(Math.abs(v));
  return `${text === "0.0" ? "" : v > 0 ? "+" : "−"}${text}`;
};
