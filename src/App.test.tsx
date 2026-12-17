// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 앱인토스 공식 devtools mock으로 SDK를 바꿔서, 실제 SDK 호출 흐름 그대로 테스트해요.
vi.mock('@apps-in-toss/web-framework', async () => import('@apps-in-toss/devtools/mock/3x'));

import { aitState } from '@apps-in-toss/devtools/mock/3x';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import App from './App';
import { ANIMALS, findAnimal, nextAnimal, rangeLabel } from './animals';
import { BANNER_AD_GROUP_ID } from './ads';
import { saveCardImage } from './shareCard';
import { COLORS, ENABLED_MODE_IDS, MODES, type Mode, type ModeId, getMode } from './modes';
import { CORRECT_MS, LEAD_MS, READY_MS, STEP_MS, WRONG_MS, makeSequence, showDuration } from './game';

declare global {
  interface Window {
    __ait?: { trigger: (event: string) => void };
  }
}

const NUMBER = getMode('number');
const COLOR = getMode('color');
const POSITION = getMode('position');

describe('동물 매칭', () => {
  it('숫자 모드는 자릿수에 맞는 동물을 골라요', () => {
    const expected: Record<number, string> = {
      0: 'goldfish', 3: 'goldfish', 4: 'squirrel', 5: 'pigeon', 6: 'dog',
      7: 'dolphin', 8: 'elephant', 9: 'crow', 10: 'chimp', 15: 'chimp',
    };
    for (const [score, id] of Object.entries(expected)) expect(findAnimal(Number(score), NUMBER).id).toBe(id);
  });

  it('색깔·위치 모드는 2개부터 시작해서 9개면 침팬지예요', () => {
    for (const mode of [COLOR, POSITION]) {
      expect(findAnimal(2, mode).id).toBe('goldfish');
      expect(findAnimal(3, mode).id).toBe('squirrel');
      expect(findAnimal(6, mode).id).toBe('dolphin');
      expect(findAnimal(9, mode).id).toBe('chimp');
      expect(nextAnimal(9, mode)).toBeNull();
    }
    expect(rangeLabel(0, POSITION)).toBe('2칸 이하');
    expect(rangeLabel(7, COLOR)).toBe('9개+');
  });

  it('모드마다 동물 기준이 8개이고 점점 커져요', () => {
    for (const mode of MODES) {
      expect(mode.thresholds).toHaveLength(ANIMALS.length);
      for (let i = 1; i < mode.thresholds.length; i += 1) expect(mode.thresholds[i]).toBeGreaterThan(mode.thresholds[i - 1]);
      expect(mode.thresholds[ANIMALS.length - 1]).toBeLessThanOrEqual(mode.max);
    }
  });
});

describe('문제 만들기', () => {
  it('숫자는 0으로 시작하지 않고 같은 숫자가 세 번 이어지지 않아요', () => {
    for (let len = 1; len <= NUMBER.max; len += 1) {
      for (let i = 0; i < 50; i += 1) {
        const n = makeSequence(NUMBER, len);
        expect(n).toHaveLength(len);
        expect(n[0]).not.toBe('0');
        expect(n).not.toMatch(/(\d)\1\1/);
      }
    }
  });

  it('색깔은 4가지 중에서 나오고 같은 색이 바로 이어지지 않아요', () => {
    for (let i = 0; i < 200; i += 1) {
      const s = makeSequence(COLOR, 12);
      expect(s).toMatch(/^[0-3]{12}$/);
      expect(s).not.toMatch(/(\d)\1/);
    }
  });

  it('위치는 9칸 중에서 같은 칸이 두 번 나오지 않아요', () => {
    for (let i = 0; i < 200; i += 1) {
      const s = makeSequence(POSITION, 9);
      expect(s.split('').sort().join('')).toBe('012345678');
    }
  });
});

// 기본은 출시 설정(숫자 모드만)이에요. 숨긴 모드는 modeIds로 켜서 테스트해요.
const renderApp = async (modeIds?: ModeId[]) => {
  render(
    <TDSMobileAITProvider>
      <App modeIds={modeIds} />
    </TDSMobileAITProvider>,
  );
  await act(async () => {});
};

const pickMode = (mode: Mode) => fireEvent.click(screen.getByRole('radio', { name: new RegExp(mode.name) }));

// 화면에 보여준 문제를 읽어요. 색깔·위치는 켜지는 순간마다 어떤 칸이 켜졌는지 봐요.
const watch = async (mode: Mode, len: number): Promise<string> => {
  await act(async () => vi.advanceTimersByTime(READY_MS));
  if (mode.id === 'number') {
    const shown = document.querySelector('.number')!.textContent!;
    await act(async () => vi.advanceTimersByTime(showDuration(mode, len)));
    return shown;
  }
  let seq = '';
  let elapsed = 0;
  for (let i = 0; i < len; i += 1) {
    const at = LEAD_MS + i * STEP_MS + 20;
    await act(async () => vi.advanceTimersByTime(at - elapsed));
    elapsed = at;
    const items = Array.from(document.querySelectorAll(mode.id === 'color' ? '.pad' : '.cell'));
    const lit = items.findIndex((el) => el.classList.contains('lit'));
    expect(lit).toBeGreaterThanOrEqual(0);
    seq += String(lit);
  }
  await act(async () => vi.advanceTimersByTime(showDuration(mode, len) - elapsed));
  return seq;
};

const answer = (mode: Mode, value: string) => {
  for (const s of value) {
    if (mode.id === 'number') fireEvent.click(screen.getByLabelText(s));
    else if (mode.id === 'color') fireEvent.click(screen.getByRole('button', { name: COLORS[Number(s)].name }));
    else fireEvent.click(screen.getByRole('button', { name: `${Number(s) + 1}번 칸` }));
  }
  fireEvent.click(screen.getByText('확인'));
};

const wrongOf = (mode: Mode, value: string) => {
  if (mode.id === 'number') return '0'.repeat(value.length);
  if (mode.id === 'position') return value.split('').reverse().join('');
  return String((Number(value[0]) + 1) % 4) + value.slice(1);
};

const startText = (mode: Mode) => new RegExp(`${mode.name} 시작하기|테스트 시작하기|다시 도전하기`);

// 목표 점수까지 맞히고, 다음 단계에서 두 번 틀려요.
const playTo = async (mode: Mode, targetScore: number) => {
  fireEvent.click(screen.getByText(startText(mode)));
  let len = mode.start;
  while (len <= targetScore) {
    const shown = await watch(mode, len);
    expect(shown).toHaveLength(len);
    answer(mode, shown);
    expect(screen.getByText('정답이에요!')).toBeTruthy();
    await act(async () => vi.advanceTimersByTime(CORRECT_MS));
    if (len === mode.max) return;
    len += 1;
  }
  for (let i = 0; i < 2; i += 1) {
    const shown = await watch(mode, len);
    answer(mode, wrongOf(mode, shown));
    expect(screen.getByText('아쉬워요')).toBeTruthy();
    await act(async () => vi.advanceTimersByTime(WRONG_MS));
  }
};

const checkResult = (mode: Mode, score: number) => {
  const animal = findAnimal(score, mode);
  expect(screen.getByText(`${animal.name}급`)).toBeTruthy();
  expect(document.querySelector('.score-row strong')!.textContent).toBe(`${score}${mode.unit}`);
  expect(screen.getByText(/재미로 보는 비유/)).toBeTruthy();
};

describe('App 흐름 (앱인토스 mock)', () => {
  beforeEach(() => {
    aitState.reset();
    window.localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  for (const score of [0, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15]) {
    it(`숫자 ${score}자리에서 끝나면 ${findAnimal(score, NUMBER).name} 결과가 나와요`, async () => {
      await renderApp();
      await playTo(NUMBER, score);
      checkResult(NUMBER, score);
      expect(document.querySelector('.bar')).toBeTruthy();
    });
  }

  for (const score of [0, 2, 4, 6, 9]) {
    it(`색깔 ${score}개에서 끝나면 ${findAnimal(score, COLOR).name} 결과가 나와요`, async () => {
      await renderApp(['number', 'color', 'position']);
      pickMode(COLOR);
      await playTo(COLOR, score);
      checkResult(COLOR, score);
      // 색깔 순서는 연구로 알려진 사람 평균이 없어서 비교 막대를 숨겨요.
      expect(document.querySelector('.bar')).toBeNull();
      expect(screen.getByText(/사람 평균이 없어서/)).toBeTruthy();
    });
  }

  for (const score of [0, 3, 5, 6, 7, 9]) {
    it(`위치 ${score}칸에서 끝나면 ${findAnimal(score, POSITION).name} 결과가 나와요`, async () => {
      await renderApp(['number', 'color', 'position']);
      pickMode(POSITION);
      await playTo(POSITION, score);
      checkResult(POSITION, score);
      expect(document.querySelector('.bar')).toBeTruthy();
      const human = document.querySelector('.human')!.textContent!;
      if (score === 5 || score === 6) expect(human).toBe('사람 평균만큼 기억했어요');
      if (score === 7) expect(human).toBe('사람 평균보다 1칸 더 기억했어요');
      if (score === 3) expect(human).toBe('사람 평균까지 2칸 남았어요');
    });
  }

  it('출시 설정에서는 숫자 모드만 보이고 모드 고르기가 없어요', async () => {
    expect(ENABLED_MODE_IDS).toEqual(['number']);
    await renderApp();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('테스트 시작하기')).toBeTruthy();
    expect(screen.queryByText(/색깔|위치/)).toBeNull();
  });

  it('결과 화면은 동물, 점수, 사람 평균 비교, 광고, 공유 버튼만 있어요', async () => {
    await renderApp();
    await playTo(NUMBER, 6);
    expect(screen.getByText('강아지급')).toBeTruthy();
    expect(document.querySelector('.bar')).toBeTruthy();
    expect(document.querySelector('.ad-slot')).toBeTruthy();
    expect(screen.getByText('친구에게 공유하기')).toBeTruthy();
    expect(document.querySelector('.ladder, .fact, .next-goal, .new')).toBeNull();
  });

  it('테스트 중에 뒤로가기를 누르면 처음 화면으로 돌아가요', async () => {
    await renderApp();
    fireEvent.click(screen.getByText('테스트 시작하기'));
    await act(async () => vi.advanceTimersByTime(READY_MS));
    expect(screen.getByText('이 숫자를 기억하세요')).toBeTruthy();
    await act(async () => window.__ait?.trigger('backEvent'));
    expect(screen.getByText('테스트 시작하기')).toBeTruthy();
    // 처음 화면으로 돌아온 뒤에는 예약된 화면 전환이 없어야 해요.
    await act(async () => vi.advanceTimersByTime(10000));
    expect(screen.getByText('테스트 시작하기')).toBeTruthy();
  });

  it('다 입력해야 확인할 수 있고, 지우기와 자릿수 제한이 돼요', async () => {
    await renderApp();
    fireEvent.click(screen.getByText('테스트 시작하기'));
    await act(async () => vi.advanceTimersByTime(READY_MS + showDuration(NUMBER, 3)));
    const confirm = screen.getByText('확인').closest('button')!;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('1'));
    fireEvent.click(screen.getByLabelText('2'));
    fireEvent.click(screen.getByLabelText('하나 지우기'));
    expect(document.querySelector('.number.typed')!.textContent).toBe('1');
    expect(confirm.disabled).toBe(true);
    for (const d of '2345') fireEvent.click(screen.getByLabelText(d));
    expect(document.querySelector('.number.typed')!.textContent).toBe('123');
    expect(screen.getByText('확인').closest('button')!.disabled).toBe(false);
  });

  it('위치 모드는 같은 칸을 두 번 고를 수 없고, 지우면 다시 고를 수 있어요', async () => {
    await renderApp(['number', 'color', 'position']);
    pickMode(POSITION);
    fireEvent.click(screen.getByText('위치 기억 시작하기'));
    await act(async () => vi.advanceTimersByTime(READY_MS + showDuration(POSITION, 2)));
    fireEvent.click(screen.getByRole('button', { name: '5번 칸' }));
    const picked = screen.getByRole('button', { name: '5번 칸, 1번째로 고름' }) as HTMLButtonElement;
    expect(picked.disabled).toBe(true);
    fireEvent.click(screen.getByText('하나 지우기'));
    expect((screen.getByRole('button', { name: '5번 칸' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('색깔 모드는 고른 순서를 칸에 보여주고 다 고르면 더 못 눌러요', async () => {
    await renderApp(['number', 'color', 'position']);
    pickMode(COLOR);
    fireEvent.click(screen.getByText('색깔 순서 시작하기'));
    expect(screen.getByText('색깔 2개가 차례로 켜져요')).toBeTruthy();
    await act(async () => vi.advanceTimersByTime(READY_MS + showDuration(COLOR, 2)));
    fireEvent.click(screen.getByRole('button', { name: '빨강' }));
    fireEvent.click(screen.getByRole('button', { name: '빨강' }));
    expect(document.querySelectorAll('.slots .chip.color')).toHaveLength(2);
    expect((screen.getByRole('button', { name: '파랑' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('확인').closest('button')!.disabled).toBe(false);
  });

  it('문제를 보는 중에 앱을 나갔다 오면 새 문제로 다시 보여줘요', async () => {
    await renderApp();
    fireEvent.click(screen.getByText('테스트 시작하기'));
    await act(async () => vi.advanceTimersByTime(READY_MS));
    expect(screen.getByText('이 숫자를 기억하세요')).toBeTruthy();
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByText('3자리 숫자가 나와요')).toBeTruthy();
  });

  it('공유 시트가 열리고, 뒤로가기는 시트부터 닫아요', async () => {
    await renderApp();
    await playTo(NUMBER, 5);
    await act(async () => {
      fireEvent.click(screen.getByText('친구에게 공유하기'));
    });
    expect(screen.getByRole('dialog', { name: '결과 공유하기' })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByText('링크로 공유하기'));
    });
    await act(async () => window.__ait?.trigger('backEvent'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('비둘기급')).toBeTruthy();
    await act(async () => window.__ait?.trigger('backEvent'));
    expect(screen.getByText('테스트 시작하기')).toBeTruthy();
  });

  it('결과 화면에 배너 광고 자리가 있고 테스트 ID를 써요', async () => {
    await renderApp();
    await playTo(NUMBER, 3);
    await act(async () => {});
    expect(document.querySelector('.ad-slot')).toBeTruthy();
    expect(BANNER_AD_GROUP_ID).toBe('ait-ad-test-banner-id');
  });

  it('결과 카드 저장은 실패해도 앱이 멈추지 않아요', async () => {
    const outcome = await saveCardImage(btoa('x'.repeat(200)), 'test.png');
    expect(['saved', 'shared', 'downloaded', 'failed']).toContain(outcome);
  });
});
