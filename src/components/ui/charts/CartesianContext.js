import { createContext, useContext } from "react";

export const CartesianChartContext = createContext(null);

export function useCartesianChart() {
  const ctx = useContext(CartesianChartContext);
  if (!ctx)
    throw new Error(
      "Chart subcomponents must be used inside BarChart or AreaChart",
    );
  return ctx;
}
