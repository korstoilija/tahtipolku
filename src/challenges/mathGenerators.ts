import type { Challenge, Modality } from '../engine/types';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uniqueNumberChoices(answer: number, count: number, minVal = 0, maxVal = 100): number[] {
  const set = new Set<number>([answer]);
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, -4, 4, -5, 5, -10, 10]);
  for (const off of offsets) {
    if (set.size >= count) break;
    const candidate = answer + off;
    if (candidate >= minVal && candidate <= maxVal) {
      set.add(candidate);
    }
  }
  while (set.size < count) {
    set.add(randInt(minVal, Math.max(minVal + count, maxVal)));
  }
  return shuffle(Array.from(set));
}

function fiStars(n: number): string {
  return n === 1 ? '1 tähti' : `${n} tähteä`;
}

function fiSteps(n: number): string {
  return n === 1 ? '1 askel' : `${n} askelta`;
}

function fiPieces(n: number): string {
  return n === 1 ? '1 pala' : `${n} palaa`;
}

const GENITIVE_STEP: Record<number, string> = {
  2: 'kahden',
  3: 'kolmen',
  4: 'neljän',
  5: 'viiden',
  10: 'kymmenen',
};

const CANONICAL_DOTS: Record<number, Array<{ x: number; y: number }>> = {
  1: [{ x: 50, y: 50 }],
  2: [
    { x: 30, y: 50 },
    { x: 70, y: 50 },
  ],
  3: [
    { x: 50, y: 26 },
    { x: 28, y: 70 },
    { x: 72, y: 70 },
  ],
  4: [
    { x: 30, y: 30 },
    { x: 70, y: 30 },
    { x: 30, y: 70 },
    { x: 70, y: 70 },
  ],
  5: [
    { x: 26, y: 26 },
    { x: 74, y: 26 },
    { x: 50, y: 50 },
    { x: 26, y: 74 },
    { x: 74, y: 74 },
  ],
  6: [
    { x: 28, y: 26 },
    { x: 50, y: 26 },
    { x: 72, y: 26 },
    { x: 28, y: 72 },
    { x: 50, y: 72 },
    { x: 72, y: 72 },
  ],
};

function uid(skillId: string): string {
  return `${skillId}-${Math.random().toString(36).slice(2, 8)}`;
}

export function generateMathChallenge(
  skillId: string,
  difficulty: 1 | 2 | 3,
  preferredModality?: Modality
): Challenge {
  switch (skillId) {
    case 'm-subitize': {
      const maxN = difficulty === 1 ? 4 : difficulty === 2 ? 5 : 6;
      const answer = randInt(1, maxN);
      if (preferredModality === 'write') {
        return {
          id: uid(skillId),
          skillId,
          modality: 'write',
          kind: 'writing',
          targetGlyph: String(answer),
          contextEmoji: '★'.repeat(answer),
          speakAudio: `Piirrä numero ${answer}!`,
          prompt: `Piirrä ${answer}`,
          spokenPrompt: `Piirrä numero ${answer}!`,
          hint: `Piirrä numero ${answer}!`,
          explanation: `Vastaus on ${answer}!`,
        };
      }
      const baseDots = CANONICAL_DOTS[answer];
      const jitter = difficulty === 3 ? 6 : 2;
      const dots = baseDots.map((d) => ({
        x: Math.max(16, Math.min(84, d.x + randInt(-jitter, jitter))),
        y: Math.max(16, Math.min(84, d.y + randInt(-jitter, jitter))),
      }));
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'dot-subitize',
        prompt: 'Montako tähteä näet?',
        spokenPrompt: 'Montako tähteä näet?',
        dots,
        flashMs: difficulty === 3 ? 1600 : 0,
        answer,
        choices: uniqueNumberChoices(answer, difficulty === 1 ? 3 : 4, 1, 7),
        hint:
          answer === 1
            ? 'Katso tarkasti, siellä loistaa yksi tähti!'
            : `Laske rauhassa, niitä on ${answer}.`,
        explanation:
          answer === 1 ? 'Yksi tähti!' : `Siinä on ${answer} tähteä!`,
      };
    }

    case 'm-count-10': {
      const target = difficulty === 1 ? randInt(2, 6) : randInt(4, 9);
      if (preferredModality === 'write') {
        return {
          id: uid(skillId),
          skillId,
          modality: 'write',
          kind: 'writing',
          targetGlyph: String(target),
          speakAudio: `Piirrä numero ${target}!`,
          prompt: `Piirrä numero ${target}`,
          spokenPrompt: `Piirrä numero ${target}!`,
          hint: `Piirrä numero ${target}!`,
          explanation: `Vastaus on ${target}!`,
        };
      }
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'ten-frame',
        frameSize: 10,
        initialCount: 0,
        targetTotal: target,
        mode: 'build-total',
        prompt: `Laita ${target} tähteä`,
        spokenPrompt: `Laita ruudukkoon ${target} tähteä.`,
        hint: `Paina ${target} ruutua.`,
        explanation: `${target} tähteä!`,
      };
    }

    case 'm-compare-10': {
      const max = difficulty === 1 ? 6 : difficulty === 2 ? 10 : 15;
      const left = randInt(1, max);
      const shouldEqual = Math.random() < 0.25;
      const right = shouldEqual ? left : randInt(1, max);
      const answer: '<' | '=' | '>' = left < right ? '<' : left > right ? '>' : '=';
      const useDots = difficulty <= 2 && left <= 10 && right <= 10;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'compare',
        leftCount: left,
        rightCount: right,
        leftVisual: useDots ? 'dots' : 'number',
        rightVisual: useDots ? 'dots' : 'number',
        prompt: 'Kumpi on suurempi?',
        spokenPrompt: useDots
          ? 'Kummalla puolella on enemmän tähtiä, vai onko yhtä paljon?'
          : 'Kumpi luku on suurempi, vai ovatko ne yhtä suuret?',
        answer,
        hint:
          left === right
            ? 'Molemmilla puolilla on yhtä paljon!'
            : 'Paina suurempaa puolta!',
        explanation:
          left === right
            ? 'Ne ovat yhtä suuret!'
            : left > right
              ? 'Vasen puoli on suurempi!'
              : 'Oikea puoli on suurempi!',
      };
    }

    case 'm-make-5': {
      const start = randInt(1, 4);
      const need = 5 - start;
      if (preferredModality === 'build') {
        return {
          id: uid(skillId),
          skillId,
          modality: 'build',
          kind: 'cuisenaire',
          targetLength: 5,
          givenLength: start,
          trayRods: shuffle([1, 2, 3, 4]),
          equationLabel: `${start} + ? = 5`,
          prompt: 'Täytä palkki viiteen!',
          spokenPrompt: 'Valitse sopiva palikka, jotta palkki täyttyy!',
          hint: 'Valitse palikka, joka täyttää tyhjän kohdan!',
          explanation: `${start} plus ${need} on 5!`,
        };
      }
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'ten-frame',
        frameSize: 5,
        initialCount: start,
        targetTotal: 5,
        mode: 'make-target',
        equationHint: `${start} + ? = 5`,
        prompt: 'Täytä 5 täyteen!',
        spokenPrompt: `Sinulla on ${start}. Lisää tähtiä niin että saat yhteensä viisi.`,
        hint: 'Täytä kaikki tyhjät ruudut!',
        explanation: `${start} plus ${need} on 5!`,
      };
    }

    case 'm-make-10': {
      const start = difficulty === 1 ? randInt(5, 9) : randInt(1, 9);
      const need = 10 - start;
      if (preferredModality === 'build') {
        const tray = uniqueNumberChoices(need, 4, 1, 9).sort((a, b) => a - b);
        return {
          id: uid(skillId),
          skillId,
          modality: 'build',
          kind: 'cuisenaire',
          targetLength: 10,
          givenLength: start,
          trayRods: tray,
          equationLabel: `${start} + ? = 10`,
          prompt: 'Täytä palkki kymmeneen!',
          spokenPrompt: 'Valitse sopiva palikka, jotta palkki täyttyy!',
          hint: 'Valitse palikka, joka täyttää tyhjän kohdan!',
          explanation: `${start} ja ${need} ovat kymppipari!`,
        };
      }
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'ten-frame',
        frameSize: 10,
        initialCount: start,
        targetTotal: 10,
        mode: 'make-target',
        equationHint: `${start} + ? = 10`,
        prompt: 'Täytä 10 täyteen!',
        spokenPrompt: `Sinulla on ${start}. Täytä koko ruudukko kymmeneen.`,
        hint: 'Täytä kaikki tyhjät ruudut!',
        explanation: `${start} ja ${need} ovat kymppipari!`,
      };
    }

    case 'm-add-10': {
      const a = randInt(2, 6);
      const b = randInt(1, 10 - a);
      const sum = a + b;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'ten-frame',
        frameSize: 10,
        initialCount: a,
        targetTotal: sum,
        mode: 'add-bridge',
        equationHint: `${a} + ${b}`,
        prompt: `Lisää ${fiStars(b)}!`,
        spokenPrompt: `Sinulla on ${a}. Lisää vielä ${fiStars(b)}.`,
        hint: `Paina ${b === 1 ? '1 tyhjä ruutu' : `${b} tyhjää ruutua`} lisää.`,
        explanation: `Vastaus on ${sum}!`,
      };
    }

    case 'm-sub-10': {
      const start = randInt(4, 10);
      const take = randInt(1, start - 1);
      const ans = start - take;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'number-line',
        min: 0,
        max: 10,
        start,
        jump: -take,
        answer: ans,
        prompt: `${start} − ${take}`,
        spokenPrompt: `Aloita luvusta ${start} ja hyppää ${fiSteps(take)} taaksepäin.`,
        hint: 'Hyppää lukusuoralla vasemmalle!',
        explanation: `Vastaus on ${ans}!`,
      };
    }

    case 'm-place-value': {
      const tens = difficulty === 1 ? randInt(1, 4) : randInt(2, 8);
      const ones = randInt(1, 9);
      const target = tens * 10 + ones;
      return {
        id: uid(skillId),
        skillId,
        modality: 'build',
        kind: 'place-value',
        mode: 'build-number',
        targetNumber: target,
        prompt: `Rakenna luku ${target}`,
        spokenPrompt: 'Rakenna tämä luku kymppisauvoilla ja ykköskuutioilla.',
        hint: 'Ensimmäinen numero kertoo kympit ja toinen ykköset.',
        explanation: `Vastaus on ${target}!`,
      };
    }

    case 'm-add-20': {
      const a = pick([7, 8, 9]);
      const b = randInt(11 - a, 9);
      const sum = a + b;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'ten-frame',
        frameSize: 20,
        initialCount: a,
        targetTotal: sum,
        mode: 'add-bridge',
        equationHint: `${a} + ${b}`,
        prompt: `Lisää ${fiStars(b)}!`,
        spokenPrompt: 'Täytä ensin kymmenen ja laita loput toiseen ruudukkoon.',
        hint: 'Täytä ensin ylärivi ja alarivi kymmeneen, sitten loput!',
        explanation: `Vastaus on ${sum}!`,
      };
    }

    case 'm-sub-20': {
      const start = randInt(11, 18);
      const take = randInt(start - 9, 9);
      const ans = start - take;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'number-line',
        min: 0,
        max: 20,
        start,
        jump: -take,
        answer: ans,
        prompt: `${start} − ${take}`,
        spokenPrompt: 'Hyppää lukusuoralla vasemmalle oikeaan kohtaan.',
        hint: 'Hyppää ensin kymmeneen ja sitten loput askeleet vasemmalle.',
        explanation: `Vastaus on ${ans}!`,
      };
    }

    case 'm-missing-addend': {
      if (preferredModality === 'build') {
        const total = randInt(6, 12);
        const a = randInt(2, total - 2);
        const x = total - a;
        const tray = uniqueNumberChoices(x, 4, 1, Math.min(9, total - 1)).sort((u, v) => u - v);
        return {
          id: uid(skillId),
          skillId,
          modality: 'build',
          kind: 'cuisenaire',
          targetLength: total,
          givenLength: a,
          trayRods: tray,
          equationLabel: `${a} + ? = ${total}`,
          prompt: 'Mikä palikka puuttuu?',
          spokenPrompt: 'Valitse sopiva palikka, jotta palkki täyttyy!',
          hint: 'Valitse palikka, joka täyttää tyhjän kohdan!',
          explanation: `Vastaus on ${x}!`,
        };
      }
      const a = randInt(3, 9);
      const x = randInt(2, 9);
      const total = a + x;
      const choices = uniqueNumberChoices(x, 4, 1, 16);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: `${a} + ? = ${total}`,
        prompt: 'Mikä luku puuttuu?',
        spokenPrompt: 'Mikä luku puuttuu yhtälöstä?',
        choices: choices.map((n) => ({ id: String(n), label: String(n) })),
        answerId: String(x),
        hint: 'Laske kuinka monta puuttuu, jotta molemmat puolet ovat yhtä suuret.',
        explanation: `Vastaus on ${x}!`,
      };
    }

    case 'm-add-100': {
      const aTens = randInt(1, 5);
      const aOnes = difficulty === 1 ? randInt(1, 6) : randInt(4, 8);
      const bTens = randInt(1, 3);
      const bOnes =
        difficulty === 1
          ? randInt(1, 9 - aOnes)
          : randInt(Math.max(2, 10 - aOnes), Math.min(7, 15 - aOnes));
      const a = aTens * 10 + aOnes;
      const b = bTens * 10 + bOnes;
      const target = a + b;
      return {
        id: uid(skillId),
        skillId,
        modality: 'build',
        kind: 'place-value',
        mode: 'add-two-digit',
        initialTens: aTens,
        initialOnes: aOnes,
        addend: b,
        targetNumber: target,
        prompt: `${a} + ${b}`,
        spokenPrompt: 'Laske summa ja rakenna vastaus kympeillä ja ykkösillä.',
        hint: 'Lisää ensin kympit ja sitten ykköset.',
        explanation: `Vastaus on ${target}!`,
      };
    }

    case 'm-skip-count': {
      const step = pick(difficulty === 1 ? [2, 5, 10] : [2, 3, 4, 5, 10]);
      const startMult = randInt(1, 4);
      const missingPos = randInt(2, 4);
      const seq = Array.from({ length: 5 }, (_, i) => (startMult + i) * step);
      const ans = seq[missingPos];
      const choices = uniqueNumberChoices(ans, 4, step, ans + step * 3);
      const stepWord = GENITIVE_STEP[step] ?? 'saman';
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'skip-jump',
        step,
        sequence: seq,
        missingIndex: missingPos,
        answer: ans,
        choices,
        prompt: 'Mikä luku puuttuu jonosta?',
        spokenPrompt: `Lasketaan ${stepWord} välein. Mikä luku puuttuu?`,
        hint: 'Katso paljonko edellinen luku kasvaa joka askeleella.',
        explanation: `Vastaus on ${ans}!`,
      };
    }

    case 'm-arrays': {
      const rows = randInt(2, difficulty === 1 ? 3 : 5);
      const cols = randInt(2, difficulty === 1 ? 4 : 5);
      const total = rows * cols;
      // Proportional Cuisenaire equal-groups rod building for multiplication intuition!
      if (preferredModality === 'build' && total <= 16) {
        const tray = uniqueNumberChoices(cols, 3, 2, 6).sort((a, b) => a - b);
        return {
          id: uid(skillId),
          skillId,
          modality: 'build',
          kind: 'cuisenaire',
          targetLength: total,
          givenLength: 0,
          trayRods: tray,
          repeatEqualRod: { rodLength: cols, count: rows },
          equationLabel: `${rows} × ${cols} = ?`,
          prompt: `Rakenna ${rows} × ${cols}`,
          spokenPrompt: 'Rakenna palkki samanlaisista paloista!',
          hint: 'Valitse samanpituisia palikoita peräkkäin!',
          explanation: `Vastaus on ${total}!`,
        };
      }
      if (difficulty <= 2) {
        return {
          id: uid(skillId),
          skillId,
          modality: 'manipulate',
          kind: 'array-builder',
          mode: 'build-array',
          rows,
          cols,
          prompt: `Rakenna ${rows} × ${cols}`,
          spokenPrompt: 'Rakenna tähtiruudukko painamalla kulmaruutua.',
          hint: 'Laske rivit alaspäin ja sarakkeet oikealle.',
          explanation: `Vastaus on ${total}!`,
        };
      }
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'array-builder',
        mode: 'count-array',
        rows,
        cols,
        answer: total,
        choices: uniqueNumberChoices(total, 4, 4, 36),
        prompt: `Montako tähteä? (${rows} × ${cols})`,
        spokenPrompt: 'Montako tähteä on ruudukossa?',
        hint: 'Laske yhden rivin tähdet ja kerro rivien määrällä.',
        explanation: `Vastaus on ${total}!`,
      };
    }

    case 'm-mult-core': {
      const a = difficulty === 1 ? randInt(2, 5) : randInt(3, 9);
      const b = difficulty === 1 ? randInt(2, 6) : randInt(3, 9);
      const prod = a * b;
      const choices = uniqueNumberChoices(prod, 4, 4, 90);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: `${a} × ${b} = ?`,
        visualArray: { rows: a, cols: b, mode: 'multiply' },
        prompt: `Paljonko on ${a} × ${b}?`,
        spokenPrompt: 'Paljonko on tämä kertolasku?',
        choices: choices.map((n) => ({ id: String(n), label: String(n) })),
        answerId: String(prod),
        hint: 'Ajattele rivejä ja tähtiä ruudukossa.',
        explanation: `Vastaus on ${prod}!`,
      };
    }

    case 'm-div-share': {
      if (
        difficulty <= 2 ||
        (preferredModality !== undefined && preferredModality !== 'recognize')
      ) {
        const divisor = difficulty === 1 ? randInt(2, 4) : randInt(2, 5);
        const quotient = difficulty === 1 ? randInt(2, 5) : randInt(2, 6);
        const dividend = divisor * quotient;
        const basketEmoji = pick(['🚀', '🧺', '🛸']);
        return {
          id: uid(skillId),
          skillId,
          modality: 'manipulate',
          kind: 'division-dealer',
          dividend,
          divisor,
          quotient,
          basketEmoji,
          prompt: `Jaa ${dividend} tähteä ${divisor} koriin!`,
          spokenPrompt: 'Jaa tähdet tasan. Paljonko tulee yhteen ryhmään?',
          hint: 'Jaa yksi tähti jokaiseen koriin vuorotellen!',
          explanation: `Vastaus on ${quotient}!`,
        };
      }
      const divisor = randInt(3, 9);
      const quotient = randInt(3, 9);
      const dividend = divisor * quotient;
      const choices = uniqueNumberChoices(quotient, 4, 1, 12);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: `${dividend} ÷ ${divisor} = ?`,
        prompt: `Paljonko on ${dividend} ÷ ${divisor}?`,
        spokenPrompt: 'Jaa tähdet tasan. Paljonko tulee yhteen ryhmään?',
        choices: choices.map((n) => ({ id: String(n), label: String(n) })),
        answerId: String(quotient),
        hint: 'Mieti kertolasku takaperin!',
        explanation: `Vastaus on ${quotient}!`,
      };
    }

    case 'm-frac-visual': {
      const denom = pick(difficulty === 1 ? [2, 3, 4] : [3, 4, 5, 6, 8]);
      const numer = randInt(1, denom - 1);
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'fraction-bar',
        denominator: denom,
        targetNumerator: numer,
        prompt: `Väritä ${numer}/${denom}`,
        spokenPrompt: `Väritä palkista ${fiPieces(numer)}!`,
        hint: 'Ylempi luku kertoo, montako palaa väritetään.',
        explanation: `${fiPieces(numer)}!`,
      };
    }

    case 'm-frac-equiv': {
      const pairs = [
        { rN: 1, rD: 2, d: 4, n: 2 },
        { rN: 1, rD: 2, d: 6, n: 3 },
        { rN: 1, rD: 2, d: 8, n: 4 },
        { rN: 1, rD: 3, d: 6, n: 2 },
        { rN: 2, rD: 3, d: 6, n: 4 },
        { rN: 3, rD: 4, d: 8, n: 6 },
        { rN: 1, rD: 4, d: 8, n: 2 },
      ];
      const chosen = pick(pairs);
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'fraction-bar',
        denominator: chosen.d,
        targetNumerator: chosen.n,
        referenceBar: { numerator: chosen.rN, denominator: chosen.rD },
        prompt: 'Väritä samanpituinen pala!',
        spokenPrompt: 'Väritä alapalkista täsmälleen yhtä pitkä pala kuin yläpalkissa.',
        hint: 'Katso mihin yläpalkin väri loppuu ja pysähdy samaan kohtaan!',
        explanation: `${fiPieces(chosen.n)}!`,
      };
    }

    case 'm-negatives': {
      const start = difficulty === 1 ? randInt(1, 5) : randInt(-4, 5);
      const jump = start > 0 ? -randInt(start + 1, start + 5) : randInt(-4, 6) || -2;
      const clampedJump = start + jump < -10 ? -start - 4 : start + jump > 10 ? 10 - start : jump;
      const ans = start + clampedJump;
      const expr = clampedJump < 0 ? `${start} − ${Math.abs(clampedJump)}` : `${start} + ${clampedJump}`;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'number-line',
        min: -10,
        max: 10,
        start,
        jump: clampedJump,
        answer: ans,
        prompt: expr,
        spokenPrompt:
          clampedJump < 0
            ? 'Hyppää lukusuoralla vasemmalle oikeaan kohtaan.'
            : 'Hyppää lukusuoralla oikealle oikeaan kohtaan.',
        hint: 'Nollan vasemmalla puolella ovat miinusluvut.',
        explanation: `Vastaus on ${ans}!`,
      };
    }

    case 'm-order-ops': {
      const templates = [
        () => {
          const a = randInt(2, 9);
          const b = randInt(2, 6);
          const c = randInt(2, 5);
          return {
            expr: `${a} + ${b} × ${c}`,
            ans: a + b * c,
            hint: 'Laske ensin kertolasku, vasta sitten yhteenlasku.',
          };
        },
        () => {
          const a = randInt(2, 6);
          const b = randInt(2, 6);
          const c = randInt(2, 5);
          return {
            expr: `(${a} + ${b}) × ${c}`,
            ans: (a + b) * c,
            hint: 'Laske ensin sulkujen sisus, sitten kertolasku.',
          };
        },
        () => {
          const b = randInt(2, 5);
          const c = randInt(2, 4);
          const a = b * c + randInt(3, 12);
          return {
            expr: `${a} − ${b} × ${c}`,
            ans: a - b * c,
            hint: 'Laske ensin kertolasku, sitten vähennyslasku.',
          };
        },
      ];
      const item = pick(templates)();
      const choices = uniqueNumberChoices(item.ans, 4, 1, 80);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: item.expr,
        prompt: 'Laske oikeassa järjestyksessä!',
        spokenPrompt: 'Laske oikeassa järjestyksessä!',
        choices: choices.map((n) => ({ id: String(n), label: String(n) })),
        answerId: String(item.ans),
        hint: item.hint,
        explanation: `Vastaus on ${item.ans}!`,
      };
    }

    case 'm-balance-add': {
      const x = randInt(2, 9);
      const a = randInt(2, 8);
      const b = x + a;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'balance-scale',
        coef: 1,
        leftConst: a,
        rightConst: b,
        answer: x,
        choices: uniqueNumberChoices(x, 4, 1, 14),
        prompt: 'Mikä on x?',
        spokenPrompt: 'Pidä vaaka tasapainossa ja selvitä, kuinka monta timanttia salainen kristalli painaa!',
        hint: 'Poista timantteja molemmilta puolilta, kunnes salainen kristalli jää yksin.',
        explanation: `Vastaus on ${x}!`,
      };
    }

    case 'm-balance-mult': {
      const coef = randInt(2, 4);
      const x = randInt(2, 7);
      const right = coef * x;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'balance-scale',
        coef,
        leftConst: 0,
        rightConst: right,
        answer: x,
        choices: uniqueNumberChoices(x, 4, 1, 12),
        prompt: 'Mikä on yksi x?',
        spokenPrompt: 'Jaa molemmat puolet tasan, niin löydät yhden kristallin arvon!',
        hint: 'Paina jakonappia jakaaksesi molemmat vaakakupit tasan.',
        explanation: `Vastaus on ${x}!`,
      };
    }

    case 'm-two-step-eq': {
      const coef = randInt(2, 4);
      const x = randInt(2, 6);
      const leftConst = randInt(2, 7);
      const rightConst = coef * x + leftConst;
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'balance-scale',
        coef,
        leftConst,
        rightConst,
        answer: x,
        choices: uniqueNumberChoices(x, 4, 1, 12),
        prompt: 'Selvitä x!',
        spokenPrompt: 'Ota ensin timantit pois molemmilta puolilta ja jaa sitten tasan!',
        hint: 'Poista ensin ylimääräiset timantit ja jaa lopuksi tasan.',
        explanation: `Vastaus on ${x}!`,
      };
    }

    case 'm-patterns-func':
    default: {
      let examples: Array<{ input: number; output: number }>;
      let testInput: number;
      let ans: number;
      let choices: number[];
      let ruleBadge: string;

      if (difficulty === 1) {
        const c = pick([2, 3, 5]);
        const ins = [1, 2, 4];
        testInput = randInt(5, 8);
        ans = testInput + c;
        examples = ins.map((input) => ({ input, output: input + c }));
        choices = uniqueNumberChoices(ans, 4, 2, 20);
        ruleBadge = `+ ${c}`;
      } else if (difficulty === 2) {
        const m = pick([2, 3]);
        const ins = [1, 2, 3];
        testInput = randInt(4, 6);
        ans = m * testInput;
        examples = ins.map((input) => ({ input, output: m * input }));
        choices = uniqueNumberChoices(ans, 4, 4, 25);
        ruleBadge = `× ${m}`;
      } else {
        const m = randInt(2, 4);
        const c = randInt(1, 5);
        const ins = [2, 3, 5];
        testInput = randInt(6, 9);
        ans = m * testInput + c;
        examples = ins.map((input) => ({ input, output: m * input + c }));
        choices = uniqueNumberChoices(ans, 4, 5, 50);
        ruleBadge = `× ${m} + ${c}`;
      }

      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'rule-machine',
        examples,
        testInput,
        answer: ans,
        choices,
        ruleBadge,
        prompt: 'Kokeile konetta ja arvaa!',
        spokenPrompt: 'Pudota lukuja koneeseen ja arvaa salainen sääntö!',
        hint: 'Paina vasemman puolen lukuja ja katso mitä kone tekee niille!',
        explanation: `Vastaus on ${ans}!`,
      };
    }
  }
}
