import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/AlertDialog";
import React from "react";

export const ConfirmationDialog = AlertDialog;
export const ConfirmationDialogTrigger = AlertDialogTrigger;

export interface ConfirmationDialogContentProps {
  title: string;
  onConfirm: () => void;
  confirmText?: string;
  cancelText?: string;
  children: React.ReactNode;
}

export function ConfirmationDialogContent({
  title,
  onConfirm,
  confirmText = "Delete",
  cancelText = "Cancel",
  children,
}: ConfirmationDialogContentProps) {
  const confirmed = React.useRef(false);
  return (
    <AlertDialogContent
      className="max-h-[94dvh] overflow-y-auto"
      onCloseAutoFocus={(event) => {
        if (confirmed.current) {
          event.preventDefault();
          confirmed.current = false;
          onConfirm();
        }
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div className="text-sm wrap-anywhere text-muted-foreground">{children}</div>
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>{cancelText}</AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          onClick={() => {
            confirmed.current = true;
          }}
        >
          {confirmText}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
