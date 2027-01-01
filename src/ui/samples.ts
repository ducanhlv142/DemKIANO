const files = import.meta.glob('../samples/*.musicxml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const get = (id: string) => files[`../samples/${id}.musicxml`]!;
export const SAMPLES = [
  { id: 'sao-vao-lai', name: 'Gió qua đồi', about: 'Sáo và piano đệm, 12 ô, nghỉ hai ô rồi vào lại', from: 9, to: 12 },
  { id: 'kiem-tra-nhip', name: 'Bài kiểm tra nhịp', about: 'Một dòng giai điệu, 4 ô, đen = 60' },
  { id: 'violin-ngan-dai', name: 'Chiều ngân dài', about: 'Violin, nhịp 3/4, nốt ngân qua ô' },
  { id: 'piano-hai-khuong', name: 'Hai khuông trò chuyện', about: 'Piano hai khuông' },
  { id: 'guitar-hop-am', name: 'Bốn hợp âm mở', about: 'Guitar, nốt hợp âm và ký hiệu hợp âm' },
  { id: 'clarinet-si-giang', name: 'Clarinet Si giáng', about: 'Nhạc cụ chuyển âm' },
  { id: 'nhip-6-8', name: 'Thuyền nhịp sáu tám', about: 'Giọng hát, 6/8, hai phách lớn' },
  { id: 'tiet-tau-tong-hop', name: 'Tiết tấu tổng hợp', about: 'Lấy đà, chùm ba, đảo phách, nối, nhắc lại, đổi tempo' },
  { id: 'trong-co-ban', name: 'Trống cơ bản', about: 'Tiết tấu, không có cao độ' },
  { id: 'tranh-luot-day', name: 'Lướt dây đàn tranh', about: 'Á lên và xuống · Đô ngũ cung, 16 dây' },
].map((s) => { const xml = get(s.id), n = (t: string) => new RegExp(`<${t}>(\\d+)`).exec(xml)?.[1] ?? '4'; return { ...s, xml, /** Số chỉ nhịp đầu bài, hiện ở danh sách */ meter: [n('beats'), n('beat-type')] as const }; });
