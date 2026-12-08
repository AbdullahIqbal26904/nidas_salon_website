"use client";

import { Card } from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import { addDays, fromLocalInputValue, relativeTime, toLocalInputValue } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { bookingBookedAtChanged, bookingServiceAtChanged, selectBookingDraft } from "../../bookingDraftSlice";

/** Keeps the picked time, moves the date (or uses a sensible default time). */
function withDay(current: string, day: Date) {
  const time = fromLocalInputValue(current);
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), time?.getHours() ?? 12, time?.getMinutes() ?? 0);
  return toLocalInputValue(d);
}

export default function AppointmentCard({ errors }: { errors: { service?: string; booked?: string } }) {
  const dispatch = useAppDispatch();
  const { serviceAt, bookedAt } = useAppSelector(selectBookingDraft);
  const now = new Date();
  const picked = fromLocalInputValue(serviceAt);

  const quickDays = [
    { label: "Today", day: now },
    { label: "Tomorrow", day: addDays(now, 1) },
    { label: "In a week", day: addDays(now, 7) },
  ];

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="w-60">
          <Input
            label="Appointment"
            type="datetime-local"
            value={serviceAt}
            min={toLocalInputValue(now)}
            onChange={(e) => dispatch(bookingServiceAtChanged(e.target.value))}
            error={errors.service}
            hint={picked && !errors.service ? relativeTime(picked) : undefined}
          />
        </div>
        <div className="flex flex-wrap gap-1.5 pt-7">
          {quickDays.map((q) => {
            const active = !!picked && picked.toDateString() === q.day.toDateString();
            return (
              <button
                key={q.label}
                type="button"
                onClick={() => dispatch(bookingServiceAtChanged(withDay(serviceAt, q.day)))}
                className={cn(
                  "h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                  active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-stone-400",
                )}
              >
                {q.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-stone-100 pt-3 text-sm">
        {bookedAt === null ? (
          <p className="text-stone-600">
            Advance received <span className="font-medium text-stone-900">now</span>
            <button
              type="button"
              onClick={() => dispatch(bookingBookedAtChanged(toLocalInputValue(new Date())))}
              className="ml-2 text-xs font-medium text-stone-500 underline underline-offset-2 hover:text-stone-900"
            >
              Change
            </button>
          </p>
        ) : (
          <>
            <label htmlFor="booked-at" className="text-stone-600">
              Advance received
            </label>
            <input
              id="booked-at"
              type="datetime-local"
              value={bookedAt}
              max={toLocalInputValue(now)}
              onChange={(e) => dispatch(bookingBookedAtChanged(e.target.value))}
              aria-invalid={!!errors.booked}
              className={cn(
                "h-8 rounded-md border bg-white px-2 text-sm focus:outline-none",
                errors.booked ? "border-red-500" : "border-stone-300 focus:border-stone-500",
              )}
            />
            <button
              type="button"
              onClick={() => dispatch(bookingBookedAtChanged(null))}
              className="text-xs font-medium text-stone-500 hover:text-stone-900"
            >
              Use now
            </button>
            {errors.booked && <p className="w-full text-right text-xs text-red-600">{errors.booked}</p>}
          </>
        )}
      </div>
    </Card>
  );
}
