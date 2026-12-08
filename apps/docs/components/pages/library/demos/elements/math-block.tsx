"use client";

import { useStoryPhases } from "@/components/demo/hooks/use-demo";
import {
  Frac,
  MathBlock,
  Sub,
  Sup,
  type MathStep,
} from "@/components/assistant-ui/elements/math-block";

const PHASES = [900, 900, 0] as const;

export function MathBlockLive() {
  const { phase } = useStoryPhases(PHASES);

  const steps = [
    {
      expression: (
        <>
          p(x) ={" "}
          <Frac
            over={<>1</>}
            under={
              <>
                1 + e<Sup>−x</Sup>
              </>
            }
          />
        </>
      ),
      note: "the logistic",
    },
    {
      expression: <>p′(x) = p(x)·(1 − p(x))</>,
    },
    {
      expression: (
        <>
          max<Sub>x</Sub> p′(x) = 0.25 at x = 0
        </>
      ),
      note: "steepest at the midpoint",
    },
  ];

  return (
    <MathBlock
      label="derivation"
      steps={steps}
      visibleSteps={Math.min(phase + 1, steps.length)}
    />
  );
}

const LOGISTIC: readonly MathStep[] = [
  {
    expression: (
      <>
        p(x) ={" "}
        <Frac
          over={<>1</>}
          under={
            <>
              1 + e<Sup>−x</Sup>
            </>
          }
        />
      </>
    ),
    note: "the logistic",
  },
  {
    expression: <>p′(x) = p(x)·(1 − p(x))</>,
    note: "its derivative",
  },
  {
    expression: (
      <>
        max<Sub>x</Sub> p′(x) = 0.25 at x = 0
      </>
    ),
    note: "steepest at the midpoint",
  },
];

const BARE: readonly MathStep[] = [
  {
    expression: (
      <>
        (a + b)<Sup>2</Sup> = a<Sup>2</Sup> + 2ab + b<Sup>2</Sup>
      </>
    ),
  },
];

const LONG: readonly MathStep[] = [
  {
    expression: (
      <>
        L(θ) = −
        <Frac over={<>1</>} under={<>N</>} />Σ<Sub>i=1</Sub>
        <Sup>N</Sup> [ y<Sub>i</Sub> log σ(θ<Sup>T</Sup>x<Sub>i</Sub>) + (1 − y
        <Sub>i</Sub>) log(1 − σ(θ<Sup>T</Sup>x<Sub>i</Sub>)) ] + λ‖θ‖
        <Sub>2</Sub>
        <Sup>2</Sup>
      </>
    ),
    note: "regularized cross-entropy over N examples",
  },
  {
    expression: (
      <>
        ∇<Sub>θ</Sub>L = <Frac over={<>1</>} under={<>N</>} /> X<Sup>T</Sup>
        (σ(Xθ) − y) + 2λθ
      </>
    ),
    note: "its gradient, which scrolls when it is wider than the card",
  },
];

export function MathBlockStreaming() {
  return <MathBlock label="derivation" steps={LOGISTIC} visibleSteps={1} />;
}

export function MathBlockComplete() {
  return (
    <MathBlock
      label="derivation"
      steps={LOGISTIC}
      visibleSteps={LOGISTIC.length}
    />
  );
}

export function MathBlockNoLabel() {
  return <MathBlock steps={BARE} visibleSteps={1} />;
}

export function MathBlockLongExpression() {
  return <MathBlock label="loss" steps={LONG} visibleSteps={LONG.length} />;
}
