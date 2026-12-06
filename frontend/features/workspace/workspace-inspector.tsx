"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import styles from "./workspace.module.css";

export function WorkspaceInspector({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.inspectorDialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className={styles.modalHeader}>
        <h2 id={id}>{title}</h2>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label={"Close " + title}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className={styles.modalBody}>{children}</div>
    </dialog>
  );
}
