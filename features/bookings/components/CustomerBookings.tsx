"use client";

import { useEffect } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { PlusIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchCustomerBookings, selectCustomerBookings, sortForView } from "../bookingsSlice";
import { newBookingForCustomerPath } from "../constants";
import BookingsTable from "./BookingsTable";

/** Booking history on the customer profile (exact phone match), latest appointment first. */
export default function CustomerBookings({ phone }: { phone: string }) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector(selectCustomerBookings(phone));
  const page = entry?.page ?? 1;

  useEffect(() => {
    dispatch(fetchCustomerBookings({ phone, page: 1 }));
  }, [phone, dispatch]);

  const total = entry?.pagination?.total_count;

  return (
    <Card>
      <CardHeader
        title="Bookings"
        description={total !== undefined ? `${total} ${total === 1 ? "booking" : "bookings"}` : undefined}
        action={
          <Link
            href={newBookingForCustomerPath(phone)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-sm font-medium text-white hover:bg-stone-800"
          >
            <PlusIcon />
            New booking
          </Link>
        }
      />
      {entry?.status === "failed" ? (
        <EmptyState
          title="Couldn't load bookings"
          description={entry.error?.message}
          action={
            <Button variant="secondary" onClick={() => dispatch(fetchCustomerBookings({ phone, page }))}>
              Try again
            </Button>
          }
        />
      ) : (
        <BookingsTable
          bookings={sortForView(entry?.items ?? [], "all")}
          loading={!entry || entry.status === "loading"}
          hideCustomer
          emptyTitle="No bookings yet"
          emptyDescription="This customer hasn't booked an appointment yet."
        />
      )}
      {entry?.pagination && entry.items.length > 0 && (
        <Pagination
          page={entry.pagination.page}
          limit={entry.pagination.limit}
          total={entry.pagination.total_count}
          totalPages={entry.pagination.total_pages}
          disabled={entry.status === "loading"}
          onPageChange={(p) => dispatch(fetchCustomerBookings({ phone, page: p }))}
        />
      )}
    </Card>
  );
}
