const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export const url = (path: string): string => BASE + path;

export const taskUrl = (id: string): string => url(`/tasks/${id}/`);

export const fmt = (v: number | string | null | undefined): string => {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "string") return v;
  if (Number.isInteger(v)) return v.toLocaleString("en-US");
  const a = Math.abs(v);
  return a >= 1000 ? v.toFixed(1) : a >= 1 ? v.toPrecision(6).replace(/\.?0+$/, "") : v.toPrecision(5);
};
