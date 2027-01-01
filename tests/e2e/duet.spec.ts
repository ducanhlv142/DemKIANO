import { expect, test } from '@playwright/test';

test('chọn riêng giọng chính và giọng bè, đổi chế độ, nhớ sau khi tải lại', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/');
  await p.getByRole('button', { name: /^Hai khuông trò chuyện/ }).click();
  const sound = p.getByTestId('sound');
  await sound.click();
  const pick = (name: string) => p.getByRole('button', { name, exact: true });
  await pick('Cả hai').click();
  await p.getByRole('combobox', { name: 'Giọng bè' }).selectOption('chengu');
  await p.getByRole('button', { name: /^Giọng xướng âm chính/ }).click();
  await pick('Chọn Jennifer').click();
  await pick('Quay lại').click();
  await expect(pick('Cả hai')).toHaveAttribute('aria-pressed', 'true');
  await pick('Xong').click();
  await expect(sound).toContainText('Hai giọng');
  await pick('Phát').click();
  await expect(p.getByTestId('hud')).toHaveAttribute('data-kind', 'play', { timeout: 15000 });
  await sound.click();
  await pick('Chỉ giọng bè').click();
  await expect(sound).toContainText('Chengu');
  await pick('Chỉ giọng chính').click();
  await expect(sound).toContainText('Jennifer');
  await pick('Cả hai').click();
  await expect(sound).toContainText('Hai giọng');
  await p.reload();
  await sound.click();
  await expect(pick('Cả hai')).toHaveAttribute('aria-pressed', 'true');
  await expect(p.getByRole('combobox', { name: 'Giọng bè' })).toHaveValue('chengu');
});

test('không cho bật bè phụ nếu không có trong bài', async ({ page: p }) => {
  await p.goto('/');
  await p.getByRole('button', { name: /^Bài kiểm tra nhịp/ }).click();
  await p.getByTestId('sound').click();
  await expect(p.getByRole('button', { name: 'Cả hai', exact: true })).toBeDisabled();
  await expect(p.getByRole('button', { name: 'Chỉ giọng bè' })).toBeDisabled();
});

test('âm thanh hai bè đúng bằng hai bản thu độc lập đã giảm âm lượng', async ({ page }) => {
  await page.goto('http://127.0.0.1:5173');
  const result = await page.evaluate(async () => {
    const mod = (p: string) => import(/* @vite-ignore */ p);
    const { renderOffline } = await mod('/src/audio/offline.ts');
    const levels = Object.fromEntries(['click', 'count', 'sing', 'model', 'accomp'].map((k) => [k, { vol: 1, mute: k !== 'sing' }]));
    const note = (backing: boolean, duet: boolean) => ({ layer: 'sing', t: 0, d: 0.8, p: { kind: 'sing', syl: backing ? 'si' : 'fa', midi: backing ? 59 : 65, backing, duet } });
    const run = async (events: unknown[], voice: string, both = false) => {
      const audio: AudioBuffer = await renderOffline([{ dur: 1, events }], { levels, voice, backing: both ? { voice: 'chengu', shift: 0 } : undefined });
      return audio.getChannelData(0);
    };
    const a = await run([note(false, false)], 'jennifer');
    const b = await run([note(true, false)], 'chengu');
    const c = await run([note(false, true), note(true, true)], 'jennifer', true);
    let err = 0, peak = 0;
    for (let i = 0; i < c.length; i++) {
      err = Math.max(err, Math.abs(c[i]! - 0.62 * a[i]! - 0.42 * b[i]!));
      peak = Math.max(peak, Math.abs(c[i]!));
    }
    return { err, peak };
  });
  expect(result.peak).toBeGreaterThan(0.05);
  expect(result.peak).toBeLessThan(1);
  expect(result.err).toBeLessThan(0.00001);
});
