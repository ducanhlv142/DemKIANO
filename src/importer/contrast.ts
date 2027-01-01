/** Ước tính màu giấy từng vùng, nội suy để không tạo biên giả cắt ngang khuông.
 * Chỉ xử lý khi thấy mực nhạt hoặc bóng tối. Dùng chung cho ảnh 8 bit và canvas. */
export function restoreInk(data: Uint8Array | Uint8ClampedArray, w: number, h: number, stride: 1 | 4 = 1): boolean {
  const gray = (i: number) => stride === 1 ? data[i]! :
    (77 * data[i]! + 150 * data[i + 1]! + 29 * data[i + 2]!) >> 8;
  const size = Math.max(48, Math.ceil(Math.min(w, h) / 12));
  const nx = Math.max(1, Math.round(w / size)), ny = Math.max(1, Math.round(h / size));
  const paper = new Float32Array(nx * ny), histogram = new Uint32Array(256), depths = new Uint32Array(256);
  const quantile = (bins: Uint32Array, n: number) => {
    let i = 0;
    while (i < 255 && (n -= bins[i]!) > 0) i++;
    return i;
  };
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    histogram.fill(0);
    let count = 0;
    for (let j = Math.floor(y * h / ny); j < Math.floor((y + 1) * h / ny); j += 2)
      for (let i = Math.floor(x * w / nx); i < Math.floor((x + 1) * w / nx); i += 2) {
        histogram[gray((j * w + i) * stride)]!++; count++;
      }
    const bg = quantile(histogram, count * 0.8);
    paper[y * nx + x] = bg;
    for (let i = 0; i <= bg; i++) depths[bg - i]! += histogram[i]!;
  }
  const depth = quantile(depths, depths.reduce((a, b) => a + b, 0) * 0.995);
  if (depth < 18 || (depth >= 175 && !paper.some((v) => v < 200))) return false;
  const gain = Math.min(10, Math.max(1, 245 / depth));
  const row = new Float32Array(nx);
  for (let y = 0; y < h; y++) {
    const v = Math.max(0, (y + 0.5) * ny / h - 0.5), j = Math.floor(v);
    for (let x = 0; x < nx; x++) row[x] = paper[j * nx + x]! * (1 - (v - j)) + paper[Math.min(ny - 1, j + 1) * nx + x]! * (v - j);
    for (let x = 0, i = y * w * stride; x < w; x++, i += stride) {
      const u = Math.max(0, (x + 0.5) * nx / w - 0.5), k = Math.floor(u);
      const bg = row[k]! + (row[Math.min(nx - 1, k + 1)]! - row[k]!) * (u - k);
      const value = Math.max(0, Math.min(255, Math.round(255 - (bg - gray(i)) * gain)));
      data[i] = value;
      if (stride === 4) data[i + 1] = data[i + 2] = value;
    }
  }
  return true;
}
