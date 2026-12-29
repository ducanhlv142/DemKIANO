/** Các sân khấu người dùng chọn được. Màu nằm trong stage.css, tranh nằm trong Stage.tsx. */
export type StageId = 'nhung' | 'jazz' | 'nhahat' | 'trang' | 'denlong' | 'roinuoc';
export type Motion = 'day' | 'nhe';
/** bar: màu thanh trạng thái của trình duyệt */
export const STAGES: { id: StageId; name: string; about: string; bar: string }[] = [
  { id: 'nhung', name: 'Nhung đỏ', about: 'Nhà hát cổ điển, rèm nhung và đèn vàng ấm', bar: '#26070e' },
  { id: 'jazz', name: 'Câu lạc bộ jazz', about: 'Tường gạch, đèn neon, đèn thả đung đưa', bar: '#0b1226' },
  { id: 'nhahat', name: 'Nhà hát ban ngày', about: 'Nền sáng, cột trắng, rèm xanh ngọc; dễ nhìn khi phòng sáng', bar: '#fbf6ea' },
  { id: 'trang', name: 'Đêm trăng', about: 'Sân khấu ngoài trời, dây đèn và đom đóm', bar: '#081823' },
  { id: 'denlong', name: 'Phố đèn lồng', about: 'Mái ngói, đèn lồng đung đưa, hoa đăng trôi', bar: '#2a0f09' },
  { id: 'roinuoc', name: 'Múa rối nước', about: 'Thủy đình, rèm tre, mặt nước gợn sóng', bar: '#072421' },
];
export const stageOf = (id: string | undefined) => STAGES.find((s) => s.id === id) ?? STAGES[0]!;
