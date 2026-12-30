import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, type TextInput } from 'react-native';

import type { SavedCalculation } from '@/core/types';
import { formatDateTime } from '@/utils/format';
import { Button } from './button';
import { Dialog } from './dialog';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

interface SaveDialogProps {
  /** The saved version of this calculation, which can be updated. `null` if there is none. */
  previous: SavedCalculation | null;
  onCancel: () => void;
  /** An update keeps the name. Resolves to false if the calculation couldn't be saved. */
  onSave: (name: string, isUpdate: boolean) => Promise<boolean>;
}

/**
 * Asks for a name before saving a calculation. If it is already in the history, first asks whether
 * to update it there. Mount it to open it.
 */
export function SaveDialog({ previous, onSave, onCancel }: SaveDialogProps) {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(previous !== null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const field = useRef<TextInput>(null);

  // Android ignores a request for the keyboard until the new window has the focus.
  const focusOnAndroid = () => {
    if (Platform.OS === 'android') setTimeout(() => field.current?.focus(), 150);
  };

  const save = async (newName: string, isUpdate: boolean) => {
    if (saving) return; // a double tap must not save twice
    setSaving(true);
    if (!(await onSave(newName, isUpdate))) {
      setError(t('results.saveFailed'));
      setSaving(false);
    }
  };
  const submitName = () => {
    if (name.trim() === '') setError(t('results.saveNameRequired'));
    else save(name.trim(), false);
  };

  return (
    <Dialog
      visible
      title={t('results.saveTitle')}
      onClose={onCancel}
      onShow={focusOnAndroid}>
      {previous && choosing ? (
        <>
          <ThemedText themeColor="textSecondary">
            {t('results.alreadySaved', {
              name: previous.name,
              date: formatDateTime(previous.savedAt),
            })}
          </ThemedText>
          {error ? (
            <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
              {error}
            </ThemedText>
          ) : null}
          <Button
            title={t('results.update')}
            loading={saving}
            onPress={() => save(previous.name, true)}
          />
          <Button
            title={t('results.saveAsNew')}
            variant="secondary"
            disabled={saving}
            onPress={() => {
              setError(undefined);
              setChoosing(false);
            }}
          />
        </>
      ) : (
        <>
          <TextField
            ref={field}
            label={t('results.saveName')}
            value={name}
            onChangeText={(text) => {
              setName(text);
              setError(undefined);
            }}
            hint={t('results.saveNameHint')}
            error={error}
            maxLength={80}
            autoFocus={Platform.OS !== 'android' || previous !== null}
            onSubmitEditing={submitName}
          />
          <Button title={t('common.save')} loading={saving} onPress={submitName} />
        </>
      )}
      <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} />
    </Dialog>
  );
}
