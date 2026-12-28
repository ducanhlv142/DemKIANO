import { Stage } from './Stage';
import { STAGES, type StageId } from './stages';

export function StageGrid({ value, onPick }: { value: StageId; onPick(id: StageId): void }) {
  return <div className="stages" role="group" aria-label="Chọn sân khấu">
    {STAGES.map((s) => <button key={s.id} type="button" aria-pressed={s.id === value} aria-label={`Sân khấu ${s.name}`} title={s.name} onClick={() => onPick(s.id)}>
      <span className="thumb" data-stage={s.id}><Stage id={s.id} /><i className="leaf" /></span><span className="cap"><b>{s.name}</b><small>{s.about}</small></span></button>)}
  </div>;
}
