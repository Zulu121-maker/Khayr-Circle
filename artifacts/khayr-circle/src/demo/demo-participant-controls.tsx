import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { useDemoMode } from './demo-context';
import { errorMessage } from '../lib/member';

export function DemoParticipantControl({ path, action, label }: { path: string; action: string; label: string }) {
  const { isDemo } = useDemoMode();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!isDemo) return null;
  return <div className="kc-panel kc-panel-soft" style={{ marginTop: 12 }}>
    <p className="kc-label">Demo-only participant simulation</p>
    <p className="kc-help">Fictional participant action, not a reviewer decision. No real message or notification is sent.</p>
    <button type="button" className="kc-btn kc-btn-quiet" disabled={busy} onClick={async () => {
      setBusy(true); setError('');
      try {
        await customFetch(path, { method: 'POST', body: JSON.stringify({ action }) });
        await qc.invalidateQueries();
      } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    }}>{label}</button>
    {error && <p role="alert" className="kc-error-text">{error}</p>}
  </div>;
}
