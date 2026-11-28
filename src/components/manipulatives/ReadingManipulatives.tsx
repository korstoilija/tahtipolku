import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Volume2 } from 'lucide-react';
import { playPop, playTap, speakText } from '../../audio/soundEngine';
import type {
  ChoiceChallenge,
  MorphemeSnapChallenge,
  PhonicsBlendChallenge,
  PhonicsBuildChallenge,
} from '../../engine/types';

interface BaseProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  locked: boolean;
  onSubmit: (isCorrect: boolean) => void;
}

// =========================================================================
// 1. FINNISH SYLLABLE / PHONEME BLENDER
// =========================================================================
export const PhonicsBlendView: React.FC<BaseProps & { challenge: PhonicsBlendChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSubmit,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => {
    setActiveIdx(null);
  }, [challenge.id]);

  const tapTile = (idx: number) => {
    setActiveIdx(idx);
    playPop(soundEnabled, idx);
    speakText(challenge.tiles[idx].phonemeSpeak, voiceEnabled, 0.85);
  };

  const blendAll = () => {
    challenge.tiles.forEach((_tile, idx) => {
      window.setTimeout(() => {
        setActiveIdx(idx);
        playPop(soundEnabled, idx + 2);
      }, idx * 240);
    });
    window.setTimeout(() => {
      setActiveIdx(-1);
      speakText(challenge.targetWord, voiceEnabled, 0.85);
    }, challenge.tiles.length * 240 + 90);
  };

  return (
    <div className="manipulative-stack">
      <div className="phonics-tile-row">
        {challenge.tiles.map((t, idx) => (
          <button
            key={`${t.grapheme}-${idx}`}
            type="button"
            className={`phonics-tile ${activeIdx === idx || activeIdx === -1 ? 'lit' : ''}`}
            onClick={() => tapTile(idx)}
          >
            <span>{t.grapheme}</span>
            <span className="tile-dot" />
          </button>
        ))}
      </div>

      <button type="button" className="btn-secondary" onClick={blendAll}>
        <Volume2 size={20} /> Yhdistä
      </button>

      <div className="choice-grid cols-2">
        {challenge.choices.map((c) => (
          <div key={c.id} className="choice-card-wrap">
            <button
              type="button"
              disabled={locked}
              className="choice-tile picture-choice"
              onClick={() => {
                playTap(soundEnabled);
                onSubmit(c.id === challenge.answerId);
              }}
            >
              <span className="choice-emoji">{c.emoji}</span>
            </button>
            <button
              type="button"
              className="card-audio-btn"
              onClick={() => speakText(c.word, voiceEnabled, 0.88)}
              aria-label={`Kuuntele ${c.word}`}
            >
              <Volume2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 2. WORD BUILDER (Tap tiles to spell spoken Finnish word)
// =========================================================================
export const PhonicsBuildView: React.FC<BaseProps & { challenge: PhonicsBuildChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSubmit,
}) => {
  const [placedIds, setPlacedIds] = useState<string[]>([]);

  useEffect(() => {
    setPlacedIds([]);
  }, [challenge.id]);

  const placedTiles = placedIds
    .map((id) => challenge.bankTiles.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const addTile = (tileId: string, speak: string) => {
    if (locked || placedIds.includes(tileId)) return;
    if (placedIds.length >= challenge.solutionTiles.length) return;
    playPop(soundEnabled, placedIds.length);
    speakText(speak, voiceEnabled, 0.9);
    setPlacedIds((prev) => [...prev, tileId]);
  };

  const removeSlot = (slotIdx: number) => {
    if (locked) return;
    playTap(soundEnabled);
    setPlacedIds((prev) => prev.filter((_, idx) => idx !== slotIdx));
  };

  const handleCheck = () => {
    const built = placedTiles.map((t) => t.grapheme).join('');
    const target = challenge.solutionTiles.join('');
    onSubmit(built === target);
  };

  return (
    <div className="manipulative-stack">
      <button
        type="button"
        className="picture-speaker-card"
        onClick={() => speakText(challenge.speakWord, voiceEnabled, 0.85)}
      >
        <span className="huge-emoji">{challenge.emoji}</span>
        <Volume2 size={20} className="cyan-text" />
      </button>

      <div className="phonics-slot-row">
        {challenge.solutionTiles.map((_, idx) => {
          const tile = placedTiles[idx];
          return (
            <button
              key={idx}
              type="button"
              disabled={locked || !tile}
              onClick={() => removeSlot(idx)}
              className={`phonics-slot ${tile ? 'filled' : ''}`}
            >
              {tile ? tile.grapheme : ''}
            </button>
          );
        })}
      </div>

      <div className="phonics-bank">
        {challenge.bankTiles.map((tile) => {
          const used = placedIds.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              disabled={locked || used}
              className={`phonics-tile small ${used ? 'used' : ''}`}
              onClick={() => addTile(tile.id, tile.phonemeSpeak)}
            >
              {tile.grapheme}
            </button>
          );
        })}
      </div>

      <div className="control-row">
        {placedIds.length > 0 && (
          <button
            type="button"
            className="btn-ghost icon-only"
            disabled={locked}
            onClick={() => {
              playTap(soundEnabled);
              setPlacedIds([]);
            }}
            aria-label="Tyhjennä"
          >
            <RotateCcw size={20} />
          </button>
        )}
        <button
          type="button"
          className="btn-check"
          disabled={locked || placedIds.length !== challenge.solutionTiles.length}
          onClick={handleCheck}
          aria-label="Tarkista"
        >
          <Check size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 3. MORPHEME SNAPPER (Yhdyssanat & Päätteet)
// =========================================================================
export const MorphemeSnapView: React.FC<BaseProps & { challenge: MorphemeSnapChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSubmit,
}) => {
  const [selected, setSelected] = useState<Array<string | null>>(
    () => challenge.slots.map(() => null)
  );

  useEffect(() => {
    setSelected(challenge.slots.map(() => null));
  }, [challenge.id, challenge.slots]);

  const allPicked = selected.every((s) => s !== null);
  const previewWord = selected
    .map((s) => (s ? s.replace(/^-|-$/g, '') : ''))
    .join('');

  const handleCheck = () => {
    const ok = challenge.solution.every((sol, idx) => selected[idx] === sol);
    if (ok) {
      speakText(challenge.resultingWord, voiceEnabled, 0.9);
    }
    onSubmit(ok);
  };

  return (
    <div className="manipulative-stack">
      <div className="clue-card">{challenge.clue}</div>

      <div className="morpheme-preview">
        {selected.map((val, idx) => (
          <span
            key={idx}
            className={`morpheme-chip slot-${challenge.slots[idx]} ${val ? 'filled' : ''}`}
          >
            {val ?? '···'}
          </span>
        ))}
        {allPicked && <span className="morpheme-result">→ {previewWord}</span>}
      </div>

      <div className="morpheme-columns">
        {challenge.optionsPerSlot.map((opts, slotIdx) => (
          <div key={slotIdx} className="morpheme-col">
            {opts.map((opt) => {
              const active = selected[slotIdx] === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={locked}
                  className={`morpheme-option ${active ? 'active' : ''}`}
                  onClick={() => {
                    playPop(soundEnabled, slotIdx + 1);
                    setSelected((prev) => {
                      const next = [...prev];
                      next[slotIdx] = opt;
                      return next;
                    });
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <button
        type="button"
        className="btn-check"
        disabled={locked || !allPicked}
        onClick={handleCheck}
        aria-label="Tarkista"
      >
        <Check size={28} strokeWidth={3} />
      </button>
    </div>
  );
};

// =========================================================================
// 4. VISUAL & AUDIO CHOICE VIEW (With preview speaker on picture cards!)
// =========================================================================
export const ChoiceView: React.FC<BaseProps & { challenge: ChoiceChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSubmit,
}) => {
  return (
    <div className="manipulative-stack">
      {challenge.visualBadge && (
        <button
          type="button"
          className="visual-badge-card"
          onClick={() => {
            if (challenge.audioWord) {
              speakText(challenge.audioWord, voiceEnabled, 0.85);
            } else if (challenge.spokenPrompt) {
              speakText(challenge.spokenPrompt, voiceEnabled, 0.88);
            }
          }}
        >
          <div className="visual-badge-main">{challenge.visualBadge}</div>
          {challenge.audioWord && <Volume2 size={20} className="cyan-text" />}
        </button>
      )}

      <div className={`choice-grid ${challenge.choices.length <= 3 ? 'cols-3' : 'cols-2'}`}>
        {challenge.choices.map((c) => (
          <div key={c.id} className="choice-card-wrap">
            <button
              type="button"
              disabled={locked}
              className="choice-tile rich-choice"
              onClick={() => {
                playTap(soundEnabled);
                onSubmit(c.id === challenge.answerId);
              }}
            >
              {c.emoji && <span className="choice-emoji">{c.emoji}</span>}
              {c.label && <span className="choice-main-label">{c.label}</span>}
              {c.sublabel && <span className="choice-sub-label">{c.sublabel}</span>}
            </button>
            {c.speakText && (
              <button
                type="button"
                className="card-audio-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  speakText(c.speakText!, voiceEnabled, 0.88);
                }}
                aria-label="Kuuntele vaihtoehto"
              >
                <Volume2 size={16} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
