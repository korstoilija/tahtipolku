import React from 'react';
import { SKILL_MAP } from '../engine/curriculum';
import { animalImageUrl, BerryToken } from './animals/AnimalCast';

/**
 * Super-short, natural Finnish action cues (2–3 words max) explaining what the child
 * actually DOES in each of the 44 curriculum skills — plain everyday language, no jargon.
 */
const SKILL_ACTION_CUES: Record<string, string> = {
  // Reading — Tier 1 (Phonological awareness)
  'r-first-sound': 'Kuuntele alku',
  'r-rhymes': 'Samat loput',
  'r-syllables': 'Taputa tavut',

  // Reading — Tier 2 (Letter–sound correspondence)
  'r-satpin': 'Tutki vokaalit',
  'r-mdgock': 'Tutki kirjaimet',
  'r-eurhb': 'Tutki kirjaimet',
  'r-vwxyz': 'Tutki kirjaimet',

  // Reading — Tier 3 (Blending, building, quantity)
  'r-cvc-blend': 'Liu’uta yhteen',
  'r-cvc-spell': 'Rakenna sana',
  'r-short-vowels': 'Lyhyt vai pitkä?',

  // Reading — Tier 4 (Diphthongs, geminates, long vowels, 3-syllables)
  'r-digraphs': 'Lue vokaalipari',
  'r-blends': 'Kuule tupla',
  'r-magic-e': 'Venytä vokaali',
  'r-vowel-teams': 'Lue 3 tavua',

  // Reading — Tier 5 (Clusters, compounds, syllabification)
  'r-r-controlled': 'Lue yhtymät',
  'r-compounds': 'Yhdistä sanat',
  'r-syllable-split': 'Jaa tavuihin',

  // Reading — Tier 6 (Finnish morphology)
  'r-prefixes': 'Lisää pääte',
  'r-suffixes': 'Luo uusi sana',
  'r-roots': 'Kokoa sanan osat',

  // Math — Tier 1 (Number sense)
  'm-subitize': 'Montako näet?',
  'm-count-10': 'Kerää marjat',
  'm-compare-10': 'Kumpi enemmän?',

  // Math — Tier 2 (Make 5/10, +/- within 10)
  'm-make-5': 'Täytä viisi',
  'm-make-10': 'Täytä kymmenen',
  'm-add-10': 'Laske yhteen',
  'm-sub-10': 'Ota pois',

  // Math — Tier 3 (Place value & mental math)
  'm-place-value': 'Kympit & ykköset',
  'm-add-20': 'Yli kymmenen',
  'm-sub-20': 'Hyppää taakse',
  'm-missing-addend': 'Etsi puuttuva',
  'm-add-100': 'Laske kympit',

  // Math — Tier 4 (Skip counting, multiplication, division)
  'm-skip-count': 'Hyppää eteen',
  'm-arrays': 'Rakenna ruudukko',
  'm-mult-core': 'Kerro ryhmät',
  'm-div-share': 'Jaa tasan',

  // Math — Tier 5 (Fractions, negatives, order of ops)
  'm-frac-visual': 'Väritä osa',
  'm-frac-equiv': 'Vertaa paloja',
  'm-negatives': 'Alle nollan',
  'm-order-ops': 'Sulut ensin',

  // Math — Tier 6 (Balance algebra & rule machine)
  'm-balance-add': 'Pidä tasapaino',
  'm-balance-mult': 'Selvitä x',
  'm-two-step-eq': 'Ratkaise yhtälö',
  'm-patterns-func': 'Arvaa sääntö',

  // Friendly aliases (defensive coverage)
  'r-initial': 'Kuuntele alku',
  'r-rhyme': 'Samat loput',
  'r-vowels': 'Tutki vokaalit',
  'r-cons-1': 'Tutki kirjaimet',
  'r-cons-2': 'Tutki kirjaimet',
  'r-cons-3': 'Tutki kirjaimet',
  'r-alphabet': 'Tutki aakkoset',
  'r-long-vowel': 'Venytä vokaali',
  'r-geminate': 'Kuule tupla',
  'r-cv-blend': 'Liu’uta yhteen',
  'r-read-2syl': 'Lue 2 tavua',
  'r-read-3syl': 'Lue 3 tavua',
  'r-diphthong': 'Lue vokaalipari',
  'r-build-2syl': 'Rakenna sana',
  'r-write-words': 'Kirjoita sana',
  'r-compound': 'Yhdistä sanat',
  'r-morpheme': 'Lisää pääte',
  'r-sentence': 'Lue lause',
  'm-numline-20': 'Hyppää eteen',
  'm-numline-100': 'Hyppää eteen',
  'm-two-digit-add': 'Laske kympit',
  'm-two-digit-sub': 'Vähennä kympit',
  'm-groups': 'Rakenna ruudukko',
  'm-mul-2-5-10': 'Kerro ryhmät',
  'm-mul-all': 'Kerro ryhmät',
  'm-fractions': 'Väritä osa',
  'm-balance': 'Pidä tasapaino',
  'm-patterns': 'Arvaa sääntö',
};

export function getSkillActionCue(skillId: string): string {
  return SKILL_ACTION_CUES[skillId] ?? SKILL_MAP[skillId]?.shortTitle ?? 'Harjoittele';
}

const LetterFan: React.FC<{ letters: [string, string, string] }> = ({ letters }) => (
  <div className="skill-preview sp-letters" aria-hidden="true">
    <div className="sp-letter-fan">
      <span className="sp-fan-tile is-left">{letters[0]}</span>
      <span className="sp-fan-tile is-center">{letters[1]}</span>
      <span className="sp-fan-tile is-right">{letters[2]}</span>
    </div>
  </div>
);

const StretchBars: React.FC<{
  shortPart: string;
  longPrefix: string;
  longStretch: string;
  longSuffix?: string;
}> = ({ shortPart, longPrefix, longStretch, longSuffix = '' }) => (
  <div className="skill-preview sp-stretch" aria-hidden="true">
    <div className="sp-stretch-col">
      <span className="sp-stretch-bar is-short">{shortPart}</span>
      <span className="sp-stretch-bar is-long">
        {longPrefix}
        <strong className="sp-stretch-em">{longStretch}</strong>
        {longSuffix}
      </span>
    </div>
  </div>
);

const MiniFrame: React.FC<{
  total: 5 | 10;
  filled: number;
  crossed?: number;
  badge?: string;
}> = ({ total, filled, crossed = 0, badge }) => (
  <div className="skill-preview sp-frame" aria-hidden="true">
    <div className={`sp-five-frame ${total === 10 ? 'is-ten' : ''}`}>
      {Array.from({ length: total }, (_, idx) => {
        const isFilled = idx < filled;
        const isCrossed = isFilled && idx >= filled - crossed;
        return (
          <span
            key={idx}
            className={`sp-frame-slot ${
              isCrossed ? 'is-crossed' : isFilled ? 'is-filled' : 'is-empty'
            }`}
          >
            {isFilled && <BerryToken size={total === 10 ? 12 : 16} />}
          </span>
        );
      })}
    </div>
    {badge && <span className="sp-frame-badge">{badge}</span>}
  </div>
);

const BalanceMini: React.FC<{ left: string; right: string }> = ({ left, right }) => (
  <div className="skill-preview sp-balance" aria-hidden="true">
    <div className="sp-balance-rig">
      <div className="sp-balance-beam">
        <span className="sp-balance-pan is-left">{left}</span>
        <span className="sp-balance-eq">=</span>
        <span className="sp-balance-pan is-right">{right}</span>
      </div>
      <span className="sp-balance-fulcrum" />
    </div>
  </div>
);

/**
 * Crisp, iconic, unmistakable ~68px miniature visual preview showing WHAT
 * the child will actually do in each skill. Zero random animals — illustrations
 * appear only where semantically integral (Kettu for K, Frog on stepping stones,
 * woodland strawberries for quantity/counting).
 */
export const SkillPreview: React.FC<{ skillId: string }> = ({ skillId }) => {
  switch (skillId) {
    // =========================================================================
    // READING SKILLS
    // =========================================================================
    case 'r-first-sound':
    case 'r-initial':
      return (
        <div className="skill-preview sp-initial" aria-hidden="true">
          <div className="sp-initial-word">
            <span className="sp-letter-focus">K</span>
            <span className="sp-word-tail">ettu</span>
          </div>
          <img
            src={animalImageUrl('fox')}
            alt=""
            className="sp-mini-animal"
            draggable={false}
          />
        </div>
      );

    case 'r-rhymes':
    case 'r-rhyme':
      return (
        <div className="skill-preview sp-rhyme" aria-hidden="true">
          <span className="sp-chip">
            <span className="sp-chip-emoji">🌙</span>
            <span className="sp-chip-word">kuu</span>
          </span>
          <span className="sp-rhyme-link">♪</span>
          <span className="sp-chip">
            <span className="sp-chip-emoji">🌳</span>
            <span className="sp-chip-word">puu</span>
          </span>
        </div>
      );

    case 'r-syllables':
      return (
        <div className="skill-preview sp-syllables" aria-hidden="true">
          <div className="sp-syl-stack">
            <div className="sp-syl-row">
              <span className="sp-syl-block">PU</span>
              <span className="sp-syl-sep">·</span>
              <span className="sp-syl-block">PU</span>
            </div>
            <div className="sp-rhythm-dots">
              <span className="sp-rhythm-dot" />
              <span className="sp-rhythm-dot" />
            </div>
          </div>
        </div>
      );

    case 'r-satpin':
    case 'r-vowels':
      return <LetterFan letters={['A', 'E', 'I']} />;

    case 'r-mdgock':
    case 'r-cons-1':
      return <LetterFan letters={['S', 'T', 'K']} />;

    case 'r-eurhb':
    case 'r-cons-2':
      return <LetterFan letters={['P', 'R', 'V']} />;

    case 'r-vwxyz':
    case 'r-cons-3':
      return <LetterFan letters={['D', 'G', 'B']} />;

    case 'r-alphabet':
      return <LetterFan letters={['A', '–', 'Ö']} />;

    case 'r-cvc-blend':
    case 'r-cv-blend':
    case 'r-read-2syl':
      return (
        <div className="skill-preview sp-glide" aria-hidden="true">
          <span className="sp-glide-orb is-accent">KA</span>
          <span className="sp-glide-arrow">→</span>
          <span className="sp-glide-orb">LA</span>
        </div>
      );

    case 'r-digraphs':
    case 'r-diphthong':
      return (
        <div className="skill-preview sp-glide" aria-hidden="true">
          <span className="sp-glide-orb is-accent">AU</span>
          <span className="sp-glide-arrow">→</span>
          <span className="sp-glide-orb">TO</span>
        </div>
      );

    case 'r-vowel-teams':
    case 'r-read-3syl':
      return (
        <div className="skill-preview sp-glide is-compact" aria-hidden="true">
          <span className="sp-glide-orb is-accent">AU</span>
          <span className="sp-glide-arrow">→</span>
          <span className="sp-glide-orb">RIN</span>
          <span className="sp-glide-arrow">→</span>
          <span className="sp-glide-orb">KO</span>
        </div>
      );

    case 'r-cvc-spell':
    case 'r-build-2syl':
    case 'r-write-words':
      return (
        <div className="skill-preview sp-elkonin" aria-hidden="true">
          <div className="sp-elkonin-row">
            <span className="sp-elkonin-box is-filled">K</span>
            <span className="sp-elkonin-box is-filled">A</span>
            <span className="sp-elkonin-box is-filled">L</span>
            <span className="sp-elkonin-box is-empty">·</span>
          </div>
        </div>
      );

    case 'r-short-vowels':
    case 'r-long-vowel':
      return <StretchBars shortPart="tu" longPrefix="t" longStretch="uu" />;

    case 'r-blends':
    case 'r-geminate':
      return <StretchBars shortPart="mat" longPrefix="ma" longStretch="tt" />;

    case 'r-magic-e':
      return <StretchBars shortPart="ku" longPrefix="k" longStretch="uu" />;

    case 'r-r-controlled':
      return <LetterFan letters={['ST', 'TR', 'NK']} />;

    case 'r-compounds':
    case 'r-compound':
      return (
        <div className="skill-preview sp-compound" aria-hidden="true">
          <span className="sp-puzzle-piece is-left">☀️</span>
          <span className="sp-op-sign">+</span>
          <span className="sp-puzzle-piece is-right">🌷</span>
        </div>
      );

    case 'r-syllable-split':
      return (
        <div className="skill-preview sp-syllables" aria-hidden="true">
          <div className="sp-syl-row">
            <span className="sp-syl-block">KA</span>
            <span className="sp-syl-cut">✂</span>
            <span className="sp-syl-block">LA</span>
          </div>
        </div>
      );

    case 'r-prefixes':
    case 'r-morpheme':
      return (
        <div className="skill-preview sp-morpheme" aria-hidden="true">
          <span className="sp-morph-root">talo</span>
          <span className="sp-op-sign">+</span>
          <span className="sp-morph-end">ssa</span>
        </div>
      );

    case 'r-suffixes':
      return (
        <div className="skill-preview sp-morpheme" aria-hidden="true">
          <span className="sp-morph-root">ilo</span>
          <span className="sp-op-sign">+</span>
          <span className="sp-morph-end">inen</span>
        </div>
      );

    case 'r-roots':
      return (
        <div className="skill-preview sp-morpheme" aria-hidden="true">
          <span className="sp-morph-root">kirja</span>
          <span className="sp-op-sign">+</span>
          <span className="sp-morph-end">sto</span>
        </div>
      );

    case 'r-sentence':
      return (
        <div className="skill-preview sp-sentence" aria-hidden="true">
          <span className="sp-story-bubble">
            <span className="sp-chip-emoji">🐱</span>
            <span className="sp-story-text">juo</span>
          </span>
        </div>
      );

    // =========================================================================
    // MATH SKILLS
    // =========================================================================
    case 'm-subitize':
      return (
        <div className="skill-preview sp-subitize" aria-hidden="true">
          <div className="sp-berry-cluster">
            <div className="sp-berry-row">
              <BerryToken size={22} />
            </div>
            <div className="sp-berry-row">
              <BerryToken size={22} />
              <BerryToken size={22} />
            </div>
          </div>
        </div>
      );

    case 'm-count-10':
      return <MiniFrame total={5} filled={3} />;

    case 'm-make-5':
      return <MiniFrame total={5} filled={3} badge="5" />;

    case 'm-make-10':
      return <MiniFrame total={10} filled={7} />;

    case 'm-add-10':
      return (
        <div className="skill-preview sp-compare" aria-hidden="true">
          <span className="sp-pile">
            <BerryToken size={18} />
            <BerryToken size={18} />
          </span>
          <span className="sp-op-sign">+</span>
          <span className="sp-pile">
            <BerryToken size={18} />
          </span>
        </div>
      );

    case 'm-sub-10':
      return <MiniFrame total={5} filled={4} crossed={1} badge="−" />;

    case 'm-add-20':
      return (
        <div className="skill-preview sp-place-value" aria-hidden="true">
          <div className="sp-pv-group">
            <span className="sp-ten-rod">10</span>
            <span className="sp-op-sign">+</span>
            <span className="sp-pile is-tight">
              <BerryToken size={15} />
              <BerryToken size={15} />
              <BerryToken size={15} />
            </span>
          </div>
        </div>
      );

    case 'm-sub-20':
      return (
        <div className="skill-preview sp-stones" aria-hidden="true">
          <div className="sp-stone-track">
            <span className="sp-stone is-target">?</span>
            <span className="sp-stone-arrow">←</span>
            <span className="sp-stone">10</span>
            <span className="sp-stone-arrow">←</span>
            <span className="sp-stone is-accent">12</span>
          </div>
        </div>
      );

    case 'm-compare-10':
      return (
        <div className="skill-preview sp-compare" aria-hidden="true">
          <span className="sp-pile">
            <BerryToken size={17} />
            <BerryToken size={17} />
          </span>
          <span className="sp-compare-sep">&lt;</span>
          <span className="sp-pile is-grid-2">
            <BerryToken size={15} />
            <BerryToken size={15} />
            <BerryToken size={15} />
            <BerryToken size={15} />
          </span>
        </div>
      );

    case 'm-skip-count':
    case 'm-numline-20':
    case 'm-numline-100':
      return (
        <div className="skill-preview sp-stones" aria-hidden="true">
          <div className="sp-stone-track">
            <span className="sp-stone">2</span>
            <span className="sp-stone-arrow">→</span>
            <span className="sp-stone is-frog">
              <img
                src={animalImageUrl('frog')}
                alt=""
                className="sp-frog-perch"
                draggable={false}
              />
              4
            </span>
            <span className="sp-stone-arrow">→</span>
            <span className="sp-stone is-target">?</span>
          </div>
        </div>
      );

    case 'm-place-value':
    case 'm-two-digit-sub':
      return (
        <div className="skill-preview sp-place-value" aria-hidden="true">
          <div className="sp-pv-group">
            <span className="sp-ten-rod">10</span>
            <div className="sp-unit-stack">
              <span className="sp-unit-cube" />
              <span className="sp-unit-cube" />
              <span className="sp-unit-cube" />
            </div>
          </div>
        </div>
      );

    case 'm-add-100':
    case 'm-two-digit-add':
      return (
        <div className="skill-preview sp-place-value" aria-hidden="true">
          <div className="sp-pv-group">
            <span className="sp-ten-rod">10</span>
            <span className="sp-ten-rod">10</span>
            <span className="sp-op-sign">+</span>
            <div className="sp-unit-stack">
              <span className="sp-unit-cube" />
              <span className="sp-unit-cube" />
            </div>
          </div>
        </div>
      );

    case 'm-missing-addend':
      return (
        <div className="skill-preview sp-equation" aria-hidden="true">
          <div className="sp-eq-row">
            <span className="sp-eq-chip">3</span>
            <span className="sp-op-sign">+</span>
            <span className="sp-eq-mystery">?</span>
            <span className="sp-op-sign">=</span>
            <span className="sp-eq-chip">5</span>
          </div>
        </div>
      );

    case 'm-arrays':
    case 'm-groups':
      return (
        <div className="skill-preview sp-array" aria-hidden="true">
          <div className="sp-array-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <BerryToken key={i} size={17} />
            ))}
          </div>
        </div>
      );

    case 'm-mult-core':
    case 'm-mul-2-5-10':
    case 'm-mul-all':
      return (
        <div className="skill-preview sp-array" aria-hidden="true">
          <div className="sp-array-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <BerryToken key={i} size={15} />
            ))}
          </div>
          <span className="sp-array-tag">2×3</span>
        </div>
      );

    case 'm-div-share':
      return (
        <div className="skill-preview sp-share" aria-hidden="true">
          <span className="sp-bowl">
            <BerryToken size={16} />
            <BerryToken size={16} />
          </span>
          <span className="sp-share-div" />
          <span className="sp-bowl">
            <BerryToken size={16} />
            <BerryToken size={16} />
          </span>
        </div>
      );

    case 'm-frac-visual':
    case 'm-fractions':
      return (
        <div className="skill-preview sp-fraction" aria-hidden="true">
          <div className="sp-frac-stack">
            <div className="sp-frac-bar">
              <span className="sp-frac-seg is-filled" />
              <span className="sp-frac-seg is-empty" />
            </div>
          </div>
          <span className="sp-frac-label">½</span>
        </div>
      );

    case 'm-frac-equiv':
      return (
        <div className="skill-preview sp-fraction" aria-hidden="true">
          <div className="sp-frac-stack">
            <div className="sp-frac-bar">
              <span className="sp-frac-seg is-filled" />
              <span className="sp-frac-seg is-empty" />
            </div>
            <div className="sp-frac-bar">
              <span className="sp-frac-seg is-filled" />
              <span className="sp-frac-seg is-filled" />
              <span className="sp-frac-seg is-empty" />
              <span className="sp-frac-seg is-empty" />
            </div>
          </div>
        </div>
      );

    case 'm-negatives':
      return (
        <div className="skill-preview sp-stones" aria-hidden="true">
          <div className="sp-stone-track">
            <span className="sp-stone is-frost">-2</span>
            <span className="sp-stone-arrow">·</span>
            <span className="sp-stone">0</span>
            <span className="sp-stone-arrow">·</span>
            <span className="sp-stone">2</span>
          </div>
        </div>
      );

    case 'm-order-ops':
      return (
        <div className="skill-preview sp-equation" aria-hidden="true">
          <div className="sp-eq-row">
            <span className="sp-eq-group">(2+3)</span>
            <span className="sp-op-sign">×</span>
            <span className="sp-eq-chip">2</span>
          </div>
        </div>
      );

    case 'm-balance-add':
    case 'm-balance':
      return <BalanceMini left="3" right="3" />;

    case 'm-balance-mult':
      return <BalanceMini left="2x" right="6" />;

    case 'm-two-step-eq':
      return <BalanceMini left="2x+1" right="5" />;

    case 'm-patterns-func':
    case 'm-patterns':
      return (
        <div className="skill-preview sp-machine" aria-hidden="true">
          <span className="sp-machine-num">2</span>
          <span className="sp-glide-arrow">→</span>
          <span className="sp-machine-gear">⚙</span>
          <span className="sp-glide-arrow">→</span>
          <span className="sp-machine-num is-out">4</span>
        </div>
      );

    default:
      return (
        <div className="skill-preview sp-fallback" aria-hidden="true">
          <span className="sp-fallback-badge">{SKILL_MAP[skillId]?.icon ?? '✦'}</span>
        </div>
      );
  }
};
