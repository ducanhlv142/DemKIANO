import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { extractXml } from '../../src/importer/loadFile';
import { parseScore } from '../../src/importer/parseScore';
import { note, sampleXml, wrap } from './helpers';

const u = (s: string) => strToU8(s);
describe('nhập tệp', () => {
  it('đọc .mxl giống hệt .musicxml', () => {
    const a = parseScore(extractXml(new Uint8Array(readFileSync('tests/fixtures/kiem-tra-nhip.mxl'))));
    const b = parseScore(sampleXml('kiem-tra-nhip'));
    expect(a.notes).toEqual(b.notes);
  });
  it('nhận UTF-16', () => {
    const s = '\uFEFF' + sampleXml('kiem-tra-nhip').replace('UTF-8', 'UTF-16');
    const b = new Uint8Array(new Uint16Array([...s].map((c) => c.charCodeAt(0))).buffer);
    expect(parseScore(extractXml(b)).title).toBe('Bài kiểm tra nhịp');
  });
  it.each([
    ['rỗng', new Uint8Array(), /rỗng/],
    ['PDF', u('%PDF-1.7'), /ảnh hoặc PDF/],
    ['PNG', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), /ảnh hoặc PDF/],
    ['MIDI', u('MThd....'), /MIDI/],
    ['văn bản', u('xin chào'), /không phải MusicXML/],
    ['zip hỏng', u('PK\x03\x04hỏng'), /hỏng|container/],
    ['zip thiếu container', zipSync({ 'a.xml': u('<a/>') }), /container\.xml/],
    ['container trỏ ra ngoài', zipSync({ 'META-INF/container.xml': u('<container><rootfiles><rootfile full-path="https://x.y/a.xml"/></rootfiles></container>') }), /trỏ ra ngoài/],
    ['container trỏ tệp không có', zipSync({ 'META-INF/container.xml': u('<container><rootfiles><rootfile full-path="b.xml"/></rootfiles></container>') }), /không có trong gói/],
    ['bom nén', zipSync({ 'a.xml': new Uint8Array(45_000_000) }), /quá lớn/],
  ])('từ chối %s', (_n, bytes, re) => expect(() => extractXml(bytes)).toThrow(re));
  it.each([
    ['ENTITY', '<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><score-partwise/>', /ENTITY/],
    ['XML lỗi', '<score-partwise><part>', /lỗi cú pháp/],
    ['không phải bản nhạc', '<html/>', /không phải bản nhạc/],
    ['timewise', '<score-timewise/>', /timewise/],
    ['không có nốt', wrap(['']), /không có nốt/],
    ['thiếu divisions', wrap([note('C', 4, 2)]).replace('<divisions>2</divisions>', ''), /divisions/],
    ['trường độ sai', wrap([note('C', 4, 2).replace('>2<', '>abc<')]), /trường độ/],
    ['cao độ sai', wrap([note('H', 4, 2)]), /cao độ/],
  ])('báo lỗi rõ khi %s', (_n, xml, re) => expect(() => parseScore(xml)).toThrow(re));
  it('cảnh báo cấu trúc chưa hỗ trợ kèm số ô', () => {
    const s = parseScore(wrap([note('C', 4, 8), `<barline location="left"><ending number="1" type="start"/></barline>${note('D', 4, 8)}<barline location="right"><repeat direction="backward"/></barline>`, `<direction><direction-type><segno/></direction-type></direction>${note('E', 4, 8)}`]));
    expect(s.warnings.filter((w) => w.severe).map((w) => w.measure)).toEqual([1, 2]);
  });
});
