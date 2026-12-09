"use client";

import ReportRangeFilter from "@/components/ui/ReportRangeFilter";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { incomeRangeChanged } from "../incomeSlice";

export default function IncomeFilterBar() {
  const dispatch = useAppDispatch();
  const { range, status, fieldErrors } = useAppSelector((s) => s.income);
  return (
    <ReportRangeFilter
      value={range}
      onChange={(r) => dispatch(incomeRangeChanged(r))}
      loading={status === "loading"}
      errors={fieldErrors}
      largeRangeNote="Long ranges include every record and can take a while to load."
    />
  );
}
