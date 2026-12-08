"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import IconButton from "@/components/ui/IconButton";
import { PencilIcon, TrashIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { formatDate } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  customerPageChanged,
  customerSearchChanged,
  fetchCustomers,
  selectCustomersList,
  selectCustomersQuery,
} from "../customersSlice";
import type { Customer } from "../types";
import CustomerFormModal from "./CustomerFormModal";
import DeleteCustomerDialog from "./DeleteCustomerDialog";
import { customerPath } from "./paths";

type Dialog = { type: "create" } | { type: "edit"; customer: Customer } | { type: "delete"; customer: Customer } | null;

export default function CustomersPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const query = useAppSelector(selectCustomersQuery);
  const list = useAppSelector(selectCustomersList);

  const [input, setInput] = useState(query.term);
  const debounced = useDebouncedValue(input, 300);
  const [dialog, setDialog] = useState<Dialog>(null);

  useEffect(() => {
    if (debounced !== query.term) dispatch(customerSearchChanged(debounced));
  }, [debounced, query.term, dispatch]);

  useEffect(() => {
    dispatch(fetchCustomers());
  }, [query.page, query.limit, query.term, list.version, dispatch]);

  const columns: Column<Customer>[] = [
    { key: "name", header: "Name", render: (c) => <span className="font-medium text-stone-900">{c.name}</span> },
    { key: "phone", header: "Phone", render: (c) => <span className="tabular-nums">{c.phone_number}</span> },
    {
      key: "notes",
      header: "Notes",
      className: "hidden md:table-cell max-w-xs",
      render: (c) =>
        c.notes ? (
          <span className="block truncate text-stone-600" title={c.notes}>
            {c.notes}
          </span>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    {
      key: "created",
      header: "Added",
      className: "hidden sm:table-cell whitespace-nowrap",
      render: (c) => <span className="text-stone-600">{formatDate(c.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-28",
      render: (c) => (
        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <IconButton
            label={`Edit ${c.name}`}
            icon={<PencilIcon />}
            onClick={() => setDialog({ type: "edit", customer: c })}
          />
          <IconButton
            label={`Delete ${c.name}`}
            tone="danger"
            icon={<TrashIcon />}
            onClick={() => setDialog({ type: "delete", customer: c })}
          />
        </div>
      ),
    },
  ];

  const searching = query.term.trim().length > 0;
  const total = list.pagination?.total;

  return (
    <>
      <PageHeader
        title="Customers"
        description={total !== undefined ? `${total} ${total === 1 ? "customer" : "customers"}` : "Your client list."}
        actions={<Button onClick={() => setDialog({ type: "create" })}>Add customer</Button>}
      />

      <Card>
        <div className="border-b border-stone-200 p-4">
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search by name or phone…"
            aria-label="Search customers"
            maxLength={100}
            className="h-10 w-full max-w-sm rounded-lg border border-stone-300 bg-white px-3 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
          />
        </div>

        {list.status === "failed" ? (
          <EmptyState
            title="Couldn't load customers"
            description={list.error?.message}
            action={
              <Button variant="secondary" onClick={() => dispatch(fetchCustomers())}>
                Try again
              </Button>
            }
          />
        ) : list.status === "succeeded" && list.items.length === 0 ? (
          searching ? (
            <EmptyState title="No matching customers" description={`Nothing matches “${query.term.trim()}”.`} />
          ) : (
            <EmptyState
              title="No customers yet"
              description="Add your first customer to start taking bookings and orders."
              action={<Button onClick={() => setDialog({ type: "create" })}>Add customer</Button>}
            />
          )
        ) : (
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(c) => c.phone_number}
            loading={list.status === "loading" || list.status === "idle"}
            onRowClick={(c) => router.push(customerPath(c.phone_number))}
            // Fill the viewport below the header, search bar and pagination; the table body scrolls.
            maxHeight="max(18rem, calc(100dvh - 21rem))"
          />
        )}

        {list.pagination && list.items.length > 0 && (
          <Pagination
            page={list.pagination.page}
            limit={list.pagination.limit}
            total={list.pagination.total}
            totalPages={list.pagination.total_pages}
            disabled={list.status === "loading"}
            onPageChange={(p) => dispatch(customerPageChanged(p))}
          />
        )}
      </Card>

      {dialog?.type === "create" && <CustomerFormModal onClose={() => setDialog(null)} />}
      {dialog?.type === "edit" && <CustomerFormModal customer={dialog.customer} onClose={() => setDialog(null)} />}
      {dialog?.type === "delete" && <DeleteCustomerDialog customer={dialog.customer} onClose={() => setDialog(null)} />}
    </>
  );
}
