import React, { useEffect, useState } from 'react';
import { playTap, unlockAudio } from './audio/soundEngine';
import { AdultDashboardView } from './components/AdultDashboardView';
import { ChildHomeView } from './components/ChildHomeView';
import { DiagnosticView } from './components/DiagnosticView';
import { FlowView } from './components/FlowView';
import { ParentGateModal } from './components/ParentGateModal';
import { SKILL_MAP } from './engine/curriculum';
import { loadAppState, saveAppState } from './engine/storage';
import type { Domain, DomainFilter, LearnerProfile } from './engine/types';

type Screen =
  | { kind: 'child-home' }
  | {
      kind: 'flow';
      domainFilter: DomainFilter;
      focusSkillId: string | null;
      returnTo: 'child' | 'adult';
    }
  | { kind: 'adult' }
  | { kind: 'diagnostic'; domain: Domain; returnTo: 'child' | 'adult' };

export const App: React.FC = () => {
  const [appState, setAppState] = useState(() => loadAppState());
  const [domain, setDomain] = useState<Domain>('reading');
  const [screen, setScreen] = useState<Screen>({ kind: 'child-home' });
  const [showParentGate, setShowParentGate] = useState(false);

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  const activeProfile =
    appState.profiles.find((p) => p.id === appState.activeProfileId) ?? appState.profiles[0];

  const updateActiveProfile = (updated: LearnerProfile) => {
    setAppState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
    }));
  };

  const startFlow = (
    focusSkillId: string | null,
    filter: DomainFilter = domain,
    returnTo: 'child' | 'adult' = 'child'
  ) => {
    unlockAudio();
    playTap(activeProfile.soundEnabled);
    setScreen({ kind: 'flow', domainFilter: filter, focusSkillId, returnTo });
  };

  if (screen.kind === 'flow') {
    return (
      <div className="app-root">
        <FlowView
          domainFilter={screen.domainFilter}
          initialFocusSkillId={screen.focusSkillId}
          profile={activeProfile}
          onUpdateProfile={updateActiveProfile}
          onExit={() =>
            setScreen(screen.returnTo === 'adult' ? { kind: 'adult' } : { kind: 'child-home' })
          }
        />
      </div>
    );
  }

  if (screen.kind === 'diagnostic') {
    return (
      <div className="app-root">
        <DiagnosticView
          domain={screen.domain}
          profile={activeProfile}
          onCancel={() =>
            setScreen(screen.returnTo === 'adult' ? { kind: 'adult' } : { kind: 'child-home' })
          }
          onComplete={(updated) => {
            updateActiveProfile(updated);
            setScreen(screen.returnTo === 'adult' ? { kind: 'adult' } : { kind: 'child-home' });
          }}
        />
      </div>
    );
  }

  if (screen.kind === 'adult') {
    return (
      <div className="app-root">
        <AdultDashboardView
          profiles={appState.profiles}
          activeProfile={activeProfile}
          domain={domain}
          onChangeDomain={setDomain}
          onSelectProfile={(id) => {
            setAppState((prev) => ({ ...prev, activeProfileId: id }));
          }}
          onAddProfile={(newP) => {
            setAppState((prev) => ({
              profiles: [...prev.profiles, newP],
              activeProfileId: newP.id,
            }));
          }}
          onUpdateProfile={updateActiveProfile}
          onStartSkill={(skillId) => {
            const node = SKILL_MAP[skillId];
            startFlow(skillId, node?.domain ?? domain, 'adult');
          }}
          onStartDiagnostic={(diagDomain) =>
            setScreen({ kind: 'diagnostic', domain: diagDomain, returnTo: 'adult' })
          }
          onExitToChild={() => setScreen({ kind: 'child-home' })}
        />
      </div>
    );
  }

  return (
    <div className="app-root">
      <ChildHomeView
        domain={domain}
        profile={activeProfile}
        onChangeDomain={setDomain}
        onStartSkill={(skillId, filter) => startFlow(skillId, filter ?? domain, 'child')}
        onStartMixedFlow={() => startFlow(null, 'all', 'child')}
        onUpdateProfile={updateActiveProfile}
        onOpenParentGate={() => setShowParentGate(true)}
      />

      {showParentGate && (
        <ParentGateModal
          requireMathLock={Boolean(activeProfile.parentGateMathLock)}
          soundEnabled={activeProfile.soundEnabled}
          onUnlock={() => {
            setShowParentGate(false);
            setScreen({ kind: 'adult' });
          }}
          onClose={() => setShowParentGate(false)}
        />
      )}
    </div>
  );
};

export default App;
