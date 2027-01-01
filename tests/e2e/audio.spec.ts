import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { cents, envelope, onsetNear, pitch } from '../analysis';

const DEV = 'http://127.0.0.1:5173';
interface Req { sample: string; layer: string; scale?: number; voice?: string; timbre?: string; from?: number; to?: number; xml?: string }
interface Out { sr: number; b64: string; notes: { t: number; d: number; midi: number | null }[]; clicks: number[]; dur: number }
/** Render thật trong trình duyệt bằng đúng mã của app rồi đưa mẫu âm thanh về Node để đo. */
async function render(page: import('@playwright/test').Page, r: Req) {
  await page.goto(DEV);
  const o = await page.evaluate(async (r): Promise<Out> => {
    const load = (p: string) => import(/* @vite-ignore */ p);
    const { renderOffline } = await load('/src/audio/offline.ts'), { parseScore } = await load('/src/importer/parseScore.ts'), { Session } = await load('/src/playback/session.ts'), { SAMPLES } = await load('/src/ui/samples.ts');
    const score = parseScore(r.xml ?? SAMPLES.find((s: { id: string }) => s.id === r.sample).xml);
    const s = new Session(score, { from: r.from ?? 0, to: r.to ?? score.measures.length - 1, mode: 'steady', loop: false, countBars: 0, recount: true, demoOnce: false, part: 0, staff: 0, voice: '', singStaff: 0, chordPick: 'high', nameBy: 'written', countMode: 'leadin', subdivide: false, modelInPlay: false, singInPlay: false, timbre: r.timbre ?? 'sustain' });
    const levels = Object.fromEntries(['click', 'count', 'sing', 'model', 'accomp'].map((l) => [l, { vol: 0.9, mute: l !== r.layer }]));
    const buf: AudioBuffer = await renderOffline([s.at(0)], { scale: r.scale ?? 1, levels, voice: r.voice ?? 'nu' });
    const u = new Uint8Array(buf.getChannelData(0).buffer); let bin = ''; for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
    const k = r.scale ?? 1;
    return { sr: buf.sampleRate, b64: btoa(bin), dur: s.perf.dur / k, clicks: s.perf.beats.map((b: { t: number }) => b.t / k), notes: (r.layer === 'sing' ? s.sing : s.practice).map((n: { t: number; d: number; midi: number }) => ({ t: n.t / k, d: n.d / k, midi: n.midi })) };
  }, r);
  const b = Buffer.from(o.b64, 'base64');
  return { ...o, x: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
}
type R = Awaited<ReturnType<typeof render>>;
function measure(o: R) {
  const env = envelope(o.x, o.sr);
  return o.notes.map((n) => {
    const a = n.t + Math.min(0.13, n.d * 0.45), b = n.t + n.d - Math.min(0.15, n.d * 0.15), w = Math.min(b - a, 0.4);
    const x = o.x.subarray(Math.floor(a * o.sr), Math.floor((a + w) * o.sr));
    const tail = env.slice(Math.round((n.t + n.d) * 1000) + 1, Math.round((n.t + n.d) * 1000) + 6);
    return { midi: n.midi!, cent: x.length > 3500 ? cents(pitch(x, o.sr), n.midi!) : null, onsetMs: (onsetNear(env, n.t) - n.t) * 1000, tail: Math.max(...tail) / Math.max(...env.slice(Math.round(n.t * 1000), Math.round((n.t + n.d) * 1000))) };
  });
}
const report: string[] = [];
function check(name: string, m: ReturnType<typeof measure>) {
  const c = m.flatMap((x) => (x.cent === null ? [] : [Math.abs(x.cent)])), o = m.map((x) => Math.abs(x.onsetMs));
  const line = `${name}: ${m.length} nốt, lệch cao độ lớn nhất ${Math.max(...c).toFixed(1)} cent (đo ${c.length} nốt đủ dài), lệch mốc vào lớn nhất ${Math.max(...o).toFixed(0)} ms`;
  console.log(line, m.filter((x) => Math.abs(x.onsetMs) >= 20 || Math.abs(x.cent ?? 0) >= 15).map((x) => `${x.midi}:${x.onsetMs.toFixed(0)}`).join(' ')); report.push(line);
  expect(Math.max(...c)).toBeLessThan(15); expect(Math.max(...o)).toBeLessThan(20);
}
for (const [bpm, scale] of [[60, 1], [120, 2]] as const) for (const voice of ['nu', 'nu2', 'tre', 'nam', 'nam3', 'tram', 'jennifer', 'chengu', 'katy'])
  test(`xướng âm giọng ${voice} ở ${bpm}: cao độ và mốc vào`, async ({ page }) => {
    const o = await render(page, { sample: 'kiem-tra-nhip', layer: 'sing', scale, voice });
    const m = measure(o); check(`Xướng âm giọng ${voice} ở ${bpm}`, m);
    // Hết trường độ thì phải tắt tiếng; hai ô nghỉ hoàn toàn im
    const rest = envelope(o.x, o.sr).slice(Math.round(4050 / scale), Math.round(11900 / scale)); expect(Math.max(...rest)).toBeLessThan(1e-4);
  });
test('mức chậm nhất 0.25x và nhanh nhất 2x: đàn mẫu và giọng hát vẫn đúng cao độ, đúng mốc', async ({ page }) => {
  for (const scale of [0.25, 2]) for (const layer of ['model', 'sing']) check(`Mức ${scale}x lớp ${layer}`, measure(await render(page, { sample: 'kiem-tra-nhip', layer, scale })));
});
test('đàn mẫu: La4 = 440 Hz và mốc vào', async ({ page }) => { check('Đàn mẫu', measure(await render(page, { sample: 'kiem-tra-nhip', layer: 'model' }))); });
test('xướng âm qua nhiều bài: thăng giáng, ngân dài, 6/8, clarinet', async ({ page }) => {
  for (const sample of ['violin-ngan-dai', 'clarinet-si-giang', 'nhip-6-8', 'sao-vao-lai']) check(`Xướng âm ${sample}`, measure(await render(page, { sample, layer: 'sing' })));
});
test('clarinet: Đô4 viết thực sự vang Si giáng 3 (233,08 Hz)', async ({ page }) => {
  const o = await render(page, { sample: 'clarinet-si-giang', layer: 'model', timbre: 'reed', to: 0 });
  const f = pitch(o.x.subarray(Math.floor(0.1 * o.sr), Math.floor(0.5 * o.sr)), o.sr);
  report.push(`Clarinet Đô4 viết: ${f.toFixed(2)} Hz`); expect(Math.abs(f - 233.08)).toBeLessThan(1);
});
test('đàn tranh và tỳ bà tổng hợp: đúng cao độ, vào đúng mốc', async ({ page }) => {
  for (const timbre of ['tranh', 'tyba']) for (const sample of ['kiem-tra-nhip', 'violin-ngan-dai']) check(`Âm ${timbre} ${sample}`, measure(await render(page, { sample, layer: 'model', timbre })));
});
test('giai điệu cao hát bằng giọng nam: dời đúng một số quãng tám, có lời chứ không phải tiếng đàn dẫn', async ({ page }) => {
  await page.goto(DEV);
  const r = await page.evaluate(async () => { const load = (p: string) => import(/* @vite-ignore */ p); const { octaveFor, voiceOf, VOICES } = await load('/src/audio/bank.ts'); const tune = [69, 72, 74, 76, 79, 81, 77, 72];
    return (VOICES as { id: string }[]).map((v) => { const k = octaveFor(v.id, tune), x = voiceOf(v.id); return { id: v.id, k, in: tune.every((m) => m + k >= x.low && m + k <= x.high) }; }); });
  expect(r.map((x) => [x.id, x.k])).toEqual([['nu', -12], ['nu2', -12], ['tre', -12], ['nam', -24], ['nam3', -24], ['tram', -24], ['jennifer', -12], ['chengu', -24], ['katy', -12]]); expect(r.every((x) => x.in)).toBe(true);
});
test('từng nửa cung trong vùng giọng đã kiểm chứng', async ({ page }) => {
  test.setTimeout(180_000);
  const S = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (const [voice, lo, hi] of [['nu', 53, 85], ['nu2', 49, 81], ['tre', 55, 87], ['nam', 41, 69], ['nam3', 41, 69], ['tram', 34, 62], ['jennifer', 51, 79], ['chengu', 41, 69], ['katy', 51, 79]] as const) {
    const ms = Array.from({ length: Math.ceil((hi - lo + 1) / 4) }, (_, k) => Array.from({ length: 4 }, (_, j) => Math.min(hi, lo + k * 4 + j)));
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list><part id="P1">${ms.map((m, i) => `<measure number="${i + 1}">${i ? '' : '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><sound tempo="100"/>'}${m.map((x) => `<note><pitch><step>${S[x % 12]![0]}</step><alter>${S[x % 12]!.length - 1}</alter><octave>${Math.floor(x / 12) - 1}</octave></pitch><duration>1</duration></note>`).join('')}</measure>`).join('')}</part></score-partwise>`;
    check(`Dải nửa cung giọng ${voice} (MIDI ${lo}–${hi})`, measure(await render(page, { sample: '', xml, layer: 'sing', voice })));
  }
});
test('nhạc số đọc từ ảnh: đàn và giọng hát đúng cao độ của giọng Si giáng, đúng mốc', async ({ page }) => {
  await page.goto(DEV); const png = readFileSync('tests/fixtures/omr/nhac-so.png').toString('base64');
  const xml = await page.evaluate(async (png) => {
    const load = (p: string) => import(/* @vite-ignore */ p), { readJianpu } = await load('/src/importer/nhacso/read.ts'), { jianpuToXml } = await load('/src/importer/nhacso/toXml.ts');
    const b = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d')!; g.drawImage(b, 0, 0); const p = g.getImageData(0, 0, b.width, b.height).data, d = new Uint8Array(b.width * b.height); for (let i = 0; i < d.length; i++) d[i] = p[i * 4]!;
    return (jianpuToXml([readJianpu({ w: b.width, h: b.height, d })], 'thu', [{ w: b.width, h: b.height }]) as { xml: string }).xml;
  }, png);
  for (const layer of ['model', 'sing']) { const o = await render(page, { sample: '', xml, layer, to: 8 }); expect(o.notes.slice(0, 5).map((n) => n.midi)).toEqual([53, 58, 62, 62, 60]); check(`Nhạc số lớp ${layer}`, measure(o)); }
});
test('phách đúng mốc và không mất trong lúc nghỉ', async ({ page }) => {
  const o = await render(page, { sample: 'kiem-tra-nhip', layer: 'click' }), env = envelope(o.x, o.sr);
  const e = o.clicks.map((t) => Math.abs(onsetNear(env, t) - t) * 1000);
  report.push(`Phách: ${e.length} phách, lệch lớn nhất ${Math.max(...e).toFixed(0)} ms`);
  expect(o.clicks).toHaveLength(16); expect(Math.max(...e)).toBeLessThan(20);
});
test('không vỡ tiếng khi mọi lớp cùng phát, và xuất clip WAV', async ({ page }) => {
  await page.goto(DEV);
  mkdirSync('clips', { recursive: true });
  for (const [bpm, v] of [60, 120].flatMap((b) => ['nu', 'nu2', 'tre', 'nam', 'nam3', 'tram'].map((v): [number, string] => [b, v]))) {
    const b64 = await page.evaluate(async ([bpm, v]) => {
      const load = (p: string) => import(/* @vite-ignore */ p);
      const { labClip }: { labClip(b: number, v: string): Promise<AudioBuffer> } = await load('/src/ui/VoiceLab.tsx'), { toWav } = await load('/src/audio/offline.ts');
      const u = new Uint8Array(await (toWav(await labClip(bpm, v)) as Blob).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
    }, [bpm, v] as [number, string]);
    writeFileSync(`clips/xuong-am-${v}-${bpm}.wav`, Buffer.from(b64, 'base64'));
  }
  const peak = await page.evaluate(async () => {
    const load = (p: string) => import(/* @vite-ignore */ p);
    const { renderOffline } = await load('/src/audio/offline.ts'), { parseScore } = await load('/src/importer/parseScore.ts'), { Session } = await load('/src/playback/session.ts'), { SAMPLES } = await load('/src/ui/samples.ts');
    const out: Record<string, number> = {};
    for (const s of SAMPLES as { id: string; xml: string }[]) {
      const sc = parseScore(s.xml), se = new Session(sc, { from: 0, to: sc.measures.length - 1, mode: 'steady', loop: false, countBars: 1, recount: true, demoOnce: false, part: 0, staff: 0, voice: '', singStaff: 0, chordPick: 'high', nameBy: 'written', countMode: 'always', subdivide: true, modelInPlay: false, singInPlay: false, timbre: 'pluck' });
      const lv = { click: { vol: 0.75, mute: false }, count: { vol: 0.85, mute: false }, sing: { vol: 0.8, mute: false }, model: { vol: 0.55, mute: false }, accomp: { vol: 0.5, mute: false } };
      const b = await renderOffline([se.at(0), se.at(1)], { levels: lv, voice: 'nu' }); let p = 0; for (const v of b.getChannelData(0)) p = Math.max(p, Math.abs(v)); out[s.id] = +p.toFixed(2);
    }
    return out;
  });
  console.log('Đỉnh biên độ', peak); Object.values(peak).forEach((p) => expect(p).toBeLessThan(1));
});
test.afterAll(() => { if (report.length) { mkdirSync('test-results', { recursive: true }); writeFileSync(`test-results/do-am-thanh-${process.pid}.txt`, report.join('\n') + '\n'); } });

for (const timbre of ['flute', 'violin', 'nhi', 'bau', 'sax', 'bass', 'guitar', 'uke', 'nguyet']) {
  test('Âm sắc ' + timbre + ' đúng cao độ và mốc vào', async ({ page }) => {
    check(timbre, measure(await render(page, { sample: 'kiem-tra-nhip', layer: 'model', timbre })));
  });
}
