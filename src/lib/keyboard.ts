/**
 * True when a key event comes from inside an open dialog (the ⌘K palette, a confirmation, …).
 * Page-level shortcuts skip these so they don't act behind the dialog.
 */
export function isInDialog(event: KeyboardEvent) {
  const target = event.target;
  return (
    target instanceof Element && target.closest('[role="dialog"], [role="alertdialog"]') !== null
  );
}
