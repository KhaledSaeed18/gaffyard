// Allowed: the script in <head> reads this cookie before the first paint.
export const store = (mode: string) => {
  document.cookie = `gy-mode=${mode}`;
};
export const read = () => document.cookie;
