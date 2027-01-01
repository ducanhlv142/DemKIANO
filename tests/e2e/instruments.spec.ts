import { expect, test } from '@playwright/test';

test('Chọn đàn tranh trước khi nhập, chỉ đọc nốt gốc và nhớ sau khi mở lại', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 640 });
  await p.goto('/');
  const instrument = p.getByLabel('Chọn nhạc cụ');
  await instrument.selectOption('tranh');
  await expect(p.getByLabel('Chọn bài nhạc')).toHaveValue('tranh-luot-day');
  await p.reload();
  await expect(instrument).toHaveValue('tranh');
  await expect(p.getByLabel('Lên dây đàn tranh')).toHaveCount(0);
  expect(await p.locator('.home').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await p.getByTestId('file').setInputFiles('src/samples/tranh-luot-day.musicxml');
  await expect(p.locator('.bar .title')).toContainText('Đàn tranh · Lướt dây');
  await expect(p.getByTestId('main')).toHaveText('Đô4');
  await expect(p.getByTestId('sub')).not.toContainText('Á lên');
  await p.getByRole('button', { name: 'Tùy chỉnh', exact: true }).click();
  await expect(p.getByRole('combobox', { name: 'Âm đàn mẫu' })).toHaveCount(0);
});
test('Chọn Piano lấy đúng bè thứ hai, đổi đàn và trả về tự nhận', async ({ page: p }) => {
  await p.goto('/');
  await p.getByLabel('Chọn nhạc cụ').selectOption('piano');
  await p.getByTestId('file').setInputFiles('src/samples/sao-vao-lai.musicxml');
  await p.getByRole('button', { name: 'Tùy chỉnh', exact: true }).click();
  await expect(p.getByRole('combobox', { name: 'Bè', exact: true })).toHaveValue('1');
  await p.getByRole('combobox', { name: 'Nhạc cụ', exact: true }).selectOption('violin');
  await expect(p.getByRole('combobox', { name: 'Nhạc cụ', exact:true })).toHaveValue('violin');
  await p.getByRole('button', { name: 'Lưu và đóng' }).click();
  await p.getByRole('button', { name: 'Về màn hình đầu' }).click();
  await expect(p.getByLabel('Chọn nhạc cụ')).toHaveValue('violin');
  await p.getByLabel('Chọn nhạc cụ').selectOption('');
  await p.getByTestId('file').setInputFiles('src/samples/sao-vao-lai.musicxml');
  await p.getByRole('button', { name: 'Tùy chỉnh', exact: true }).click();
  await expect(p.getByRole('combobox', { name: 'Nhạc cụ', exact:true })).toHaveValue('sao');
});
