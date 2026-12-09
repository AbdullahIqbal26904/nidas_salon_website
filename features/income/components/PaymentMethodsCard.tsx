import { Card, CardHeader } from "@/components/ui/Card";
import { formatMoney, paymentBreakdown } from "../incomeUtils";
import type { OrderIncomeRow } from "../types";

/** How completed-order income was paid. Orders only: bookings carry no payment method. */
export default function PaymentMethodsCard({ orders }: { orders: OrderIncomeRow[] }) {
  const rows = paymentBreakdown(orders);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);

  return (
    <Card>
      <CardHeader title="Order payments" description="Completed orders by payment method" />
      <ul className="space-y-4 p-5">
        {rows.map((r) => {
          const share = total > 0 ? r.amount / total : 0;
          return (
            <li key={r.value}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-stone-800">{r.label}</span>
                <span className="tabular-nums text-stone-900">{formatMoney(r.amount)}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full bg-stone-700" style={{ width: `${share * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-stone-500 tabular-nums">
                {r.count} {r.count === 1 ? "order" : "orders"} · {Math.round(share * 100)}%
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
