import type { Mode } from './modes';

export const LIVES = 2;

// 라운드 사이 시간이에요.
export const READY_MS = 900; // "n단계" 안내
export const CORRECT_MS = 1200; // 정답 화면
export const WRONG_MS = 1900; // 오답 화면

// 색깔·위치 모드에서 하나씩 켜지는 시간이에요.
export const LEAD_MS = 300; // 첫 칸이 켜지기 전 잠깐 쉬는 시간
export const STEP_MS = 800; // 한 칸마다 걸리는 시간
export const ON_MS = 550; // 그중 켜져 있는 시간

// 기호는 한 글자씩이에요. 숫자 모드는 0~9, 색깔은 0~3, 위치는 0~8이에요.
export function makeSequence(mode: Mode, length: number): string {
  if (mode.id === 'position') {
    // 위치 모드는 같은 칸이 두 번 나오지 않아요.
    const cells = Array.from({ length: mode.symbols }, (_, i) => String(i));
    for (let i = cells.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    return cells.slice(0, Math.min(length, cells.length)).join('');
  }
  let result = '';
  for (let i = 0; i < length; i += 1) {
    let s = Math.floor(Math.random() * mode.symbols);
    if (mode.id === 'number') {
      // 첫 자리가 0이거나 같은 숫자가 세 번 연속 나오지 않게 해요.
      while ((i === 0 && s === 0) || (i >= 2 && result[i - 1] === String(s) && result[i - 2] === String(s))) {
        s = Math.floor(Math.random() * mode.symbols);
      }
    } else {
      // 같은 색·칸이 바로 이어서 켜지면 구분이 안 돼서 연속은 막아요.
      while (i >= 1 && result[i - 1] === String(s)) {
        s = Math.floor(Math.random() * mode.symbols);
      }
    }
    result += String(s);
  }
  return result;
}

// 문제를 보여주는 전체 시간이에요.
export function showDuration(mode: Mode, length: number): number {
  if (mode.id === 'number') return 1000 + length * 600;
  return LEAD_MS + length * STEP_MS;
}
