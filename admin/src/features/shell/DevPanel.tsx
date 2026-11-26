import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { t } from '../../i18n';
import { mockConfig, setMockMode, type MockMode } from '../../data/mock';
import { SelectField } from '../../components/ui/fields';
import { notSession } from '../../lib/queries';

/** Development-only switch to force failures / offline in the mock layer (spec §0.6). */
export function DevPanel() {
  const client = useQueryClient();
  const [mode, setMode] = useState<MockMode>(mockConfig.mode);
  return (
    <div data-dev-panel className="fixed bottom-4 end-4 z-50 w-popoverWidth rounded-card border-2 border-dashed border-warning bg-surface p-3">
      <SelectField
        label={t('dev.title')}
        value={mode}
        onChange={(value) => {
          const next = value as MockMode;
          setMockMode(next);
          setMode(next);
          void client.invalidateQueries(notSession);
        }}
        options={[
          { value: 'normal', label: t('dev.normal') },
          { value: 'fail', label: t('dev.fail') },
          { value: 'offline', label: t('dev.offline') },
        ]}
      />
    </div>
  );
}
