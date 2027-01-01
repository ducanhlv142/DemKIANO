import { expect, test } from '@playwright/test';

test('trang đầu ưu tiên nhập bài, chọn cách chơi trên điện thoại và máy tính', async ({ page }) => {
  await page.goto('/');
  const home = page.getByRole('region', { name: 'Màn hình đầu' });
  for (const [width, height] of [[320, 640], [390, 844], [844, 390], [1280, 800]] as const) {
    await page.setViewportSize({ width, height });
    await expect(home.getByText('Nhập bản nhạc')).toBeVisible();
    expect(await home.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const buttons = await home.getByRole('button').allTextContents();
    const at = (text: string) => buttons.findIndex((v) => v.startsWith(text));
    expect(at('Ảnh hoặc PDF')).toBeGreaterThanOrEqual(0);
    expect(at('Ảnh hoặc PDF')).toBeLessThan(at('Tệp MusicXML'));
    expect(at('Tệp MusicXML')).toBeLessThan(at('Chơi theo yêu cầu'));
    expect(at('Chơi theo yêu cầu')).toBeLessThan(at('Chơi theo mẫu'));
  }
  await home.getByLabel('Chọn bài nhạc').selectOption('piano-hai-khuong');
  await home.getByRole('button', { name: /^Chơi theo yêu cầu/ }).click();
  await expect(page.getByLabel('Số phách mỗi phút')).toBeVisible();
  await expect(page.getByTestId('mode')).toContainText('Dẫn nhịp');
  await expect(page.getByRole('button', { name: /Bài nhạc: Hai khuông/ })).toBeVisible();
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  await page.getByRole('button', { name: 'Về màn hình đầu' }).click();
  await home.getByLabel('Chọn bài nhạc').selectOption('kiem-tra-nhip');
  await home.getByRole('button', { name: /^Chơi theo mẫu/ }).click();
  await expect(page.getByTestId('mode')).toContainText('Nghe mẫu');
  await expect(page.getByTestId('hud')).toHaveAttribute('data-kind', 'demo', { timeout: 15000 });
});

test('tệp chưa lưu vẫn chọn được khi quay về màn hình đầu', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file').setInputFiles('tests/fixtures/kiem-tra-nhip.mxl');
  await page.getByRole('button', { name: 'Về màn hình đầu' }).click();
  await expect(page.getByLabel('Chọn bài nhạc')).toHaveValue('pending');
  await page.getByRole('button', { name: /^Chơi theo mẫu/ }).click();
  await expect(page.getByTestId('hud')).toHaveAttribute('data-kind', 'demo', { timeout: 15000 });
});
