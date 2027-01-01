export interface Box { x: number; y: number; w: number; h: number }
/** Một chữ số trên bản nhạc số, kèm mọi dấu đi với nó. */
export interface Num {
  /** 0 là lặng, 1–7 là Đô–Si, 9 là X (gõ, không cao độ) */
  digit: number;
  /** Số chấm trên trừ số chấm dưới */
  octave: number;
  /** Số gạch chân: mỗi gạch chia đôi trường độ */
  lines: number;
  /** Các dấu nằm sau số theo đúng thứ tự in: gạch ngân thêm một phách, chấm thêm một nửa */
  after: ('-' | '.')[];
  acc: '#' | 'b' | 'n' | null;
  box: Box;
  /** Độ chắc của việc đọc chữ số, 0..1 */
  sure: number;
  tie?: boolean;
  slurStart?: boolean;
  slurStop?: boolean;
  /** Nốt đầu của chùm ba: ba nốt liền nhau */
  triplet?: boolean;
}
export interface Bar { x: number; /** Vạch đôi hoặc vạch kết */ double: boolean; repeatEnd: boolean; repeatStart: boolean }
export interface Time { beats: number; beatType: number }
export interface Row {
  box: Box;
  nums: Num[]; bars: Bar[];
  /** Số chỉ nhịp in giữa dòng, tính từ vị trí x */
  times: (Time & { x: number })[];
  endings: { x0: number; x1: number; n: number[] }[];
  /** Dòng này nối vạch đầu dòng với dòng ngay trên: hai bè cùng lúc */
  joined: boolean;
  /** Bài mới bắt đầu ở dòng này, có giọng và nhịp riêng */
  head?: Head;
  /** Đường nối kéo qua cuối dòng, sang số đầu của dòng sau */
  openEnd?: boolean; openStart?: boolean;
}
export interface Head { tonic: string | null; time: Time | null; tempo: number | null }
export interface JianpuPage { rows: Row[]; head: Head; /** Bề cao chữ số, theo điểm ảnh của trang */ size: number }
