// Sinh các bài mẫu MusicXML tự viết (và bản .mxl) vào src/samples. Chạy: npm run samples
// Cú pháp nốt: "C4:1" nốt đen, "r:4" lặng, "C4+E4:2" hợp âm, hậu tố t=chùm ba, ~=nối, ( )=luyến, "Rm" nghỉ trọn ô.
import { writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
const DIV = 12;
const TYPES = [[4, 'whole'], [2, 'half'], [1, 'quarter'], [0.5, 'eighth'], [0.25, '16th'], [0.125, '32nd']];
const num = (s) => (s.includes('/') ? s.split('/')[0] / s.split('/')[1] : +s);
const DRUM = { kick: ['F', 4, 36], snare: ['C', 5, 38], hat: ['G', 5, 42], tom: ['A', 4, 45], crash: ['A', 5, 49] };

function noteType(q, triplet) {
  const v = triplet ? q * 1.5 : q;
  for (const [len, name] of TYPES) {
    if (Math.abs(v - len) < 1e-9) return `<type>${name}</type>`;
    if (Math.abs(v - len * 1.5) < 1e-9) return `<type>${name}</type><dot/>`;
  }
  throw new Error('Trường độ không ghi được: ' + q);
}
function voiceXml(src, { staff, voice, measureLen, drum, tieState }) {
  let out = '', used = 0;
  for (const tok of src.trim().split(/\s+/)) {
    if (tok === 'Rm') {
      out += `<note><rest measure="yes"/><duration>${measureLen * DIV}</duration><voice>${voice}</voice>${staff ? `<staff>${staff}</staff>` : ''}</note>`;
      used += measureLen; continue;
    }
    const m = /^([^:]+):([\d./]+)([t~()]*)$/.exec(tok);
    if (!m) throw new Error('Token sai: ' + tok);
    const q = num(m[2]), fl = m[3], tri = fl.includes('t');
    m[1].split('+').forEach((p, i) => {
      let head, inst = '', midi = p;
      if (p === 'r') head = '<rest/>';
      else if (drum) {
        const [s, o] = DRUM[p]; head = `<unpitched><display-step>${s}</display-step><display-octave>${o}</display-octave></unpitched>`; inst = `<instrument id="P-${p}"/>`;
      } else {
        const [, s, a, o] = /^([A-G])([#b]*)(\d)$/.exec(p); const alt = [...a].reduce((x, c) => x + (c === '#' ? 1 : -1), 0);
        head = `<pitch><step>${s}</step>${alt ? `<alter>${alt}</alter>` : ''}<octave>${o}</octave></pitch>`;
      }
      const stop = tieState.has(midi), start = fl.includes('~');
      if (stop) tieState.delete(midi);
      if (start) tieState.add(midi);
      const ties = (stop ? '<tie type="stop"/>' : '') + (start ? '<tie type="start"/>' : '');
      const nota = (stop ? '<tied type="stop"/>' : '') + (start ? '<tied type="start"/>' : '') +
        (!i && fl.includes('(') ? '<slur type="start" number="1"/>' : '') + (!i && fl.includes(')') ? '<slur type="stop" number="1"/>' : '');
      out += `<note>${i ? '<chord/>' : ''}${head}<duration>${Math.round(q * DIV)}</duration>${ties}${inst}<voice>${voice}</voice>${noteType(q, tri)}` +
        (tri ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '') +
        (drum && p === 'hat' ? '<notehead>x</notehead>' : '') + (staff ? `<staff>${staff}</staff>` : '') + (nota ? `<notations>${nota}</notations>` : '') + '</note>\n';
    });
    used += q;
  }
  return { out, used };
}
function song({ title, time = [4, 4], key = 0, tempo, beatUnit = 'quarter', dot = false, qpm, parts, marks = {} }) {
  const len = (time[0] * 4) / time[1];
  let x = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${title}</work-title></work><identification><creator type="composer">KUVKO Music (bài mẫu tự viết)</creator><rights>CC0</rights></identification><part-list>`;
  parts.forEach((p, i) => {
    x += `<score-part id="P${i + 1}"><part-name>${p.name}</part-name>`;
    if (p.drum) for (const k in DRUM) x += `<score-instrument id="P-${k}"><instrument-name>${k}</instrument-name></score-instrument>`;
    if (p.drum) for (const k in DRUM) x += `<midi-instrument id="P-${k}"><midi-channel>10</midi-channel><midi-unpitched>${DRUM[k][2] + 1}</midi-unpitched></midi-instrument>`;
    x += '</score-part>';
  });
  x += '</part-list>\n';
  parts.forEach((p, pi) => {
    x += `<part id="P${pi + 1}">\n`;
    const staves = p.staves; const n = staves[0].length; const ties = staves.map(() => new Set());
    for (let m = 0; m < n; m++) {
      const mk = marks[m + 1] ?? {}; const pick = mk.pickup;
      x += `<measure number="${marks[1]?.pickup ? m : m + 1}"${pick ? ' implicit="yes"' : ''}>`;
      if (mk.repeatStart) x += '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>';
      if (!m) {
        x += `<attributes><divisions>${DIV}</divisions><key><fifths>${p.key ?? key}</fifths></key><time><beats>${time[0]}</beats><beat-type>${time[1]}</beat-type></time>${staves.length > 1 ? `<staves>${staves.length}</staves>` : ''}`;
        (p.clefs ?? ['G2']).forEach((c, i) => { x += c === 'perc' ? '<clef><sign>percussion</sign></clef>' : `<clef number="${i + 1}"><sign>${c[0]}</sign><line>${c[1]}</line>${c[2] ? '<clef-octave-change>-1</clef-octave-change>' : ''}</clef>`; });
        if (p.transpose) x += `<transpose><diatonic>${p.transpose[0]}</diatonic><chromatic>${p.transpose[1]}</chromatic></transpose>`;
        x += '</attributes>';
      }
      const t = m ? mk.tempo : tempo && { per: tempo, unit: beatUnit, dot, qpm: qpm ?? tempo };
      if (t && !pi) x += `<direction placement="above"><direction-type><metronome><beat-unit>${t.unit ?? 'quarter'}</beat-unit>${t.dot ? '<beat-unit-dot/>' : ''}<per-minute>${t.per}</per-minute></metronome></direction-type><sound tempo="${t.qpm ?? t.per}"/></direction>`;
      const h = p.harmony?.[m]; if (h) { x += h.split(' ').map((c) => { const [, r, a, k] = /^([A-G])([#b]?)(.*)$/.exec(c); return `<harmony><root><root-step>${r}</root-step>${a ? `<root-alter>${a === '#' ? 1 : -1}</root-alter>` : ''}</root><kind text="${k}">${{ '': 'major', m: 'minor', 7: 'dominant' }[k]}</kind></harmony>`; }).join(''); }
      staves.forEach((s, si) => {
        const voices = s[m].split('|');
        voices.forEach((v, vi) => {
          const r = voiceXml(v, { staff: staves.length > 1 ? si + 1 : 0, voice: si * 4 + vi + 1, measureLen: len, drum: p.drum, tieState: ties[si] });
          if (Math.abs(r.used - (pick ?? len)) > 1e-9 && !mk.short) throw new Error(`${title}: ô ${m + 1} dài ${r.used}`);
          x += r.out;
          if (si < staves.length - 1 || vi < voices.length - 1) x += `<backup><duration>${r.used * DIV}</duration></backup>`;
        });
      });
      if (mk.repeatEnd) x += '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
      x += '</measure>\n';
    }
    x += '</part>\n';
  });
  return x + '</score-partwise>\n';
}
const S = {
  'kiem-tra-nhip': song({ title: 'Bài kiểm tra nhịp', tempo: 60, parts: [{ name: 'Giai điệu', staves: [['C4:1 D4:.5 E4:.5 F4:2', 'Rm', 'Rm', 'G4:1 A4:1 G4:2']] }] }),
  'sao-vao-lai': song({ title: 'Gió qua đồi', tempo: 72, key: 1, parts: [
    { name: 'Sáo', staves: [['D5:1 B4:1 G4:2', 'A4:1 B4:1 D5:2', 'E5:1.5 D5:.5 B4:2', 'A4:4', 'G4:1 A4:1 B4:2', 'D5:1 E5:1 D5:2', 'B4:1 A4:1 G4:2', 'G4:4',
      'B4:1 D5:1 E5:2', 'Rm', 'Rm', 'D5:1 B4:.5 A4:.5 G4:2']] },
    { name: 'Piano đệm', clefs: ['F4'], staves: [['G2+D3:2 G2+D3:2', 'D3+A3:2 D3+A3:2', 'C3+G3:2 G2+D3:2', 'D3+A3:4', 'G2+D3:2 G2+D3:2', 'D3+A3:2 D3+A3:2', 'G2+D3:2 D3+A3:2', 'G2+D3:4',
      'G2+D3:2 C3+G3:2', 'E3+B3:1 E3+B3:1 E3+B3:1 E3+B3:1', 'D3+A3:1 D3+A3:1 D3+A3:1 D3+A3:1', 'D3+A3:2 G2+D3:2']] }] }),
  'violin-ngan-dai': song({ title: 'Chiều ngân dài', time: [3, 4], key: 2, tempo: 84, parts: [{ name: 'Violin', staves: [['D5:3~', 'D5:2 C#5:1', 'B4:3', 'Rm', 'A4:1( B4:1 C#5:1)', 'D5:1.5 E5:.5 F#5:1', 'E5:3~', 'E5:3', 'r:2 A4:1', 'D5:3']] }] }),
  'piano-hai-khuong': song({ title: 'Hai khuông trò chuyện', tempo: 80, parts: [{ name: 'Piano', clefs: ['G2', 'F4'], staves: [
    ['C5:1 E5:1 G5:2', 'F5:1 D5:1 B4:2', 'C5+E5:2 G4+B4:2', 'C5:4', 'r:2 E5:1 F5:1', 'G5:1 E5:1 D5:2', 'B4+D5:2 B4+D5:2', 'C5+E5+G5:4'],
    ['C3:2 E3:2', 'G2:2 G3:2', 'A2:2 G2:2', 'C3:1 G3:1 E3:2', 'C3:1 E3:1 G3:2', 'G2:2 B2:2', 'G2:1 D3:1 G3:2', 'C3+G3:4']] }] }),
  'guitar-hop-am': song({ title: 'Bốn hợp âm mở', tempo: 76, parts: [{ name: 'Guitar', clefs: ['G28'], harmony: ['C', 'Am', 'F', 'G7', 'C', 'Am', 'F G7', 'C'], staves: [
    ['C3+E3+G3+C4:1 C3+E3+G3+C4:.5 C3+E3+G3+C4:.5 C3+E3+G3+C4:2', 'A2+E3+A3+C4:1 A2+E3+A3+C4:1 A2+E3+A3+C4:2', 'F3+A3+C4:1 F3+A3+C4:.5 F3+A3+C4:.5 F3+A3+C4:2', 'G2+B2+D3+F3:2 r:1 G2+B2+D3+F3:1', 'C3+E3+G3+C4:4', 'A2+E3+A3+C4:1.5 A2+E3+A3+C4:.5 A2+E3+A3+C4:2', 'F3+A3+C4:2 G2+B2+D3+F3:2', 'C3+E3+G3+C4:4']] }] }).replace(/(<kind text="">major<\/kind><\/harmony>)(<harmony><root><root-step>G<\/root-step><\/root><kind text="7">dominant<\/kind>)(<\/harmony>)/, `$1$2<offset>${2 * DIV}</offset>$3`),
  'clarinet-si-giang': song({ title: 'Clarinet Si giáng', tempo: 88, parts: [{ name: 'Clarinet in Bb', transpose: [-1, -2], staves: [['C4:1 D4:1 E4:2', 'F4:1 E4:1 D4:2', 'E4:1 G4:1 C5:2', 'Bb4:1 A4:1 G4:2', 'A4:1 F4:1 D4:2', 'C4:4']] }] }),
  'trong-co-ban': song({ title: 'Trống cơ bản', tempo: 90, parts: [{ name: 'Trống', drum: true, clefs: ['perc'], staves: [['kick+hat:.5 hat:.5 snare+hat:.5 hat:.5 kick+hat:.5 kick+hat:.5 snare+hat:.5 hat:.5', 'kick+hat:.5 hat:.5 snare+hat:.5 kick+hat:.5 hat:.5 kick+hat:.5 snare+hat:.5 hat:.5', 'kick+crash:1 r:1 snare:1 r:1', 'snare:.25 snare:.25 snare:.25 snare:.25 tom:.5 tom:.5 kick:1 r:1']] }] }),
  'nhip-6-8': song({ title: 'Thuyền nhịp sáu tám', time: [6, 8], tempo: 60, beatUnit: 'quarter', dot: true, qpm: 90, parts: [{ name: 'Giọng hát', staves: [['C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5', 'G4:1.5 E4:1.5', 'F4:1 E4:.5 D4:1.5', 'C4:3', 'Rm', 'G4:1 A4:.5 G4:.5 F4:.5 E4:.5', 'D4:1.5 r:.5 G3:.5 B3:.5', 'C4:3']] }] }),
  'tiet-tau-tong-hop': song({ title: 'Tiết tấu tổng hợp', tempo: 80, marks: { 1: { pickup: 1 }, 2: { repeatStart: 1 }, 3: { repeatEnd: 1 }, 5: { tempo: { per: 100 } } }, parts: [{ name: 'Giai điệu', staves: [['G4:1', 'C5:1/3t D5:1/3t E5:1/3t F5:1.5 E5:.5 D5:1', 'C5:.5 E5:1 G5:1 E5:1 C5:.5', 'A4:2 G4:2~', 'G4:2 F4:1( E4:1)', 'D4:1 F#4:1 G4:1~ G4:1', 'C5:4']] }] }),
};
mkdirSync('src/samples', { recursive: true });
for (const [k, v] of Object.entries(S)) writeFileSync(`src/samples/${k}.musicxml`, v);
mkdirSync('tests/fixtures', { recursive: true });
const container = '<?xml version="1.0"?><container><rootfiles><rootfile full-path="scores/bai.musicxml" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>';
writeFileSync('tests/fixtures/kiem-tra-nhip.mxl', zipSync({ mimetype: strToU8('application/vnd.recordare.musicxml'), 'META-INF/container.xml': strToU8(container), 'scores/bai.musicxml': strToU8(S['kiem-tra-nhip']) }));
console.log(Object.keys(S).length, 'bài mẫu');
