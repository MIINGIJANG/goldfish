import { type MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@toss/tds-mobile';
import { animalIndex, findAnimal } from './animals';
import { COLORS, ENABLED_MODE_IDS, MODES, type Mode, type ModeId, getMode, symbolLabel } from './modes';
import { CORRECT_MS, LEAD_MS, LIVES, ON_MS, READY_MS, STEP_MS, WRONG_MS, makeSequence, showDuration } from './game';
import { haptic, onBack, shareResult } from './sdk';
import { attachBanner, isTestAd } from './ads';
import { drawResultCard, saveCardImage } from './shareCard';

type Phase = 'home' | 'ready' | 'show' | 'input' | 'feedback' | 'result';

interface Feedback {
  correct: boolean;
  answer: string;
  typed: string;
}

// 받침에 맞춰 조사를 골라요. (자리를 / 칸을, 자리예요 / 칸이에요)
const objectParticle = (unit: string) => (unit === '칸' ? '을' : '를');
const copula = (unit: string) => (unit === '칸' ? '이에요' : '예요');

export default function App({ modeIds = ENABLED_MODE_IDS }: { modeIds?: ModeId[] }) {
  const modes = MODES.filter((m) => modeIds.includes(m.id));
  const [modeId, setModeId] = useState<ModeId>(modes[0]?.id ?? 'number');
  const mode = getMode(modeId);
  const [phase, setPhase] = useState<Phase>('home');
  const [length, setLength] = useState(mode.start);
  const [target, setTarget] = useState('');
  const [typed, setTyped] = useState('');
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [round, setRound] = useState(0); // 화면 전환 애니메이션을 다시 시작하는 키
  const timer = useRef<number | undefined>(undefined);
  const backOverride = useRef<(() => boolean) | null>(null); // 공유 시트처럼 먼저 닫아야 할 게 있으면 써요
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  }, []);
  const phaseRef = useRef<Phase>('home');
  phaseRef.current = phase;
  const modeRef = useRef<Mode>(mode);
  modeRef.current = mode;

  const clearTimer = () => window.clearTimeout(timer.current);

  const goHome = useCallback(() => {
    clearTimer();
    setPhase('home');
  }, []);

  // 처음 화면이 아닐 때만 뒤로가기를 가로채요.
  useEffect(() => {
    if (phase === 'home') return undefined;
    return onBack(() => {
      if (backOverride.current?.()) return;
      goHome();
    });
  }, [phase, goHome]);

  useEffect(() => clearTimer, []);

  const startRound = useCallback((len: number) => {
    const current = modeRef.current;
    setLength(len);
    setTarget(makeSequence(current, len));
    setTyped('');
    setRound((r) => r + 1);
    setPhase('ready');
    clearTimer();
    timer.current = window.setTimeout(() => {
      haptic('softMedium');
      setPhase('show');
      timer.current = window.setTimeout(() => setPhase('input'), showDuration(current, len));
    }, READY_MS);
  }, []);

  // 문제를 보여주는 중에 앱을 나갔다 오면, 같은 길이로 새 문제를 다시 보여줘요.
  const lengthRef = useRef(length);
  lengthRef.current = length;
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (phaseRef.current === 'ready' || phaseRef.current === 'show') startRound(lengthRef.current);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [startRound]);

  const startGame = () => {
    haptic('tap');
    setLives(LIVES);
    setScore(0);
    startRound(modeRef.current.start);
  };

  const finish = (finalScore: number) => {
    setScore(finalScore);
    setRound((r) => r + 1);
    haptic(animalIndex(finalScore, mode) >= 4 ? 'confetti' : 'success');
    setPhase('result');
  };

  const submit = () => {
    if (phase !== 'input' || typed.length !== length) return;
    const correct = typed === target;
    haptic(correct ? 'success' : 'wiggle');
    setFeedback({ correct, answer: target, typed });
    setPhase('feedback');
    clearTimer();

    if (correct) {
      const newScore = length;
      setScore(newScore);
      timer.current = window.setTimeout(() => {
        if (length >= mode.max) finish(newScore);
        else startRound(length + 1);
      }, CORRECT_MS);
      return;
    }

    const remaining = lives - 1;
    setLives(remaining);
    timer.current = window.setTimeout(() => {
      if (remaining <= 0) finish(score);
      else startRound(length);
    }, WRONG_MS);
  };

  const press = (key: string) => {
    if (phase !== 'input') return;
    haptic('tickWeak');
    if (key === 'del') {
      setTyped((prev) => prev.slice(0, -1));
      return;
    }
    setTyped((prev) => {
      if (prev.length >= length) return prev;
      // 위치 모드는 한 칸을 두 번 고를 수 없어요.
      if (mode.id === 'position' && prev.includes(key)) return prev;
      return prev + key;
    });
  };

  const level = length - mode.start + 1;

  return (
    <div className="app">
      {phase === 'home' && (
        <Home
          mode={mode}
          modes={modes}
          onSelect={(id) => {
            haptic('tickWeak');
            setModeId(id);
          }}
          onStart={startGame}
        />
      )}
      {(phase === 'ready' || phase === 'show' || phase === 'input') && (
        <main className="screen" key={`play-${round}`}>
          <Status mode={mode} level={level} length={length} lives={lives} />
          {phase === 'ready' && <Ready mode={mode} level={level} length={length} />}
          {phase === 'show' &&
            (mode.id === 'number' ? (
              <Show mode={mode} length={length} target={target} />
            ) : (
              <SequenceShow mode={mode} target={target} />
            ))}
          {phase === 'input' &&
            (mode.id === 'number' ? (
              <Input length={length} typed={typed} onPress={press} onSubmit={submit} />
            ) : (
              <BoardInput mode={mode} length={length} typed={typed} onPress={press} onSubmit={submit} />
            ))}
        </main>
      )}
      {phase === 'feedback' && feedback && (
        <FeedbackView mode={mode} feedback={feedback} lives={lives} length={length} />
      )}
      {phase === 'result' && (
        <Result
          key={`result-${round}`}
          mode={mode}
          score={score}
          onRetry={startGame}
          onHome={goHome}
          onToast={showToast}
          backOverride={backOverride}
        />
      )}
      <div className="toast-area" role="status" aria-live="polite">
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}

function Home({
  mode,
  modes,
  onSelect,
  onStart,
}: {
  mode: Mode;
  modes: Mode[];
  onSelect: (id: ModeId) => void;
  onStart: () => void;
}) {
  return (
    <main className="screen enter">
      <section className="hero">
        <div className="parade" aria-hidden>
          {['🐟', '🐶', '🐬', '🐘', '🐵'].map((emoji, i) => (
            <span key={emoji} style={{ animationDelay: `${i * 70}ms` }}>
              {emoji}
            </span>
          ))}
        </div>
        <h1 className="title">
          내 기억력은
          <br />
          어떤 동물일까?
        </h1>
        <p className="subtitle">
          {mode.id === 'number'
            ? `잠깐 보이는 숫자를 기억해서 입력해 보세요. ${mode.start}자리부터 시작해서 맞힐 때마다 한 자리씩 늘어나요. 두 번 틀리면 끝나요.`
            : `켜지는 순서를 기억해서 똑같이 눌러 보세요. 맞힐 때마다 하나씩 늘어나요. 두 번 틀리면 끝나요.`}
        </p>
      </section>

      {modes.length > 1 && (
        <div className="modes" role="radiogroup" aria-label="테스트 종류">
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={item.id === mode.id}
              className={`mode ${item.id === mode.id ? 'selected' : ''}`}
              onClick={() => onSelect(item.id)}
            >
              <span className="mode-icon" aria-hidden>
                {item.icon}
              </span>
              <span className="mode-text">
                <strong>{item.name}</strong>
                <small>{item.desc}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="bottom">
        <Button display="full" size="xlarge" onClick={onStart}>
          {modes.length > 1 ? `${mode.name} 시작하기` : '테스트 시작하기'}
        </Button>
      </div>
    </main>
  );
}

function Status({ mode, level, length, lives }: { mode: Mode; level: number; length: number; lives: number }) {
  return (
    <div className="status">
      <span className="badge">
        {level}단계 · {length}
        {mode.unit}
      </span>
      <span className="lives" role="img" aria-label={`남은 기회 ${lives}번`}>
        {Array.from({ length: LIVES }, (_, i) => (
          <span key={i} className={i < lives ? 'heart' : 'heart lost'}>
            {i < lives ? '❤️' : '🤍'}
          </span>
        ))}
      </span>
    </div>
  );
}

function Ready({ mode, level, length }: { mode: Mode; level: number; length: number }) {
  const text =
    mode.id === 'number'
      ? `${length}자리 숫자가 나와요`
      : `${mode.noun} ${length}${mode.unit}가 차례로 켜져요`;
  return (
    <div className="ready" role="status">
      <p className="ready-level">{level}단계</p>
      <p className="ready-text">{text}</p>
    </div>
  );
}

function Digits({ value, length, typed }: { value: string; length: number; typed?: boolean }) {
  const cols = length > 8 ? Math.ceil(length / 2) : length;
  return (
    <div
      className={`number ${typed ? 'typed' : ''}`}
      style={{ ['--cols' as string]: cols }}
      role={typed ? undefined : 'img'}
      aria-label={typed ? undefined : value.split('').join(' ')}
    >
      {Array.from({ length }, (_, i) => {
        const ch = value[i];
        return (
          <span
            key={i}
            className={`digit ${ch ? 'filled' : 'empty'} ${typed && i === value.length ? 'cursor' : ''}`}
            style={typed ? undefined : { animationDelay: `${i * 40}ms` }}
            aria-hidden={typed ? undefined : true}
          >
            {ch ?? ''}
          </span>
        );
      })}
    </div>
  );
}

function Show({ mode, length, target }: { mode: Mode; length: number; target: string }) {
  return (
    <section className="stage">
      <p className="hint">이 숫자를 기억하세요</p>
      <Digits value={target} length={length} />
      <div className="timebar" aria-hidden>
        <div className="timebar-fill" style={{ animationDuration: `${showDuration(mode, length)}ms` }} />
      </div>
    </section>
  );
}

// 색깔·위치 모드: 하나씩 켜서 보여줘요.
function SequenceShow({ mode, target }: { mode: Mode; target: string }) {
  const [lit, setLit] = useState(-1);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const ids: number[] = [];
    for (let i = 0; i < target.length; i += 1) {
      ids.push(
        window.setTimeout(() => {
          setLit(i);
          setShown(i + 1);
          haptic('tickMedium');
        }, LEAD_MS + i * STEP_MS),
      );
      ids.push(window.setTimeout(() => setLit(-1), LEAD_MS + i * STEP_MS + ON_MS));
    }
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [target]);
  const active = lit >= 0 ? target[lit] : null;
  return (
    <section className="stage board-stage">
      <p className="hint">켜지는 순서를 기억하세요</p>
      <Board mode={mode} active={active} />
      <div className="dots" aria-hidden>
        {Array.from({ length: target.length }, (_, i) => (
          <i key={i} className={i < shown ? 'on' : ''} />
        ))}
      </div>
      <p className="sr-only" aria-live="assertive">
        {active !== null ? `${lit + 1}번째, ${symbolLabel(mode, active)}` : ''}
      </p>
    </section>
  );
}

// 색깔 4개(2×2) 또는 위치 9칸(3×3) 판이에요. onPress가 있으면 누를 수 있어요.
function Board({
  mode,
  active,
  typed = '',
  onPress,
  full = false,
}: {
  mode: Mode;
  active: string | null;
  typed?: string;
  onPress?: (key: string) => void;
  full?: boolean;
}) {
  const [flash, setFlash] = useState<{ key: string; n: number } | null>(null);
  const tap = (key: string) => {
    if (!onPress) return;
    onPress(key);
    setFlash((prev) => ({ key, n: (prev?.n ?? 0) + 1 }));
  };
  const lit = (key: string) => active === key || flash?.key === key;

  if (mode.id === 'color') {
    return (
      <div className={`pads ${onPress ? 'input' : 'watch'}`}>
        {COLORS.map((color, i) => {
          const key = String(i);
          const content = (
            <>
              <span className="pad-mark" aria-hidden>
                {color.mark}
              </span>
              <span className="pad-name">{color.name}</span>
            </>
          );
          const style = { ['--pad' as string]: color.hex, ['--ink' as string]: color.ink };
          return onPress ? (
            <button
              key={key}
              type="button"
              className={`pad ${lit(key) ? 'lit' : ''}`}
              style={style}
              disabled={full}
              onClick={() => tap(key)}
              onAnimationEnd={() => setFlash(null)}
              data-flash={flash?.key === key ? flash.n : undefined}
            >
              {content}
            </button>
          ) : (
            <span key={key} className={`pad ${lit(key) ? 'lit' : ''}`} style={style} aria-hidden>
              {content}
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`grid9 ${onPress ? 'input' : 'watch'}`}>
      {Array.from({ length: 9 }, (_, i) => {
        const key = String(i);
        const order = typed.indexOf(key);
        const picked = order !== -1;
        return onPress ? (
          <button
            key={key}
            type="button"
            className={`cell ${picked ? 'picked' : ''} ${lit(key) ? 'lit' : ''}`}
            disabled={picked || full}
            aria-label={picked ? `${i + 1}번 칸, ${order + 1}번째로 고름` : `${i + 1}번 칸`}
            onClick={() => tap(key)}
            onAnimationEnd={() => setFlash(null)}
          >
            {picked ? order + 1 : ''}
          </button>
        ) : (
          <span key={key} className={`cell ${lit(key) ? 'lit' : ''}`} aria-hidden />
        );
      })}
    </div>
  );
}

// 고른 색깔·위치를 순서대로 보여주는 칸이에요.
function SymbolChip({ mode, symbol, wrong }: { mode: Mode; symbol: string; wrong?: boolean }) {
  if (mode.id === 'number') return <span className={wrong ? 'wrong' : ''}>{symbol}</span>;
  if (mode.id === 'color') {
    const color = COLORS[Number(symbol)];
    return (
      <span className={`chip color ${wrong ? 'wrong' : ''}`} style={{ ['--pad' as string]: color.hex, ['--ink' as string]: color.ink }} title={color.name}>
        <span aria-hidden>{color.mark}</span>
      </span>
    );
  }
  return <span className={`chip pos ${wrong ? 'wrong' : ''}`}>{Number(symbol) + 1}</span>;
}

function SymbolSlots({ mode, value, length }: { mode: Mode; value: string; length: number }) {
  return (
    <div className="slots" aria-hidden>
      {Array.from({ length }, (_, i) =>
        value[i] !== undefined ? (
          <SymbolChip key={i} mode={mode} symbol={value[i]} />
        ) : (
          <span key={i} className={`chip empty ${i === value.length ? 'cursor' : ''}`} />
        ),
      )}
    </div>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

function Input({
  length,
  typed,
  onPress,
  onSubmit,
}: {
  length: number;
  typed: string;
  onPress: (key: string) => void;
  onSubmit: () => void;
}) {
  const full = typed.length === length;
  return (
    <>
      <section className="stage">
        <p className="hint">방금 본 숫자를 입력하세요</p>
        <Digits value={typed} length={length} typed />
        <p className="count" aria-live="polite">
          {typed.length} / {length}
        </p>
      </section>
      <div className="keypad">
        {KEYS.map((key, index) =>
          key === '' ? (
            <span key={index} />
          ) : (
            <button
              key={key}
              type="button"
              className={`key ${key === 'del' ? 'del' : ''}`}
              onClick={() => onPress(key)}
              disabled={key === 'del' ? typed.length === 0 : full}
              aria-label={key === 'del' ? '하나 지우기' : key}
            >
              {key === 'del' ? '⌫' : key}
            </button>
          ),
        )}
      </div>
      <div className="bottom">
        <Button display="full" size="xlarge" disabled={!full} onClick={onSubmit}>
          확인
        </Button>
      </div>
    </>
  );
}

function BoardInput({
  mode,
  length,
  typed,
  onPress,
  onSubmit,
}: {
  mode: Mode;
  length: number;
  typed: string;
  onPress: (key: string) => void;
  onSubmit: () => void;
}) {
  const full = typed.length === length;
  return (
    <>
      <section className="stage board-stage">
        <p className="hint">켜진 순서대로 눌러 주세요</p>
        <SymbolSlots mode={mode} value={typed} length={length} />
        <p className="count" aria-live="polite">
          {typed.length} / {length}
          {typed.length > 0 && <span className="sr-only">, 마지막 {symbolLabel(mode, typed[typed.length - 1])}</span>}
        </p>
        <Board mode={mode} active={null} typed={typed} onPress={onPress} full={full} />
      </section>
      <div className="bottom">
        <div className="row">
          <Button
            display="full"
            size="xlarge"
            variant="weak"
            color="dark"
            disabled={typed.length === 0}
            onClick={() => onPress('del')}
          >
            하나 지우기
          </Button>
          <Button display="full" size="xlarge" disabled={!full} onClick={onSubmit}>
            확인
          </Button>
        </div>
      </div>
    </>
  );
}

function FeedbackView({
  mode,
  feedback,
  lives,
  length,
}: {
  mode: Mode;
  feedback: Feedback;
  lives: number;
  length: number;
}) {
  if (feedback.correct) {
    return (
      <main className="screen center enter" role="status">
        <div className="check" aria-hidden>
          <svg viewBox="0 0 52 52">
            <circle cx="26" cy="26" r="24" />
            <path d="M15 27l7 7 15-15" />
          </svg>
        </div>
        <h2 className="feedback-title">정답이에요!</h2>
        <p className="muted">
          {length >= mode.max ? '끝까지 다 맞혔어요' : `다음은 ${length + 1}${mode.unit}${copula(mode.unit)}`}
        </p>
      </main>
    );
  }
  const answerText = feedback.answer.split('').map((s) => symbolLabel(mode, s)).join(', ');
  const typedText = feedback.typed.split('').map((s) => symbolLabel(mode, s)).join(', ');
  return (
    <main className="screen center enter" role="status">
      <div className="feedback-emoji shake" aria-hidden>
        😵
      </div>
      <h2 className="feedback-title">아쉬워요</h2>
      <div className="compare">
        <div className="compare-row">
          <span>정답</span>
          <strong className="chips" aria-label={answerText}>
            {feedback.answer.split('').map((s, i) => (
              <SymbolChip key={i} mode={mode} symbol={s} />
            ))}
          </strong>
        </div>
        <div className="compare-row">
          <span>내 답</span>
          <strong className="chips" aria-label={typedText}>
            {feedback.typed.split('').map((s, i) => (
              <SymbolChip key={i} mode={mode} symbol={s} wrong={s !== feedback.answer[i]} />
            ))}
          </strong>
        </div>
      </div>
      <p className="muted">
        {lives > 0 ? `기회가 ${lives}번 남았어요. 같은 길이로 한 번 더 해볼게요` : '결과를 보여드릴게요'}
      </p>
    </main>
  );
}

function Result({
  mode,
  score,
  onRetry,
  onHome,
  onToast,
  backOverride,
}: {
  mode: Mode;
  score: number;
  onRetry: () => void;
  onHome: () => void;
  onToast: (message: string) => void;
  backOverride: MutableRefObject<(() => boolean) | null>;
}) {
  const animal = findAnimal(score, mode);
  const avg = mode.humanAverage;
  const barMax = Math.min(mode.max, 12);
  const pct = (n: number) => `${(Math.min(n, barMax) / barMax) * 100}%`;
  let humanText = '';
  if (avg !== undefined) {
    // 위치 모드 평균은 5~6칸이라서 5칸과 6칸을 모두 '평균만큼'으로 봐요.
    const top = mode.id === 'position' ? 6 : avg;
    if (score > top) humanText = `사람 평균보다 ${score - top}${mode.unit} 더 기억했어요`;
    else if (score >= avg) humanText = '사람 평균만큼 기억했어요';
    else humanText = `사람 평균까지 ${avg - score}${mode.unit} 남았어요`;
  }
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setFilled(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const [sheet, setSheet] = useState<{ image: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const shareText = `나는 ${mode.noun} ${score}${mode.unit}${objectParticle(mode.unit)} 기억해서 ${animal.emoji} ${animal.name}급 기억력이 나왔어! 너는 어떤 동물이야?`;

  // 공유 시트가 열려 있으면 뒤로가기로 시트부터 닫아요.
  useEffect(() => {
    backOverride.current = sheet
      ? () => {
          setSheet(null);
          return true;
        }
      : null;
    return () => {
      backOverride.current = null;
    };
  }, [sheet, backOverride]);

  const openShare = () => {
    haptic('tap');
    setSheet({ image: drawResultCard(animal, score, mode) });
  };

  const onSaveImage = async () => {
    if (!sheet?.image || saving) return;
    setSaving(true);
    const outcome = await saveCardImage(sheet.image, `memory-animal-${mode.id}-${score}.png`);
    setSaving(false);
    if (outcome === 'saved') {
      haptic('success');
      onToast('사진첩에 결과 카드를 저장했어요');
    } else if (outcome === 'downloaded') {
      onToast('결과 카드를 저장했어요');
    } else if (outcome === 'preview') {
      onToast('미리보기에서는 저장이 안 돼요. 토스앱에서는 사진첩에 저장돼요');
    } else if (outcome === 'failed') {
      onToast('이미지를 저장하지 못했어요. 링크로 공유해 보세요');
    }
  };

  const onShareLink = async () => {
    haptic('tap');
    const ok = await shareResult(shareText);
    if (!ok) onToast('지금은 공유할 수 없어요. 잠시 뒤에 다시 해 주세요');
  };

  return (
    <main className="screen result enter">
      <section className="result-hero" style={{ background: animal.color }}>
        <p className="result-label">{mode.name} 결과, 내 기억력은</p>
        <div className="result-emoji" aria-hidden>
          {animal.emoji}
        </div>
        <h1 className="title">{animal.name}급</h1>
        <p className="result-title">{animal.title}</p>
      </section>

      <div className="card">
        <div className="score-row">
          <span>기억한 {mode.noun}</span>
          <strong>
            {score}
            {mode.unit}
          </strong>
        </div>

        {avg !== undefined ? (
          <>
            <div className="bar" role="img" aria-label={`내 기록 ${score}${mode.unit}, 사람 평균 ${mode.humanLabel}`}>
              <div className="bar-fill" style={{ width: filled ? pct(score) : '0%' }} />
              <span className="bar-mark" style={{ left: pct(avg) }}>
                <i />
                <em>사람 평균 {mode.humanLabel}</em>
              </span>
            </div>
            <p className="human">{humanText}</p>
          </>
        ) : (
          <p className="human soft">색깔 순서는 연구로 알려진 사람 평균이 없어서 동물 단계로만 보여드려요.</p>
        )}
      </div>

      <BannerAd />

      <p className="disclaimer">
        {mode.humanSource ? `${mode.humanSource} ` : ''}동물 비교는 재미로 보는 비유예요. 동물의 실제 기억력을 잰 결과는
        아니에요.
      </p>

      <div className="bottom actions">
        <Button display="full" size="xlarge" onClick={onRetry}>
          다시 도전하기
        </Button>
        <div className="row">
          <Button display="full" size="large" variant="weak" onClick={openShare}>
            친구에게 공유하기
          </Button>
          <Button display="full" size="large" variant="weak" color="dark" onClick={onHome}>
            처음으로
          </Button>
        </div>
      </div>

      {sheet && (
        <div className="sheet-dim" onClick={() => setSheet(null)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="결과 공유하기"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" aria-hidden />
            <h2 className="sheet-title">결과 카드로 공유해 보세요</h2>
            {sheet.image ? (
              <img
                className="sheet-image"
                src={`data:image/png;base64,${sheet.image}`}
                alt={`${mode.name} ${score}${mode.unit}, ${animal.name}급 결과 카드`}
              />
            ) : (
              <p className="muted empty-note">이 기기에서는 이미지를 만들 수 없어요. 링크로 공유해 주세요.</p>
            )}
            <div className="sheet-actions">
              {sheet.image && (
                <Button display="full" size="xlarge" disabled={saving} onClick={onSaveImage}>
                  {saving ? '저장하는 중…' : '이미지 저장하기'}
                </Button>
              )}
              <Button display="full" size="xlarge" variant="weak" onClick={onShareLink}>
                링크로 공유하기
              </Button>
              <button type="button" className="sheet-close" onClick={() => setSheet(null)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

// 결과 화면 중간에 들어가는 배너 광고 자리예요. 광고가 없거나 지원하지 않으면 자리를 접어요.
function BannerAd() {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'shown' | 'hidden'>('loading');
  useEffect(() => {
    if (!ref.current) return undefined;
    return attachBanner(ref.current, setState);
  }, []);
  return (
    <div className={`ad-slot ${state}`} hidden={state === 'hidden'} data-test-ad={isTestAd ? 'true' : undefined}>
      <div ref={ref} />
    </div>
  );
}
