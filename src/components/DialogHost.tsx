import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import { ConfirmDialog } from './ConfirmDialog';

type Dialog = {
  title: string;
  body?: string;
  // Asks before something that cannot be undone. Without it, the dialog is a message with only OK.
  confirm?: string;
  onConfirm?: () => void;
  // Also runs for the Android back button.
  onCancel?: () => void;
};

let show: ((dialog: Dialog) => void) | undefined;

// A refused save is reported after its form has closed, so dialogs live in the root layout.
export function showDialog(dialog: Dialog) {
  show?.(dialog);
}

// shortcut: Android draws this above an open sheet, iOS does not. Show it inside the sheet when the app ships on iOS.
export function DialogHost() {
  // One at a time, because a replaced question would never get its answer.
  const [queue, setQueue] = useState<Dialog[]>([]);
  const answered = useRef<Dialog>(undefined);

  useEffect(() => {
    show = (dialog) => {
      Keyboard.dismiss();
      // A copy, so the same message can be shown twice.
      setQueue((waiting) => [...waiting, { ...dialog }]);
    };
    return () => {
      show = undefined;
    };
  }, []);

  const [dialog] = queue;
  if (!dialog) return null;

  function answer(action?: () => void) {
    // A second tap can arrive before the dialog is gone.
    if (answered.current === dialog) return;
    answered.current = dialog;
    setQueue((waiting) => waiting.slice(1));
    action?.();
  }

  return (
    <ConfirmDialog
      danger
      open
      title={dialog.title}
      confirm={dialog.confirm}
      onConfirm={() => answer(dialog.onConfirm)}
      onCancel={() => answer(dialog.onCancel)}
    >
      {dialog.body}
    </ConfirmDialog>
  );
}
