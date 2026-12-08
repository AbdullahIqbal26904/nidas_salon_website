"use client";

import { useEffect } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { PlusIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { newOrderForCustomerPath } from "../constants";
import { fetchCustomerOrders, selectCustomerOrders } from "../ordersSlice";
import OrdersTable from "./OrdersTable";

/** Order history on the customer profile (exact phone match). */
export default function CustomerOrders({ phone }: { phone: string }) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector(selectCustomerOrders(phone));
  const page = entry?.page ?? 1;

  // Always fresh when the profile opens (sales happen on other pages).
  useEffect(() => {
    dispatch(fetchCustomerOrders({ phone, page: 1 }));
  }, [phone, dispatch]);

  const total = entry?.pagination?.total_count;

  return (
    <Card>
      <CardHeader
        title="Orders"
        description={total !== undefined ? `${total} ${total === 1 ? "order" : "orders"}` : undefined}
        action={
          <Link
            href={newOrderForCustomerPath(phone)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-sm font-medium text-white hover:bg-stone-800"
          >
            <PlusIcon />
            New order
          </Link>
        }
      />
      {entry?.status === "failed" ? (
        <EmptyState
          title="Couldn't load orders"
          description={entry.error?.message}
          action={
            <Button variant="secondary" onClick={() => dispatch(fetchCustomerOrders({ phone, page }))}>
              Try again
            </Button>
          }
        />
      ) : (
        <OrdersTable
          orders={entry?.items ?? []}
          loading={!entry || entry.status === "loading"}
          hideCustomer
          emptyTitle="No orders yet"
          emptyDescription="This customer hasn't bought anything yet."
        />
      )}
      {entry?.pagination && entry.items.length > 0 && (
        <Pagination
          page={entry.pagination.page}
          limit={entry.pagination.limit}
          total={entry.pagination.total_count}
          totalPages={entry.pagination.total_pages}
          disabled={entry.status === "loading"}
          onPageChange={(p) => dispatch(fetchCustomerOrders({ phone, page: p }))}
        />
      )}
    </Card>
  );
}
