// Hand-set approximations; refresh when a non-USD posting sits near the floor.
export const FX_SET_ON = "2026-11-06";
export const FX_TO_USD: Record<string, number> = {
  USD: 1,
  CAD: 0.72,
  EUR: 1.08,
  GBP: 1.27,
};

/** The currency pay is posted in for each home country Fenix knows. */
export const HOME_CURRENCY: Record<string, string> = {
  CA: "CAD",
  US: "USD",
  GB: "GBP",
  ...Object.fromEntries(["AT", "BE", "DE", "ES", "FI", "FR", "GR", "IE", "IT", "LU", "NL", "PT"].map((c) => [c, "EUR"])),
};
