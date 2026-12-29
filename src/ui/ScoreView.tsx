import { useEffect, useRef, useState } from 'react';
import type { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import type { Score } from '../model/types';
import { createOsmd, scoreFont, readLayout, type Layout } from './scoreLayout';

interface Props {
  score: Score; from: number; to: number; pickFirst: number | null; soloPart: number | null; zoom: number;
  onLayout(l: Layout | null, scroller: HTMLElement): void; onMeasure(i: number): void; onError(m: string): void;
  overlay: React.RefObject<HTMLDivElement | null>;
}
export function ScoreView({ score, from, to, pickFirst, soloPart, zoom, onLayout, onMeasure, onError, overlay }: Props) {
  const host = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null);
  const osmd = useRef<OpenSheetMusicDisplay | null>(null);
  const loaded = useRef<Score | null>(null);
  const [layout, setLayout] = useState<{ score: Score; l: Layout } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let timer = 0;
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(() => { const e = scroller.current; if (e) setSize((s) => (s.w === e.clientWidth && s.h === e.clientHeight ? s : { w: e.clientWidth, h: e.clientHeight })); }, 120); });
    ro.observe(scroller.current!);
    return () => { ro.disconnect(); clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (!size.w || !host.current) return;
    let dead = false;
    void (async () => {
      try {
        const o = (osmd.current ??= createOsmd(host.current!));
        if (loaded.current !== score) { onLayout(null, scroller.current!); await scoreFont(); if (dead) return; await o.load(score.xml); loaded.current = score; }
        if (dead) return;
        o.Sheet.Instruments.forEach((ins, i) => { ins.Visible = soloPart === null || soloPart === i; });
        o.zoom = zoom * Math.min(1.3, Math.max(0.72, size.w / 900));
        o.render();
        const l = readLayout(o, score, host.current!);
        setLayout({ score, l }); onLayout(l, scroller.current!);
      } catch (e) { onError(`Không vẽ được khuông nhạc: ${e instanceof Error ? e.message : String(e)}`); onLayout(null, scroller.current!); }
    })();
    return () => { dead = true; };
  }, [score, soloPart, zoom, size.w, size.h, onLayout, onError]);

  const boxes = layout?.score === score ? [...layout.l.measures.values()] : [];
  return (
    <div className="score" ref={scroller} data-testid="score">
      <div className="paper">
        <div className="shade">{boxes.map((m) => (m.index < from || m.index > to) && <i key={m.index} style={{ left: m.x, top: m.y - 14, width: m.w, height: m.h + 28 }} />)}</div>
        <div ref={host} className="osmd" />
        <div ref={overlay} className="overlay" aria-hidden="true" />
        <div className="hits">{boxes.map((m) => {
          const cls = [m.index === from && 'a', m.index === to && 'b', m.index === pickFirst && 'pick'].filter(Boolean).join(' ');
          return <button key={m.index} type="button" className={cls} data-measure={m.index} aria-label={`Ô ${score.measures[m.index]!.number}`} style={{ left: m.x, top: m.y - 16, width: m.w, height: m.h + 32 }} onClick={() => onMeasure(m.index)} />;
        })}</div>
      </div>
    </div>
  );
}
