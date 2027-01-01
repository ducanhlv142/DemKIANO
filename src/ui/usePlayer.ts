import type { Backing } from '../audio/synth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, type Position } from '../audio/engine';
import { LiveMixer, type Levels } from '../audio/mixer';
import type { VoiceId } from '../audio/bank';
import type { Segment, Session } from '../playback/session';
import { Painter } from './painter';

export type PlayState = 'idle' | 'loading' | 'playing' | 'paused' | 'interrupted';
interface Args { backing?: Backing; session: Session | null; scale: number; levels: Levels; voice: VoiceId; shift: number; offsetMs: number; awake: boolean; onHalt(session: Session, measure: number | null): void; overlay: () => HTMLElement | null; hud: () => HTMLElement | null }

/** Cầu nối React ↔ bộ phát. React chỉ biết trạng thái nút; vị trí nhạc nằm ở đồng hồ âm thanh. */
export function usePlayer(a: Args) {
  const [state, setState] = useState<PlayState>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const args = useRef(a); 
  const mixer = useRef<LiveMixer | null>(null), engine = useRef<Engine | null>(null);
  const held = useRef<Position | null>(null);
  const stateRef = useRef<PlayState>('idle');
  const [painter] = useState(() => new Painter(() => args.current.overlay(), () => args.current.hud()));
  const go = useCallback((s: PlayState) => { stateRef.current = s; setState(s); }, []);
  const wake = useRef<WakeLockSentinel | null>(null);
  /** Chỉ giữ màn hình sáng trong lúc phát. Thiết bị từ chối thì buổi tập vẫn chạy bình thường. */
  const keepAwake = useCallback(async () => {
    const on = () => args.current.awake && stateRef.current === 'playing' && !document.hidden;
    if (!on() || wake.current || !('wakeLock' in navigator)) return;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (!on()) { void l.release(); return; }
      wake.current = l; l.addEventListener('release', () => { if (wake.current === l) wake.current = null; });
    } catch { /* hệ điều hành từ chối, ví dụ khi pin yếu */ }
  }, []);
  useEffect(() => { args.current = a; });

  const getSeg = useCallback((i: number) => args.current.session?.at(i) ?? null, []);
  const halt = useCallback((s: PlayState) => {
    const p = engine.current?.stop() ?? null;
    const w = wake.current; wake.current = null; void w?.release().catch(() => undefined);
    const se = args.current.session, at = s === 'idle' ? null : (p ?? held.current);
    if (se) args.current.onHalt(se, at && at.seg.kind !== 'count' ? [...se.perf.measures].reverse().find((m) => m.t <= at.t + 1e-6)?.index ?? null : null);
    if (s === 'idle') { held.current = null; painter.reset(); } else if (p) held.current = p;
    go(s);
  }, [go, painter]);

  /** Tạo và mở khóa âm thanh. Gọi ngay trong lúc xử lý thao tác chạm thì trình duyệt mới cho phát. */
  const unlock = useCallback(() => {
    if (!mixer.current) {
      mixer.current = new LiveMixer(args.current.levels);
      engine.current = new Engine(mixer.current);
      engine.current.onEnd = () => halt('idle');
      const ctx = mixer.current.ctx;
      ctx.addEventListener('statechange', () => { if (ctx.state !== 'running' && stateRef.current === 'playing') halt('interrupted'); });
    }
    return { m: mixer.current, resumed: mixer.current.ctx.resume() };
  }, [halt]);

  const begin = useCallback(async (index: number, t: number, lead = false) => {
    if (!args.current.session) return;
    const { m, resumed } = unlock();
    go('loading');
    await resumed;
    await m.setVoice(args.current.voice, args.current.shift, args.current.backing);
    setVoiceError(m.bankError);
    if (stateRef.current !== 'loading') return;
    m.setLevels(args.current.levels);
    const s = args.current.session;
    if (lead) {
      // Vào lại sau gián đoạn: đếm một ô rồi chơi tiếp từ đầu ô đang dở.
      const seg = s.at(index);
      if (seg?.kind === 'count') t = 0;
      else if (seg) {
        const pm = [...s.perf.measures].reverse().find((x) => x.t <= t + 1e-6)!;
        const c: Segment = { ...s.countSegment(1, pm.index), next: seg.kind };
        // Lượt 0 là đếm; lượt 1 là phần còn lại của lượt cũ; sau đó như thường.
        engine.current!.start((i) => (i === index - 1 ? c : getSeg(i)), args.current.scale, index - 1, 0);
        engine.current!.skipInto(index, pm.t);
        go('playing'); void keepAwake(); return;
      }
    }
    engine.current!.start(getSeg, args.current.scale, index, t);
    go('playing'); void keepAwake();
  }, [getSeg, go, unlock, keepAwake]);

  const toggle = useCallback(() => {
    const s = stateRef.current;
    if (s === 'playing' || s === 'loading') halt('paused');
    else if (s === 'interrupted' && held.current) void begin(held.current.index, held.current.t, true);
    else if (s === 'paused' && held.current) void begin(held.current.index, held.current.t);
    else void begin(0, 0);
  }, [begin, halt]);
  const toA = useCallback(() => { const p = stateRef.current === 'playing'; halt('idle'); if (p) void begin(0, 0); }, [begin, halt]);
  /** Phát từ một ô trong đoạn, giữ nguyên lượt hiện tại. */
  const seek = useCallback((measure: number) => {
    const s = args.current.session; if (!s) return;
    const pm = s.perf.measures.find((m) => m.index === measure); if (!pm) return;
    const cur = engine.current?.playing ? engine.current.position() : held.current;
    let i = cur?.index ?? 0;
    while (s.at(i)?.kind === 'count') i++;
    const was = stateRef.current;
    halt('paused');
    const seg = s.at(i); if (!seg) return;
    held.current = { index: i, seg, t: pm.t }; painter.reset();
    if (was === 'playing') void begin(i, pm.t);
  }, [begin, halt, painter]);

  /** Mở lại bài ở chỗ đã dừng lần trước; chờ người dùng bấm, lúc đó có đếm lấy đà. */
  const restore = useCallback((measure: number) => {
    const s = args.current.session, pm = s?.perf.measures.find((m) => m.index === measure); if (!s || !pm || stateRef.current !== 'idle') return;
    let i = 0; while (s.at(i)?.kind === 'count') i++;
    const seg = s.at(i); if (!seg) return;
    held.current = { index: i, seg, t: pm.t }; painter.reset(); go('interrupted');
  }, [go, painter]);
  /** Rời bài: dừng tiếng nhưng nhớ chỗ đang dở. */
  const leave = useCallback(() => {
    if (stateRef.current === 'playing' || stateRef.current === 'loading') halt('paused');
    engine.current?.stop(); held.current = null; painter.reset(); go('idle');
  }, [go, halt, painter]);

  // Đổi tốc độ hay các lớp trong lúc phát
  const { session, scale, levels, voice, shift, backing } = a;
  const prev = useRef<Session | null>(null);
  useEffect(() => {
    const e = engine.current, old = prev.current; prev.current = session;
    if (!session || !old || old === session) { if (e?.playing) e.update(scale); return; }
    const same = old.score === session.score && (['from', 'to', 'mode', 'countBars', 'recount', 'demoOnce', 'loop'] as const).every((k) => old.cfg[k] === session.cfg[k]);
    if (!same) { if (stateRef.current !== 'idle') halt('idle'); }
    else if (e?.playing) e.update(scale, getSeg);
  }, [session, scale, getSeg, halt]);
  useEffect(() => { mixer.current?.setLevels(levels); }, [levels]);
  const { awake } = a;
  useEffect(() => { if (awake) void keepAwake(); else { const w = wake.current; wake.current = null; void w?.release().catch(() => undefined); } }, [awake, keepAwake]);
  useEffect(() => { const m = mixer.current; if (m) void m.setVoice(voice, shift, backing).then(() => setVoiceError(m.bankError)); }, [voice, shift, backing]);

  useEffect(() => {
    const timer = setInterval(() => engine.current?.pump(), 25);
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { session: s, scale: sc, offsetMs } = args.current;
      if (!s) return;
      const e = engine.current;
      const p = e?.playing ? e.position(mixer.current!.heardNow() - offsetMs / 1000) : held.current;
      painter.paint(p, s, sc);
    };
    raf = requestAnimationFrame(draw);
    const hide = () => { if (document.hidden && (stateRef.current === 'playing' || stateRef.current === 'loading')) halt('interrupted'); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    return () => { clearInterval(timer); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', hide); };
  }, [halt, painter]);
  useEffect(() => () => { engine.current?.stop(); void mixer.current?.ctx.close(); mixer.current = null; engine.current = null; }, []);

  return { state, unlock, restore, leave, toggle, toA, seek, painter, voiceError, stop: useCallback(() => halt('idle'), [halt]), probe: useCallback(() => ({ pos: engine.current?.position() ?? null, now: mixer.current?.now() ?? 0 }), []) };
}
