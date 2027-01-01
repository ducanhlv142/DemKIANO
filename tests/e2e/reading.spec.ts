import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('Guitar từ bản cũ chỉ xướng âm khi tắt đếm và phách', async ({ page: p }) => {
  await p.goto('/');
  await p.getByRole('button', { name: /^Bốn hợp âm mở/ }).click();
  await expect(p.getByTestId('sound')).toBeVisible();
  await p.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('kuvko:bai:'))!;
    const v = JSON.parse(localStorage.getItem(key)!);
    delete v.cfg.readingOnly;
    Object.assign(v.cfg, { modelInPlay: true, countBars: 0, countMode: 'leadin' });
    v.levels.sing.mute = true;
    v.levels.model.mute = false;
    v.levels.click.mute = true;
    localStorage.setItem(key, JSON.stringify(v));
  });
  await p.addInitScript(() => {
    const starts = ((window as unknown as { starts: { voices: number; tones: number } }).starts = { voices: 0, tones: 0 });
    for (const proto of [AudioBufferSourceNode.prototype, OscillatorNode.prototype]) {
      const start = proto.start;
      proto.start = function (this: AudioBufferSourceNode | OscillatorNode, ...args: number[]) {
        // Phách vẫn được lên lịch qua kênh đã tắt. Đàn dùng sóng riêng hoặc bộ đệm dây gảy dài.
        if (this instanceof OscillatorNode) {
          if (this.type === 'custom') starts.tones++;
        }
        else if (this.loop) starts.voices++;
        else if ((this.buffer?.duration ?? 0) > 0.8) starts.tones++;
        Reflect.apply(start, this, args);
      };
    }
  });
  await p.reload();
  await p.getByRole('button', { name: 'Phát', exact: true }).click();
  await expect
    .poll(() => p.evaluate(() => (window as unknown as { starts: { voices: number; tones: number } }).starts.voices), {
      timeout: 15000,
    })
    .toBeGreaterThan(0);
  expect(await p.evaluate(() => (window as unknown as { starts: { voices: number; tones: number } }).starts.tones)).toBe(0);
});

test('Nhạc số thiếu ký hiệu 1 phải hỏi trước khi đưa vào tập', async ({ page: p }) => {
  await p.goto('http://127.0.0.1:8770/#tap');
  const data = await p.evaluate(async (src) => {
    const im = new Image();
    im.src = 'data:image/png;base64,' + src;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0);
    g.fillStyle = 'white';
    g.fillRect(0, 80, 190, 105);
    return c.toDataURL().split(',')[1]!;
  }, readFileSync('tests/fixtures/omr/nhac-so.png').toString('base64'));
  await p.getByRole('button', { name: 'Bài nhạc' }).click();
  await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click();
  await p.getByTestId('scanfile').setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  await p.getByRole('button', { name: /^Nhận dạng/ }).click();
  await expect(p.getByRole('group', { name: 'Cao độ số 1' })).toBeVisible({ timeout: 30000 });
  await expect(p.getByTestId('scan-note')).toHaveCount(0);
  await p.getByRole('button', { name: 'Si♭' }).click();
  await expect(p.getByTestId('scan-note')).toContainText('17 ô');
});

test('Hoán đổi hai khuông và lưu độ lớn riêng của bè phụ', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 720 });
  await p.goto('/');
  await p.getByRole('button', { name: /^Hai khuông trò chuyện/ }).click();
  await p.getByTestId('sound').click();
  await p.getByRole('button', { name: 'Cả hai', exact: true }).click();
  const main = p.getByRole('combobox', { name: 'Dòng chính' });
  const backing = p.getByRole('combobox', { name: 'Bè trong bản nhạc' });
  const a = await main.inputValue(), b = await backing.inputValue();
  await main.selectOption(b);
  await expect(backing).toHaveValue(a);
  const volume = p.getByRole('slider', { name: 'Độ lớn bè phụ' });
  await volume.press('Home');
  await expect(volume).toHaveValue('0.05');
  await p.getByRole('button', { name: 'Xong', exact: true }).click();
  await p.reload();
  await p.getByTestId('sound').click();
  await expect(main).toHaveValue(b);
  await expect(backing).toHaveValue(a);
  await expect(volume).toHaveValue('0.05');
});
