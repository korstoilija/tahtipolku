import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lightbulb, Sparkles, Volume2 } from 'lucide-react';
import {
  playComboSuccess,
  playMasteryFanfare,
  playSuccess,
  playTap,
  PRAISE_PHRASES,
  prefetchSpeech,
  randomFinnishPraise,
  speakSequence,
  speakText,
  stopSpeaking,
  unlockAudio,
} from '../audio/soundEngine';
import { generateChallenge, getChallengeTargetKey } from '../challenges';
import { SKILL_MAP } from '../engine/curriculum';
import { recordAttempt } from '../engine/fireEngine';
import { type FlowContext, pickNextFlowItem } from '../engine/flowEngine';
import type {
  Challenge,
  DomainFilter,
  LearnerProfile,
  Modality,
  QuestItem,
} from '../engine/types';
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
import { StarlightParticles } from './manipulatives/StarlightParticles';
import { WritingCanvasView } from './manipulatives/WritingCanvasView';

const CHALLENGE_DIAL_OPTIONS: ReadonlyArray<{
  value: -1 | 0 | 1;
  icon: string;
  label: string;
  cls: string;
}> = [
  { value: -1, icon: '🌱', label: 'Helpompi', cls: 'bias-easy' },
  { value: 0, icon: '⭐', label: 'Sopiva', cls: 'bias-auto' },
  { value: 1, icon: '🔥', label: 'Vaikeampi', cls: 'bias-hard' },
];

interface FlowViewProps {
  domainFilter: DomainFilter;
  initialFocusSkillId: string | null;
  profile: LearnerProfile;
  onUpdateProfile: (profile: LearnerProfile) => void;
  onExit: () => void;
}

function collectChallengeAudio(ch: Challenge): Array<string | undefined> {
  const list: Array<string | undefined> = [
    ch.spokenPrompt ?? ch.prompt,
    ch.explanation,
    ch.hint,
  ];
  if (ch.kind === 'choice') {
    list.push(ch.audioWord);
    for (const c of ch.choices) list.push(c.speakText);
  } else if (ch.kind === 'phonics-blend') {
    for (const tile of ch.tiles) list.push(tile.phonemeSpeak);
    list.push(ch.targetWord);
    for (const c of ch.choices) list.push(c.word);
  } else if (ch.kind === 'phonics-build') {
    list.push(ch.speakWord, ch.targetWord);
    for (const tile of ch.bankTiles) list.push(tile.phonemeSpeak);
  } else if (ch.kind === 'writing') {
    list.push(ch.speakAudio, ch.contextWord, ch.targetWord?.toLowerCase());
  } else if (ch.kind === 'morpheme-snap') {
    list.push(ch.resultingWord);
  } else if (ch.kind === 'phoneme-stretch') {
    list.push(ch.targetWord, ...Object.keys(ch.wordMeanings));
  } else if (ch.kind === 'syllable-drum' || ch.kind === 'syllable-slice') {
    list.push(ch.word, ...ch.syllables);
  } else if (ch.kind === 'sentence-decode') {
    list.push(ch.fullSentence, ...ch.words.map((w) => w.toLowerCase()));
  } else if (ch.kind === 'word-spinner') {
    list.push(ch.targetWord, ...Object.keys(ch.wordMeanings));
  } else if (ch.kind === 'rule-machine') {
    list.push(ch.spokenPrompt, ch.hint, ch.explanation);
  }
  return list;
}

/**
 * Zero-Extra-Click Continuous Adaptive Flow:
 * - No "✓ Check" buttons, no "→ Continue" tax, no artificial 6-question stop screens!
 * - Smoothly glides from task to task (0.85s sparkle on solve), dynamically varying
 *   modalities (Recognize -> Freehand Write -> Slide-Blend -> Drag-Build -> Cuisenaire)
 * - Fast-tracks skills she already knows and seamlessly unlocks & enters the next star!
 */
export const FlowView: React.FC<FlowViewProps> = ({
  domainFilter,
  initialFocusSkillId,
  profile,
  onUpdateProfile,
  onExit,
}) => {
  const [flowCtx, setFlowCtx] = useState<FlowContext>(() => ({
    domainFilter,
    focusSkillId: initialFocusSkillId,
    stepIndex: 0,
    recentSkillIds: [],
    recentModalities: [],
    pendingRemediationSkillId: null,
    consecutiveCleanSolves: 0,
    challengeBias: profile.challengeBias ?? 0,
    recentCleanFlags: [],
  }));

  const [currentItem, setCurrentItem] = useState<QuestItem>(() => {
    const first = pickNextFlowItem(profile, {
      domainFilter,
      focusSkillId: initialFocusSkillId,
      stepIndex: 0,
      recentSkillIds: [],
      recentModalities: [],
      pendingRemediationSkillId: null,
      consecutiveCleanSolves: 0,
      challengeBias: profile.challengeBias ?? 0,
      recentCleanFlags: [],
    });
    return first.item;
  });

  const [challenge, setChallenge] = useState<Challenge>(() =>
    generateChallenge(
      currentItem.skillId,
      currentItem.difficulty,
      currentItem.preferredModality
    )
  );

  const [usedHint, setUsedHint] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [burstMastery, setBurstMastery] = useState(false);
  const [celebrationBanner, setCelebrationBanner] = useState<{
    text: string;
    isMastery: boolean;
  } | null>(null);

  const itemStartTimeRef = useRef<number>(Date.now());
  const advanceTimersRef = useRef<number[]>([]);
  const recentKeysRef = useRef<string[]>([getChallengeTargetKey(challenge)]);
  const profileRef = useRef<LearnerProfile>(profile);
  profileRef.current = profile;

  const clearAdvanceTimers = () => {
    for (const t of advanceTimersRef.current) window.clearTimeout(t);
    advanceTimersRef.current = [];
  };

  const currentSkill = SKILL_MAP[currentItem.skillId];
  const currentMasteryPct = Math.round(
    (profile.skills[currentItem.skillId]?.mastery ?? 0) * 100
  );
  const isStretch = currentItem.role === 'stretch' || currentItem.difficulty === 3;
  const activeBias: -1 | 0 | 1 = profile.challengeBias ?? 0;

  const handleSelectChallengeBias = (nextBias: -1 | 0 | 1) => {
    unlockAudio();
    playTap(profileRef.current.soundEnabled);
    if (nextBias === activeBias && !transitioning) return;

    clearAdvanceTimers();
    stopSpeaking();

    const updatedProfile: LearnerProfile = {
      ...profileRef.current,
      challengeBias: nextBias,
    };
    profileRef.current = updatedProfile;
    onUpdateProfile(updatedProfile);

    const nextCtxBase: FlowContext = {
      ...flowCtx,
      stepIndex: flowCtx.stepIndex + 1,
      pendingRemediationSkillId: null,
      challengeBias: nextBias,
      recentCleanFlags: flowCtx.recentCleanFlags ?? [],
    };

    const picked = pickNextFlowItem(updatedProfile, nextCtxBase);
    const nextChallenge = generateChallenge(
      picked.item.skillId,
      picked.item.difficulty,
      picked.item.preferredModality,
      {
        avoidKeys: new Set(recentKeysRef.current),
        confusionContrast: picked.item.confusionContrast,
      }
    );
    recentKeysRef.current = [
      ...recentKeysRef.current,
      getChallengeTargetKey(nextChallenge),
    ].slice(-6);

    setTransitioning(false);
    setUsedHint(false);
    setCelebrationBanner(null);
    setFlowCtx({
      ...nextCtxBase,
      focusSkillId: picked.nextFocusSkillId,
    });
    setCurrentItem(picked.item);
    setChallenge(nextChallenge);
  };

  useEffect(() => {
    itemStartTimeRef.current = Date.now();
    setUsedHint(false);
    setTransitioning(false);
    setCelebrationBanner(null);

    let active = true;
    if (profileRef.current.voiceEnabled) {
      const toSpeak = challenge.spokenPrompt ?? challenge.prompt;
      speakText(toSpeak, true, 0.9, () => {
        if (active) {
          itemStartTimeRef.current = Date.now();
        }
      });
      prefetchSpeech([...collectChallengeAudio(challenge), ...PRAISE_PHRASES], true);
    }

    return () => {
      active = false;
      stopSpeaking();
      clearAdvanceTimers();
    };
  }, [challenge.id]);

  const handleSolve = (meta: SolveMeta) => {
    if (transitioning) return;
    unlockAudio();
    setTransitioning(true);

    const responseMs = Math.max(300, Date.now() - itemStartTimeRef.current);
    const modality: Modality =
      challenge.modality ??
      (challenge.kind === 'writing'
        ? 'write'
        : challenge.kind === 'phonics-blend'
          ? 'blend'
          : challenge.kind === 'phonics-build' || challenge.kind === 'cuisenaire'
            ? 'build'
            : 'recognize');

    const result = recordAttempt(profileRef.current, currentItem.skillId, {
      correct: true,
      responseMs,
      scaffoldLevel: currentItem.scaffoldLevel,
      usedHint,
      mistakesBeforeSolve: meta.mistakes,
      modality,
      confusion: meta.confusion,
    });

    onUpdateProfile(result.profile);

    // Pre-pick next micro-task right away & warm its Finnish MP3s during celebration!
    // Increment clean streak & update Edge-of-Chaos criticality sliding window (last 6 solves)
    const wasCleanSolve = meta.mistakes === 0 && !usedHint;
    const nextConsecutiveCleanSolves = wasCleanSolve
      ? (flowCtx.consecutiveCleanSolves ?? 0) + 1
      : 0;
    const nextRecentCleanFlags = [
      ...(flowCtx.recentCleanFlags ?? []),
      wasCleanSolve,
    ].slice(-6);

    const nextCtxBase: FlowContext = {
      domainFilter: flowCtx.domainFilter,
      focusSkillId: flowCtx.focusSkillId,
      stepIndex: flowCtx.stepIndex + 1,
      recentSkillIds: [...flowCtx.recentSkillIds, currentItem.skillId].slice(-6),
      recentModalities: [...flowCtx.recentModalities, modality].slice(-6),
      pendingRemediationSkillId: result.weakestPrereqForRemediation,
      consecutiveCleanSolves: nextConsecutiveCleanSolves,
      challengeBias: result.profile.challengeBias ?? 0,
      recentCleanFlags: nextRecentCleanFlags,
    };

    const picked = pickNextFlowItem(result.profile, nextCtxBase);
    const nextChallenge = generateChallenge(
      picked.item.skillId,
      picked.item.difficulty,
      picked.item.preferredModality,
      {
        avoidKeys: new Set(recentKeysRef.current),
        confusionContrast: picked.item.confusionContrast,
      }
    );
    recentKeysRef.current = [
      ...recentKeysRef.current,
      getChallengeTargetKey(nextChallenge),
    ].slice(-6);

    if (result.profile.voiceEnabled) {
      prefetchSpeech(collectChallengeAudio(nextChallenge), true);
    }

    // Speech-synced smooth auto-advance: waits for both min visual settle AND spoken feedback end!
    const minDelayMs = result.newlyMastered ? 1200 : 660;
    const maxDelayMs = result.newlyMastered ? 3800 : 2800;
    let minElapsed = false;
    let speechEnded = !result.profile.voiceEnabled;
    let advanced = false;

    const commitNext = () => {
      if (advanced) return;
      advanced = true;
      clearAdvanceTimers();
      setFlowCtx({
        ...nextCtxBase,
        focusSkillId: picked.nextFocusSkillId,
        pendingRemediationSkillId: null,
      });
      setCurrentItem(picked.item);
      setChallenge(nextChallenge);
    };

    const maybeAdvance = () => {
      if (minElapsed && speechEnded) {
        const t = window.setTimeout(commitNext, 130);
        advanceTimersRef.current.push(t);
      }
    };

    const onSpeechDone = () => {
      speechEnded = true;
      maybeAdvance();
    };

    setBurstMastery(result.newlyMastered);
    setBurstKey((k) => k + 1);

    const praise = randomFinnishPraise();
    if (result.newlyMastered) {
      playMasteryFanfare(result.profile.soundEnabled);
      speakSequence([praise, 'Opit uuden tähden!'], result.profile.voiceEnabled, onSpeechDone);
      setCelebrationBanner({
        text: `★ ${currentSkill?.title ?? 'Uusi tähti'}!`,
        isMastery: true,
      });
    } else if (meta.mistakes === 0 && !result.wasSpamGuess) {
      playComboSuccess(result.profile.soundEnabled, nextConsecutiveCleanSolves);
      speakText(praise, result.profile.voiceEnabled, 0.94, onSpeechDone);
      setCelebrationBanner({ text: praise, isMastery: false });
    } else {
      // Solved after error-correction: gentle encouraging confirmation without fanfare inflation
      playSuccess(result.profile.soundEnabled);
      speakText(challenge.explanation, result.profile.voiceEnabled, 0.92, onSpeechDone);
      setCelebrationBanner({ text: challenge.explanation, isMastery: false });
    }

    advanceTimersRef.current.push(
      window.setTimeout(() => {
        minElapsed = true;
        maybeAdvance();
      }, minDelayMs)
    );
    advanceTimersRef.current.push(window.setTimeout(commitNext, maxDelayMs));
  };

  return (
    <div className="quest-container">
      <StarlightParticles burstKey={burstKey} isMastery={burstMastery} />

      {/* Ultra-Clean Top Flow Ribbon */}
      <header className="quest-header has-challenge-dial">
        <button
          type="button"
          className="btn-ghost icon-only"
          onClick={() => {
            clearAdvanceTimers();
            stopSpeaking();
            onExit();
          }}
          aria-label="Takaisin tähtikartalle"
        >
          <ArrowLeft size={22} />
        </button>

        {/* Live Skill Mastery Pill (smooth progress without artificial 6-dot walls!) */}
        <div className={`flow-skill-pill ${isStretch ? 'is-stretch' : ''}`}>
          <span
            className={`flow-companion ${celebrationBanner ? 'is-happy' : ''}`}
            aria-hidden="true"
          >
            {profile.avatar}
          </span>
          <span className="flow-skill-icon">{currentSkill?.icon}</span>
          {isStretch && (
            <span
              className="flow-stretch-spark"
              aria-label={currentItem.role === 'stretch' ? 'Haastetähti' : 'Haastetaso'}
              title={currentItem.role === 'stretch' ? 'Haastetähti' : 'Haastetaso'}
            >
              ⚡
            </span>
          )}
          <div className="flow-bar-wrap">
            <div className="flow-bar-track">
              <div
                className="flow-bar-fill"
                style={{ width: `${Math.max(8, currentMasteryPct)}%` }}
              />
            </div>
          </div>
          <span className="flow-star-count">★ {profile.totalStars}</span>
        </div>

        {/* Live Easier / Adaptive / Harder Challenge Dial (🌱 | ⭐ | 🔥) */}
        <div className="challenge-dial" role="group" aria-label="Vaikeustaso">
          {CHALLENGE_DIAL_OPTIONS.map((opt) => {
            const isActive = activeBias === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`challenge-dial-btn ${opt.cls} ${isActive ? 'is-active' : ''}`}
                onClick={() => handleSelectChallengeBias(opt.value)}
                aria-label={opt.label}
                aria-pressed={isActive}
                title={opt.label}
              >
                <span aria-hidden="true">{opt.icon}</span>
              </button>
            );
          })}
        </div>

        <div className="quest-voice-tools">
          <button
            type="button"
            className={`btn-ghost icon-only ${usedHint ? 'is-hint-active' : ''}`}
            onClick={() => {
              unlockAudio();
              playTap(profile.soundEnabled);
              setUsedHint(true);
              speakText(challenge.hint, true, 0.9);
            }}
            aria-label="Kuuntele vihje"
          >
            <Lightbulb size={20} className="gold-text" />
          </button>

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
        </div>
      </header>

      {/* Distraction-Free Stage */}
      <main className={`quest-stage ${transitioning ? 'is-gliding' : ''}`}>
        <div key={challenge.id} className="flow-stage-card challenge-enter">
          {currentItem.isSurprise && (
            <div className="flow-surprise-pill" aria-label="Yllätystehtävä">
              <span aria-hidden="true">✨</span>
              <span>Yllätys</span>
            </div>
          )}
          <h2 className="quest-prompt">{challenge.prompt}</h2>

          <div className="manipulative-host">
          {challenge.kind === 'writing' && (
            <WritingCanvasView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onComplete={(mistakes) => handleSolve({ mistakes })}
            />
          )}
          {challenge.kind === 'cuisenaire' && (
            <CuisenaireBarView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'ten-frame' && (
            <TenFrameView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'dot-subitize' && (
            <DotSubitizeView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'compare' && (
            <CompareView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'number-line' && (
            <NumberLineView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'place-value' && (
            <PlaceValueView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'array-builder' && (
            <ArrayBuilderView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'fraction-bar' && (
            <FractionBarView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'balance-scale' && (
            <BalanceScaleView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'phonics-blend' && (
            <PhonicsBlendView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'phonics-build' && (
            <PhonicsBuildView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'morpheme-snap' && (
            <MorphemeSnapView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'phoneme-stretch' && (
            <PhonemeStretchView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'syllable-drum' && (
            <SyllableDrumView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'syllable-slice' && (
            <SyllableSliceView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'sentence-decode' && (
            <SentenceDecodeView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'division-dealer' && (
            <DivisionDealerView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'skip-jump' && (
            <SkipJumpView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'word-spinner' && (
            <WordSpinnerView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'rule-machine' && (
            <RuleMachineView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          {challenge.kind === 'choice' && (
            <ChoiceView
              challenge={challenge}
              soundEnabled={profile.soundEnabled}
              voiceEnabled={profile.voiceEnabled}
              scaffoldLevel={currentItem.scaffoldLevel}
              locked={transitioning}
              onSolve={handleSolve}
            />
          )}
          </div>
        </div>

        {/* Brief floating sparkle celebration (auto-clears, zero click needed!) */}
        {celebrationBanner && (
          <div
            className={`auto-celebration-toast ${celebrationBanner.isMastery ? 'is-mastery' : ''}`}
          >
            <Sparkles size={20} />
            <span>{celebrationBanner.text}</span>
          </div>
        )}
      </main>
    </div>
  );
};
