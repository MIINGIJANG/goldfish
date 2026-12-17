// 결과를 1080×1350 카드 이미지로 그려요. 친구에게 보내거나 사진첩에 저장할 때 써요.
import { File } from '@apps-in-toss/web-framework';
import type { Animal } from './animals';
import type { Mode } from './modes';

const W = 1080;
const H = 1350;
const FONT = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', Pretendard, 'Noto Sans KR', sans-serif`;
const EMOJI_FONT = `'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif`;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// PNG를 base64(접두어 없이)로 돌려줘요. 캔버스를 못 쓰는 환경이면 null이에요.
export function drawResultCard(animal: Animal, score: number, mode: Mode): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = animal.color;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#4e5968';
    ctx.font = `600 44px ${FONT}`;
    ctx.fillText(`${mode.name} 결과, 내 기억력은`, W / 2, 190);

    ctx.font = `280px ${EMOJI_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(animal.emoji, W / 2, 440);
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#191f28';
    ctx.font = `800 104px ${FONT}`;
    ctx.fillText(`${animal.name}급`, W / 2, 720);

    ctx.fillStyle = '#4e5968';
    ctx.font = `500 42px ${FONT}`;
    ctx.fillText(animal.title, W / 2, 790, W - 160);

    // 점수 카드
    const cx = 90;
    const cy = 870;
    const cw = W - 180;
    const ch = mode.humanAverage !== undefined ? 290 : 170;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, cx, cy, cw, ch, 40);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#4e5968';
    ctx.font = `500 40px ${FONT}`;
    ctx.fillText(`기억한 ${mode.noun}`, cx + 56, cy + 92);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#3182f6';
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(`${score}${mode.unit}`, cx + cw - 56, cy + 98);

    if (mode.humanAverage !== undefined) {
      const bx = cx + 56;
      const bw = cw - 112;
      const by = cy + 150;
      const max = Math.min(mode.max, 12);
      ctx.fillStyle = '#f2f4f6';
      roundRect(ctx, bx, by, bw, 28, 14);
      ctx.fill();
      const fill = Math.max(28, (Math.min(score, max) / max) * bw);
      ctx.fillStyle = '#3182f6';
      roundRect(ctx, bx, by, fill, 28, 14);
      ctx.fill();
      const mx = bx + (mode.humanAverage / max) * bw;
      ctx.fillStyle = '#191f28';
      ctx.fillRect(mx - 3, by - 12, 6, 52);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4e5968';
      ctx.font = `500 30px ${FONT}`;
      ctx.fillText(`사람 평균 ${mode.humanLabel}`, mx, by + 92);
    }
    ctx.textAlign = 'center';

    ctx.fillStyle = '#6b7684';
    ctx.font = `500 34px ${FONT}`;
    ctx.fillText('토스에서 ‘내 기억력은 어떤 동물?’ 해보기', W / 2, H - 80);

    const url = canvas.toDataURL('image/png');
    const base64 = url.split(',')[1];
    return base64 && base64.length > 100 ? base64 : null;
  } catch {
    return null;
  }
}

function base64ToBlob(base64: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
}

export type SaveOutcome = 'saved' | 'shared' | 'downloaded' | 'failed' | 'preview';

// 토스앱에서는 사진첩에 저장하고, 안 되는 환경이면 공유 시트나 다운로드로 대신해요.
export async function saveCardImage(base64: string, fileName: string): Promise<SaveOutcome> {
  // 브라우저 미리보기 페이지에서는 파일을 저장할 수 없어요. (토스앱 번들에서는 항상 false예요)
  if (import.meta.env.VITE_PREVIEW === '1') return 'preview';
  try {
    if (File.saveBase64.isSupported()) {
      await File.saveBase64({ data: base64, fileName, mimeType: 'image/png' });
      return 'saved';
    }
  } catch {
    // 아래 방법으로 넘어가요.
  }
  try {
    const file = new window.File([base64ToBlob(base64)], fileName, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'shared';
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'failed';
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(base64ToBlob(base64));
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
