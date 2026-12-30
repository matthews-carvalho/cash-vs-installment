import { useTranslation } from 'react-i18next';

import { Button } from './button';
import { Dialog } from './dialog';
import { ThemedText } from './themed-text';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before deleting something. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog visible={visible} title={title} onClose={onCancel}>
      <ThemedText themeColor="textSecondary">{message}</ThemedText>
      <Button title={confirmLabel} variant="danger" onPress={onConfirm} />
      <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} />
    </Dialog>
  );
}
