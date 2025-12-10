export const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function formatINR(value: number) {
  return currencyFormatter.format(value);
}

export function trendColor(value: number) {
  if (value === 0) return "text-slate-200";
  return value > 0 ? "text-emerald-300" : "text-rose-300";
}
