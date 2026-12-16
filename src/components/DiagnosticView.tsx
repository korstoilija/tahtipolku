import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, SkipForward, Volume2 } from 'lucide-react';
import {
  playMasteryFanfare,
  playSuccess,
  playTap,
  speakText,
  stopSpeaking,
  unlockAudio,
} from '../audio/soundEngine';
import { generateChallenge } from '../challenges';
import {
  advanceDiagnostic,
  applyDiagnosticToProfile,
  startDiagnostic,
} from '../engine/scheduler';
import type { Challenge, DiagnosticState, Domain, LearnerProfile } from '../engine/types';
import { RuleMachineView, WordSpinnerView } from './manipulatives/CausalToys';
import {
  PhonemeStretchView,
  SentenceDecodeView,
  SyllableDrumView,
  SyllableSliceView,
} from './manipulatives/LiteracyToys';
import {
  ArrayBuilderView,
  BalanceScaleView,
  CompareView,
  CuisenaireBarView,
  DotSubitizeView,
  FractionBarView,
  NumberLineView,
  PlaceValueView,
  type SolveMeta,
  TenFrameView,
} from './manipulatives/MathManipulatives';
import { DivisionDealerView, SkipJumpView } from './manipulatives/MathToys';
import {
  ChoiceView,
  MorphemeSnapView,
  PhonicsBlendView,
  PhonicsBuildView,
} from './manipulatives/ReadingManipulatives';
import { WritingCanvasView } from './manipulatives/WritingCanvasView';

interface DiagnosticViewProps {
  domain: Domain;
  profile: LearnerProfile;
  onComplete: (updatedProfile: LearnerProfile) => void;
  onCancel: () => void;
}

export const DiagnosticView: React.FC<DiagnosticViewProps> = ({
  domain,
  profile,
  onComplete,
  onCancel,
}) => {
  const [diag, setDiag] = useState<DiagnosticState>(() => startDiagnostic(domain));
  const [challenge, setChallenge] = useState<Challenge | null>(() => {
    const init = startDiagnostic(domain);
    return init.currentSkillId ? generateChallenge(init.currentSkillId, 2) : null;
  });

  useEffect(() => {
    if (diag.currentSkillId) {
      const nextCh = generateChallenge(diag.currentSkillId, 2);
      setChallenge(nextCh);
      if (profile.voiceEnabled) {
        speakText(nextCh.spokenPrompt ?? nextCh.prompt, true, 0.9);
      }
    } else {
      setChallenge(null);
    }
    return () => stopSpeaking();
  }, [diag.currentSkillId]);

  const handleOutcome = (passedCleanly: boolean) => {
    stopSpeaking();
    if (passedCleanly) playSuccess(profile.soundEnabled);
    else playTap(profile.soundEnabled);
    const next = advanceDiagnostic(diag, passedCleanly, 7);
    setDiag(next);
    if (next.done) {
      playMasteryFanfare(profile.soundEnabled);
      speakText(
        'Valmis! Tähtikarttasi on nyt säädetty sinulle sopivaksi!',
        profile.voiceEnabled,
        0.9
      );
    }
  };

  const handleSolve = (meta: SolveMeta) => {
    // Only count as mastered in placement if solved cleanly on first try (zero guessing!)
    handleOutcome(meta.mistakes === 0);
  };

  if (diag.done) {
    return (
      <div className="quest-summary-screen">
        <div className="summary-card">
          <div className="summary-star-burst">🧭</div>
          <h2>Tähtikartta valmis!</h2>
          <p className="summary-sub">
            {diag.confirmedMastered.length} taitoa vahvistettu hallituiksi.
          </p>
          <button
            type="button"
            className="btn-check"
            onClick={() => {
              stopSpeaking();
              onComplete(applyDiagnosticToProfile(profile, diag));
            }}
            aria-label="Jatka"
          >
            <Check size={28} strokeWidth={3} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="quest-container">
      <header className="quest-header">
        <button
          type="button"
          className="btn-ghost icon-only"
          onClick={() => {
            stopSpeaking();
            onCancel();
          }}
          aria-label="Takaisin"
        >
          <ArrowLeft size={22} />
        </button>

        <div className="quest-dots">
          {Array.from({ length: 7 }, (_, i) => (
            <span
              key={i}
              className={`q-dot ${i < diag.history.length ? 'done' : i === diag.history.length ? 'current' : ''}`}
            />
          ))}
        </div>

        <div className="quest-voice-tools">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => handleOutcome(false)}
          >
            <SkipForward size={16} /> Ohita
          </button>

          {challenge && (
            <button
              type="button"
              className="btn-speak-orb"
              onClick={() => {
                unlockAudio();
                speakText(challenge.spokenPrompt ?? challenge.prompt, true, 0.88);
              }}
              aria-label="Kuuntele uudelleen"
            >
              <Volume2 size={22} />
            </button>
          )}
        </div>
      </header>

      {challenge && (
        <main className="quest-stage">
          <h2 className="quest-prompt">{challenge.prompt}</h2>

          <div className="manipulative-host">
            {challenge.kind === 'writing' && (
              <WritingCanvasView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                scaffoldLevel={1}
                locked={false}
                onComplete={(m) => handleOutcome(m === 0)}
              />
            )}
            {challenge.kind === 'cuisenaire' && (
              <CuisenaireBarView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'ten-frame' && (
              <TenFrameView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'dot-subitize' && (
              <DotSubitizeView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'compare' && (
              <CompareView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'number-line' && (
              <NumberLineView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'place-value' && (
              <PlaceValueView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'array-builder' && (
              <ArrayBuilderView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'fraction-bar' && (
              <FractionBarView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'balance-scale' && (
              <BalanceScaleView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'phonics-blend' && (
              <PhonicsBlendView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'phonics-build' && (
              <PhonicsBuildView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'morpheme-snap' && (
              <MorphemeSnapView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'phoneme-stretch' && (
              <PhonemeStretchView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'syllable-drum' && (
              <SyllableDrumView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'syllable-slice' && (
              <SyllableSliceView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'sentence-decode' && (
              <SentenceDecodeView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'division-dealer' && (
              <DivisionDealerView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'skip-jump' && (
              <SkipJumpView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                scaffoldLevel={1}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'word-spinner' && (
              <WordSpinnerView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'rule-machine' && (
              <RuleMachineView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
            {challenge.kind === 'choice' && (
              <ChoiceView
                challenge={challenge}
                soundEnabled={profile.soundEnabled}
                voiceEnabled={profile.voiceEnabled}
                locked={false}
                onSolve={handleSolve}
              />
            )}
          </div>
        </main>
      )}
    </div>
  );
};
