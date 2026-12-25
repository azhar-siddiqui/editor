import { IconRestore } from "@tabler/icons-react";
import { useId, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useUserSettings } from "@/hooks/use-user-settings";

import { LargeButton, RibbonGroup, RibbonRow } from "./ribbon-controls";
import { DEFAULT_VIEW, useDocumentSettings } from "./use-document-settings";

/** The user's own preferences. Nothing here changes the document. */
export function SettingsTab() {
  const tooltipsId = useId();
  const tooltipsEnabled = useUserSettings((s) => s.tooltipsEnabled);
  const set = useUserSettings((s) => s.set);
  const resetUserSettings = useUserSettings((s) => s.reset);
  const setView = useDocumentSettings((s) => s.set);
  const [resetOpen, setResetOpen] = useState(false);

  const reset = () => {
    resetUserSettings();
    setView(DEFAULT_VIEW);
    setResetOpen(false);
    toast.add({ title: "Settings reset", type: "success" });
  };

  return (
    <>
      <RibbonGroup label="Help">
        <Field orientation="horizontal" className="w-72 px-2">
          <FieldContent>
            <FieldLabel htmlFor={tooltipsId}>Show tooltips</FieldLabel>
            <FieldDescription className="text-xs">
              Names and shortcuts when you point at a button
            </FieldDescription>
          </FieldContent>
          <Switch
            id={tooltipsId}
            checked={tooltipsEnabled}
            onCheckedChange={(checked) => set({ tooltipsEnabled: checked })}
          />
        </Field>
      </RibbonGroup>
      <RibbonGroup label="Reset">
        <RibbonRow>
          <LargeButton
            label="Reset settings"
            icon={IconRestore}
            tooltip="Go back to the default settings"
            onClick={() => setResetOpen(true)}
          />
        </RibbonRow>
      </RibbonGroup>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset settings?</AlertDialogTitle>
            <AlertDialogDescription>
              Tooltips turn off, zoom returns to 100%, and the properties panel and status bar are
              shown. Your document, page setup and appearance stay as they are.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={reset}>
              Reset settings
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
