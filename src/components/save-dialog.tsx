import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from './button';
import { Dialog } from './dialog';
import { TextField } from './text-field';

interface SaveDialogProps {
  onCancel: () => void;
  /** Resolves to false if the calculation couldn't be saved. */
  onSave: (name: string) => Promise<boolean>;
}

/** Asks for a name before saving a calculation. Mount it to open it. */
export function SaveDialog({ onSave, onCancel }: SaveDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return; // a double tap must not save twice
    if (name.trim() === '') {
      setError(t('results.saveNameRequired'));
      return;
    }
    setSaving(true);
    if (!(await onSave(name.trim()))) {
      setError(t('results.saveFailed'));
      setSaving(false);
    }
  };

  return (
    <Dialog visible title={t('results.saveTitle')} onClose={onCancel}>
      <TextField
        label={t('results.saveName')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(undefined);
        }}
        placeholder={t('results.saveNamePlaceholder')}
        error={error}
        maxLength={80}
        autoFocus
        onSubmitEditing={submit}
      />
      <Button title={t('common.save')} loading={saving} onPress={submit} />
      <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} />
    </Dialog>
  );
}
