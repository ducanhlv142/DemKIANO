import { useState } from 'react';
import { demoStrings, parseStrings, stringNames } from '../playback/tranh';
import { Icon } from './icons';
import { PROFILES } from './profiles';

export function Strings({ value, change }: { value?: number[]; change(v?: number[]): void }) {
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState('');
  const parsed = parseStrings(draft);
  const examples = [16, 17, 19, 21];
  const preset = value && examples.find((n) => stringNames(demoStrings(n)) === stringNames(value));
  return (
    <div className="strings">
      <label className="pickSong">
        <span>Lên dây</span>
        <select
          aria-label="Lên dây đàn tranh"
          value={edit ? 'edit' : preset || (value ? 'custom' : '')}
          onChange={(e) => {
            const key = e.target.value;
            setEdit(key === 'edit');
            if (key === 'edit') setDraft(stringNames(value ?? demoStrings(16)));
            else if (key !== 'custom') change(key ? demoStrings(Number(key)) : undefined);
          }}
        >
          <option value="">Chỉ nốt gốc</option>
          {examples.map((n) => (
            <option key={n} value={n}>
              Đô ngũ cung · {n} dây
            </option>
          ))}
          {value && !preset && <option value="custom">{value.length} dây riêng</option>}
          <option value="edit">Nhập từng dây…</option>
        </select>
        <Icon n="down" />
      </label>
      {edit ? (
        <>
          <label>
            Nhập từ thấp lên cao, ví dụ C4 D4 E4 G4 A4 C5
            <textarea aria-label="Cao độ từng dây" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={240} />
          </label>
          <div>
            <button
              type="button"
              className="btn small gold"
              disabled={!parsed}
              onClick={() => {
                if (parsed) {
                  change(parsed);
                  setEdit(false);
                }
              }}
            >
              Áp dụng{parsed ? ' ' + parsed.length + ' dây' : ''}
            </button>
            <button className="btn small" type="button" onClick={() => setEdit(false)}>
              Hủy
            </button>
          </div>
          {!parsed && <small role="alert">Cần 2–48 nốt tăng dần, ghi cả số quãng tám. Có thể dùng # hoặc b.</small>}
        </>
      ) : (
        <small>{value ? stringNames(value) : 'Chọn dây để phát ngón Á. Bài mẫu lướt dây có sẵn 16 dây Đô ngũ cung.'}</small>
      )}
    </div>
  );
}

export function Instrument({
  id,
  change,
  tuning,
  tune,
}: {
  id: string;
  change(id: string): void;
  tuning?: number[];
  tune(v?: number[]): void;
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
      {id === 'tranh' && <Strings value={tuning} change={tune} />}
    </section>
  );
}
