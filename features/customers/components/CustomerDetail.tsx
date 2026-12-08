"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { PencilIcon, TrashIcon } from "@/components/ui/icons";
import CustomerBookings from "@/features/bookings/components/CustomerBookings";
import CustomerOrders from "@/features/orders/components/CustomerOrders";
import Spinner from "@/components/ui/Spinner";
import { formatDate } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchCustomer, selectCustomerEntry } from "../customersSlice";
import CustomerFormModal from "./CustomerFormModal";
import DeleteCustomerDialog from "./DeleteCustomerDialog";
import { CUSTOMERS_PATH, customerPath } from "./paths";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm text-stone-900">{children}</dd>
    </div>
  );
}

export default function CustomerDetail({ phone }: { phone: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const entry = useAppSelector(selectCustomerEntry(phone));
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);

  useEffect(() => {
    dispatch(fetchCustomer(phone));
  }, [phone, dispatch]);

  const back = (
    <Link href={CUSTOMERS_PATH} className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-900">
      ← Customers
    </Link>
  );

  const customer = entry?.data;

  if (!customer) {
    if (entry?.status === "failed") {
      const notFound = entry.error?.status === 404 || entry.error?.status === 400;
      return (
        <>
          {back}
          <Card>
            <EmptyState
              title={notFound ? "Customer not found" : "Couldn't load this customer"}
              description={notFound ? `No customer has the phone number ${phone}.` : entry.error?.message}
              action={
                notFound ? (
                  <Link href={CUSTOMERS_PATH} className="text-sm font-medium text-stone-900 underline underline-offset-4">
                    Back to customers
                  </Link>
                ) : (
                  <Button variant="secondary" onClick={() => dispatch(fetchCustomer(phone))}>
                    Try again
                  </Button>
                )
              }
            />
          </Card>
        </>
      );
    }
    return (
      <div className="flex justify-center py-20 text-stone-400">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      {back}
      <PageHeader
        title={customer.name}
        description={`Customer since ${formatDate(customer.created_at)}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              <PencilIcon />
              Edit
            </Button>
            <Button variant="dangerOutline" onClick={() => setDialog("delete")}>
              <TrashIcon />
              Delete
            </Button>
          </>
        }
      />

      <Card className="max-w-3xl p-5">
        <dl className="grid gap-5 sm:grid-cols-2">
          <Field label="Phone">
            <span className="tabular-nums">{customer.phone_number}</span>
          </Field>
          <Field label="Added">{formatDate(customer.created_at)}</Field>
          <div className="sm:col-span-2">
            <Field label="Notes">
              {customer.notes ? (
                <span className="whitespace-pre-wrap">{customer.notes}</span>
              ) : (
                <span className="text-stone-400">No notes</span>
              )}
            </Field>
          </div>
        </dl>
      </Card>

      <div className="mt-6 space-y-6">
        <CustomerBookings phone={customer.phone_number} />
        <CustomerOrders phone={customer.phone_number} />
      </div>

      {dialog === "edit" && (
        <CustomerFormModal
          customer={customer}
          onClose={() => setDialog(null)}
          onSaved={(updated, previousPhone) => {
            // The old URL 404s after a phone change.
            if (previousPhone && updated.phone_number !== previousPhone) router.replace(customerPath(updated.phone_number));
          }}
        />
      )}
      {dialog === "delete" && (
        <DeleteCustomerDialog customer={customer} onClose={() => setDialog(null)} onDeleted={() => router.replace(CUSTOMERS_PATH)} />
      )}
    </>
  );
}
