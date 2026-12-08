"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { recoveryCodesDismissed } from "../mfaSlice";

/** Recovery codes are shown exactly once; the user must confirm they saved them. */
export default function RecoveryCodesModal({ codes }: { codes: string[] }) {
  const dispatch = useAppDispatch();
  const [saved, setSaved] = useState(false);
  const text = codes.join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      dispatch(showToast("Recovery codes copied.", "success"));
    } catch {
      dispatch(showToast("Copy failed. Please download the codes instead.", "error"));
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([`Nida's Salon POS recovery codes\n\n${text}\n`], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "nidas-salon-recovery-codes.txt" });
    a.click();
    URL.revokeObjectURL(url);
  }

  const close = () => {
    if (!saved) return;
    dispatch(recoveryCodesDismissed());
    dispatch(showToast("Two-factor authentication is on.", "success"));
  };

  return (
    <Modal
      open
      onClose={close}
      title="Save your recovery codes"
      footer={
        <Button onClick={close} disabled={!saved}>
          Done
        </Button>
      }
    >
      <p className="text-sm text-stone-600">
        If you lose your phone, each of these codes lets you sign in once. They won&apos;t be shown again. Store them
        somewhere safe.
      </p>
      <ul className="my-4 grid grid-cols-2 gap-2 rounded-lg bg-stone-100 p-4 font-mono text-sm text-stone-900">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={copy}>
          Copy
        </Button>
        <Button variant="secondary" size="sm" onClick={download}>
          Download .txt
        </Button>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-stone-700">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-4" />
        I have saved these codes somewhere safe
      </label>
    </Modal>
  );
}
