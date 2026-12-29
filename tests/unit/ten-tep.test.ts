import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('không có hai tệp mã trùng tên khi bỏ phân biệt chữ hoa: Windows sẽ nhầm tệp này sang tệp kia', () => {
  const names = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => f.replace(/(\.d)?\.tsx?$/, '').toLowerCase());
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
