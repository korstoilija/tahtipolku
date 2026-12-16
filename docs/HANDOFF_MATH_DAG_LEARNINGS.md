# Handoff: Learnings from *Rakenteesta Laskentaan* → `Sketches/learning`

> **Source project:** `/Users/viljamivirolainen/Projects/math-for-kids` (16 print-ready B&W A4 sheets `M0`–`M7b`, 22-node Learning DAG `curriculum_dag.json`, 1-page Parent Cheat Sheet, verified at `0/16` Primal–Dual Equilibrium across 5 adversarial vectors).  
> **Target project:** `/Users/viljamivirolainen/Sketches/learning` (`src/engine/curriculum.ts`, `fireEngine.ts`, `SkillTreeCanvas.tsx`, `src/challenges/mathGenerators.ts`).

---

## 1. Architecture Decision: Split Math, Reading, and Writing into Separate Apps

Mixing `Domain = 'math' | 'reading'` (`mathGenerators.ts` + `readingGenerators.ts` + Finnish TTS audio) inside a single child-facing app adds visual noise, engineering complexity, and **task-switching cognitive load (DCCS perseveration)** for a 4-year-old.

- **Keep it radically simple:** **Math**, **Reading**, and **Writing** should be **three separate, single-purpose apps** (sharing at most the tiny pure-TS `fireEngine.ts` + `scheduler.ts` core if desired — never mixed in one child home screen or `SKILLS` tree).
- **In `Sketches/learning` (Math App):** Remove `Domain = 'reading'`, `readingGenerators.ts`, domain filters, and TTS-dependent reading UI so the app becomes a **100% zero-prose, visual-first structural math playground**.

---

## 2. Upgrade `curriculum.ts` from Linear Arithmetic → 5-Branch Structural Math DAG

`Sketches/learning` already has the exact right engine (`SkillNode` + FIRe `prerequisites: { id, weight }[]` + `SkillTreeCanvas.tsx`). Drop in the verified **22-node structural DAG** shipped alongside this doc in `docs/curriculum_dag.json` (`16` built sheets + `6` frontier nodes):

| Branch (`col` lane) | Ready Spine (`requires →`) | Frontier Nodes (`F1–F6`) |
| :--- | :--- | :--- |
| **0 · Space & Graphs** | `M0 → M7a` (Map Coloring `χ=2,3,4`), `M0 → M7b` (Eulerian One-Stroke), `M2a → M2b` (Domino Tiling) | `F2` Mirror Symmetry (`M0 → F2`) |
| **1 · Parity & Bases** | `M1a → M2a` (Parity) `→ M4a` (`1←2` Binary) `→ M4b` (`1→2` & `1←3`) `→ M4c` (`1←10` Decimal Bridge!) | — |
| **2 · Sets & Combos** | `M0` (Root: `0–10`, `+`, `×2`) `→ M1a` (Bijections `=`, `≠`) `→ M6b` (Combinatorics & Pigeonhole) | `F3` Logic & Venn `AND/NOT` (`M1a → F3`) |
| **3 · Parts & Algebra** | `M1a → M1b` (Dot Partitions) `→ M3a` (Balance Scales) `→ M3b` (2-Equation Systems) | `F5` Visual Subtraction (`M1b → F5`), `F1` Tilted Scales `< >` (`M3a → F1`) |
| **4 · Integers & Machines** | `M0 → M5a` (Elevator `−5..+10`) `→ M5b` (4-Stop Clock `mod 4`); `M1b → M6a` (Function Machines) | `F4` 2D Coordinates (`M5a → F4`), `F6` Growing Sequences (`M6a → F6`) |

**Key DAG insights to preserve in `curriculum.ts` & `fireEngine.ts`:**
- **Parallel unlocks right after `M0`:** `M7a`, `M7b`, `M5a`, `M1a`, and `F2` unlock immediately — never gate spatial/graph/integer play behind arithmetic mastery.
- **Ungate `M6b` (Combinatorics):** Depends on `M1a` (`≠`), NOT on `M6a` (Functions).
- **Binary (`1←2`) → Base-3 (`1←3`) → Decimal Bridge (`1←10`):** Teaching `1←2` first lets 4 dots trigger a chain explosion (`0 1 0 0`); then `M4c` (`1←10` with `2×5` ten-frames) turns familiar decimal numbers (`10, 13, 21, 14`) into an instant *Aha!* bridge.
- **Map our 12 `bridges` directly to FIRe implicit-credit weights** in `fireEngine.ts` (e.g., `M2a ⇢ M7b` parity→Euler odd corners, `M4a ⇢ M6b` binary→$2^3$ towers, `M3a ⇢ M6a` balance unknown ↔ inverse machine, `M7a ⇢ M7b` planar $K_4$ duality).

---

## 3. Pedagogical & Interaction Invariants (Battle-Tested by Primal–Dual Falsification)

Every puzzle generator in `src/challenges/mathGenerators.ts` should enforce these **5 verified invariants**:

1. **4-Beat Discovery Loop per Skill:**
   - **Oivallus (1 silent worked example):** Show `input → output` visually with zero text/lecture so she infers the rule herself. Define BOTH positive and negative cases when needed (e.g., `=` AND `≠` on `M1a`; color-reuse `A/B/A/B` AND shared-border `✗` on `M7a`; double-trace `①→/②← ✗` on `M7b`).
   - **Haasteet (4 escalating items max per round):** Age-4 working memory holds 1–2 chunks; 4 spacious steps beat 6–10 drills every time.
   - **Ansa (*"Mahdoton!"* — 1 deliberate impossibility trap):** Add a dedicated **"Mahdoton!" / Stop-Hand button** inside `FlowView.tsx`! Spotting an unsolvable contradiction sparks huge delight — and **every trap MUST be loophole-proof** (e.g., use fraction-proof `△○ = △○○` instead of `2△ = 3` which is solvable as `1½`; use `0..4` shaft with star at `3` so `±2` visibly leaps *over* `3` instead of clamping on the ceiling; lock `[0]` in ones place instead of crossing out the box).
   - **Tee oma (*"Huijaa minua!"* — Sandbox/Create Mode):** Pre-seed 1 light starter object so there is zero blank-page paralysis, letting her build a puzzle to stump her parent.
2. **Zero Unintroduced Concepts + Explicit `Number ↔ Dots` Mapping:** Even when a child recognizes `0–10+`, always anchor numerals visually (`0` = empty dashed box, `2×5` ten-frame bundles for `10/13/21`, counted `①②③④` hop ticks for `↓4`/`↻3`, hollow dot groups under function inputs/outputs).
3. **Zero Silent Mid-Round Rule Switches (DCCS Guard):** Whenever a challenge flips direction or base (`↻ → ↺`, `1←2 → 1←3`, `1←10 → 1→10`), wrap the new operator in an unmistakable bold rule-switch banner + visual starter cue.
4. **Low Motor Load:** Prefer tapping/circling/dragging manipulatives over typing negative signs or multi-digit numbers (e.g., tapping floor `−3` on the elevator counts as the answer).
5. **Nordic-Airy Visual Minimalism (55–65% Whitespace):**
   - Kill nested box-in-box cages — use Gestalt proximity and whisper-light hairlines (`#d0d0d0`) instead of borders around everything.
   - Enforce a strict **3-tier visual hierarchy** (Tier 1 bold interactive objects > Tier 2 connectors/scales > Tier 3 quiet chrome) and **zero repeated rule badges** once a rule is established.
   - On `SkillTreeCanvas.tsx`: keep ready spines unobstructed and place frontier `?` nodes at branch tips/spurs with **0 crossing prerequisite edges**.

---

## 4. Recommended Next Steps in `Sketches/learning`

1. **Archive / extract reading** (`readingGenerators.ts`, phonics audio) into its own repo or branch so `Sketches/learning` becomes pure Math.
2. **Load `docs/curriculum_dag.json`** into `src/engine/curriculum.ts` (keeping `m-subitize`/`m-count-10` as optional quick warmup or folding into `M0`).
3. **Add the `Ansa` ("Mahdoton!" stop-hand) mechanic** to `FlowView.tsx` + `mathGenerators.ts` — it's the highest-leverage differentiator over standard kids math apps.
4. **Run an adversarial falsifier pass** on every new generator (zero-prose misread, mathematical loopholes, motor/cognitive load, visual clutter, prerequisite order) before shipping it to the iPad.
