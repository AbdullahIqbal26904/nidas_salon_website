"use client";

import { useCallback, useState } from "react";
import { toApiError } from "@/lib/api/errors";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";

const REVOKE_AFTER_MS = 60_000;

/** Prints a PDF blob through a hidden iframe (no popup blockers, stays on the page). */
function printBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  iframe.src = url;
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Some browsers block printing a PDF inside a frame: fall back to the PDF viewer.
      window.open(url, "_blank", "noopener");
    }
  };
  document.body.appendChild(iframe);
  setTimeout(() => {
    iframe.remove();
    URL.revokeObjectURL(url);
  }, REVOKE_AFTER_MS);
}

/**
 * Print / view actions for an authenticated PDF endpoint (order and booking
 * receipts). The PDF needs the auth header, so it is fetched as a blob instead
 * of linked directly; JSON errors inside the blob are parsed by the API client.
 */
export function usePdfReceipt(fetchPdf: (id: string) => Promise<Blob>) {
  const dispatch = useAppDispatch();
  const [busyId, setBusyId] = useState<string | null>(null);

  const print = useCallback(
    async (id: string) => {
      setBusyId(id);
      try {
        printBlob(await fetchPdf(id));
      } catch (e) {
        dispatch(showToast(toApiError(e).message, "error"));
      } finally {
        setBusyId(null);
      }
    },
    [dispatch, fetchPdf],
  );

  const view = useCallback(
    async (id: string) => {
      // Open the tab synchronously (inside the click) so popup blockers allow it.
      const tab = window.open("", "_blank");
      setBusyId(id);
      try {
        const url = URL.createObjectURL(await fetchPdf(id));
        if (tab) tab.location.href = url;
        else window.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
      } catch (e) {
        tab?.close();
        dispatch(showToast(toApiError(e).message, "error"));
      } finally {
        setBusyId(null);
      }
    },
    [dispatch, fetchPdf],
  );

  return { print, view, busyId };
}
