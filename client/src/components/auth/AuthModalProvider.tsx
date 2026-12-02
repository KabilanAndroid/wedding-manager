import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AuthModalContext } from '../../context/AuthModalContext';
import type { AuthMode } from '../../context/AuthModalContext';
import { AuthModal } from './AuthModal';

export function AuthModalProvider({ children }: { children: ReactNode }) {
  // The Firebase reset email links back to our site with ?mode=resetPassword&oobCode=… → open "Set new password"
  const [mode, setMode] = useState<AuthMode | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'resetPassword' && params.get('oobCode') ? 'reset' : null;
  });

  const value = useMemo(() => ({ open: setMode, close: () => setMode(null) }), []);

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      {mode && <AuthModal mode={mode} onModeChange={setMode} onClose={value.close} />}
    </AuthModalContext.Provider>
  );
}
