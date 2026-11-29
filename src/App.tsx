import React, { useEffect, useMemo, useState } from 'react';
import { Settings, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { playTap, speakText, unlockAudio } from './audio/soundEngine';
import { DiagnosticView } from './components/DiagnosticView';
import { FlowView } from './components/FlowView';
import { ScienceLabModal } from './components/ScienceLabModal';
import { SkillTreeCanvas } from './components/SkillTreeCanvas';
import { SKILL_MAP } from './engine/curriculum';
import { getEffectiveNow } from './engine/fireEngine';
import { pickNextBestSkill } from './engine/scheduler';
import { loadAppState, saveAppState } from './engine/storage';
import type { Domain, DomainFilter, LearnerProfile } from './engine/types';

type Screen =
  | { kind: 'tree' }
  | { kind: 'flow'; domainFilter: DomainFilter; focusSkillId: string | null }
  | { kind: 'diagnostic'; domain: Domain };

export const App: React.FC = () => {
  const [appState, setAppState] = useState(() => loadAppState());
  const [domain, setDomain] = useState<Domain>('reading');
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: 'tree' });
  const [showLab, setShowLab] = useState(false);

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

  const nowMs = getEffectiveNow(activeProfile);
  const recommendedSkillId = useMemo(
    () => pickNextBestSkill(activeProfile, domain, nowMs),
    [activeProfile, domain, nowMs]
  );

  const startFlow = (focusSkillId: string | null, filter: DomainFilter = domain) => {
    unlockAudio();
    playTap(activeProfile.soundEnabled);
    setScreen({ kind: 'flow', domainFilter: filter, focusSkillId });
  };

  if (screen.kind === 'flow') {
    return (
      <div className="app-root">
        <FlowView
          domainFilter={screen.domainFilter}
          initialFocusSkillId={screen.focusSkillId}
          profile={activeProfile}
          onUpdateProfile={updateActiveProfile}
          onExit={() => setScreen({ kind: 'tree' })}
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
          onCancel={() => setScreen({ kind: 'tree' })}
          onComplete={(updated) => {
            updateActiveProfile(updated);
            setScreen({ kind: 'tree' });
            setSelectedSkillId(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="app-root">
      {/* Ultra-minimal floating top bar */}
      <header className="top-bar">
        <button
          type="button"
          className="learner-pill"
          onClick={() => {
            unlockAudio();
            playTap(activeProfile.soundEnabled);
            setShowLab(true);
          }}
          aria-label="Pelaaja"
        >
          <span className="learner-avatar">{activeProfile.avatar}</span>
          <span className="star-bank">★ {activeProfile.totalStars}</span>
        </button>

        {/* Clean switcher: 123 | ABC | ✨ Mixed Flow */}
        <nav className="domain-switch" aria-label="Aihe">
          <button
            type="button"
            className={`domain-btn ${domain === 'math' ? 'active' : ''}`}
            onClick={() => {
              unlockAudio();
              playTap(activeProfile.soundEnabled);
              speakText('Matematiikka', activeProfile.voiceEnabled, 0.92);
              setDomain('math');
              setSelectedSkillId(null);
            }}
          >
            123
          </button>
          <button
            type="button"
            className={`domain-btn ${domain === 'reading' ? 'active' : ''}`}
            onClick={() => {
              unlockAudio();
              playTap(activeProfile.soundEnabled);
              speakText('Lukeminen', activeProfile.voiceEnabled, 0.92);
              setDomain('reading');
              setSelectedSkillId(null);
            }}
          >
            ABC
          </button>
          <button
            type="button"
            className="domain-btn mix-btn"
            title="Sekoita 123 + ABC"
            onClick={() => startFlow(null, 'all')}
          >
            <Sparkles size={17} />
          </button>
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className="btn-ghost icon-only"
            aria-label="Ääni"
            onClick={() => {
              unlockAudio();
              updateActiveProfile({
                ...activeProfile,
                soundEnabled: !activeProfile.soundEnabled,
                voiceEnabled: !activeProfile.soundEnabled,
              });
            }}
          >
            {activeProfile.soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button
            type="button"
            className="btn-ghost icon-only"
            aria-label="Aikuisten alue"
            onClick={() => {
              unlockAudio();
              playTap(activeProfile.soundEnabled);
              setShowLab(true);
            }}
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Open, Calm Constellation Skill Tree */}
      <SkillTreeCanvas
        domain={domain}
        profile={activeProfile}
        recommendedSkillId={recommendedSkillId}
        selectedSkillId={selectedSkillId}
        onSelectSkill={(id) => setSelectedSkillId(id === selectedSkillId ? null : id)}
        onStartSkill={(id) => startFlow(id, domain)}
        onStartDiagnostic={() => setScreen({ kind: 'diagnostic', domain })}
      />

      {showLab && (
        <ScienceLabModal
          profiles={appState.profiles}
          activeProfile={activeProfile}
          onSelectProfile={(id) => {
            setAppState((prev) => ({ ...prev, activeProfileId: id }));
            setSelectedSkillId(null);
          }}
          onAddProfile={(newP) => {
            setAppState((prev) => ({
              profiles: [...prev.profiles, newP],
              activeProfileId: newP.id,
            }));
          }}
          onUpdateProfile={updateActiveProfile}
          onQuickStartAdvanced={() => {
            setShowLab(false);
            startFlow(null, 'all');
          }}
          onStartSkill={(skillId) => {
            setShowLab(false);
            const node = SKILL_MAP[skillId];
            startFlow(skillId, node?.domain ?? domain);
          }}
          onClose={() => setShowLab(false)}
        />
      )}
    </div>
  );
};

export default App;
