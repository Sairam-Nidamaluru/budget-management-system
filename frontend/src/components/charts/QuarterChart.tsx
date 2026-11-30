
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import Panel from "../common/Panel";
import { formatCurrency } from "../../utils/formatCurrency";

interface QuarterData {
  quarter: string;
  budget: number;
}

interface QuarterChartProps {
  data: QuarterData[];
  title?: string;
  subtitle?: string;
}

export default function QuarterChart({
  data,
  title = "Quarterly Budget Allocation",
  subtitle = "Budget distribution across financial quarters",
}: QuarterChartProps) {
  return (
    <Panel title={title} subtitle={subtitle}>
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart
            data={data}
            margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis dataKey="quarter" />

            <YAxis
              tickFormatter={(value) =>
                `₹${Number(value) / 100000}L`
              }
            />

            <Tooltip
              formatter={(value) =>
                formatCurrency(Number(value))
              }
            />

            <Bar
              dataKey="budget"
              fill="#6558d3"
              radius={[6, 6, 0, 0]}
              name="Budget"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
