import { Icon } from './icons';
import { PROFILES } from './profiles';

export function Instrument({
  id,
  change,
}: {
  id: string;
  change(id: string): void;
}) {
  return (
    <section className="instrument">
      <label className="pickSong">
        <span>Nhạc cụ của bạn</span>
        <select aria-label="Chọn nhạc cụ" value={id} onChange={(e) => change(e.target.value)}>
          <option value="">Theo bản nhạc</option>
          {PROFILES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <Icon n="down" />
      </label>
    </section>
  );
}
