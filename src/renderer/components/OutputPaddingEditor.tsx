import { useEffect, useState } from 'react';
import type { ContentType, OutputPadding } from '../../shared/types';

// Matches .output-root's own padding in src/output/output.css, so turning custom padding
// on starts from what the presets already draw.
const DEFAULT_PADDING: OutputPadding = { top: 32, right: 48, bottom: 32, left: 48 };
const MAX_PADDING = 600;

const SIDES: { key: keyof OutputPadding; label: string }[] = [
  { key: 'top', label: 'Top' },
  { key: 'right', label: 'Right' },
  { key: 'bottom', label: 'Bottom' },
  { key: 'left', label: 'Left' },
];

interface Props {
  contentType: ContentType;
}

export default function OutputPaddingEditor({ contentType }: Props) {
  const [open, setOpen] = useState(false);
  const [padding, setPadding] = useState<OutputPadding | null>(null);
  // Draft text per side, so a half-typed or empty field isn't saved (or snapped back)
  // on every keystroke; it's committed on blur / Enter.
  const [draft, setDraft] = useState<Record<keyof OutputPadding, string>>(toDraft(DEFAULT_PADDING));
  const typeLabel = contentType === 'bible' ? 'Bible' : 'Song';

  useEffect(() => {
    window.api.getOutputPadding(contentType).then((p) => {
      setPadding(p ?? null);
      setDraft(toDraft(p ?? DEFAULT_PADDING));
    });
  }, [contentType]);

  async function save(next: OutputPadding | null) {
    const saved = await window.api.setOutputPadding(contentType, next);
    setPadding(saved ?? null);
    setDraft(toDraft(saved ?? DEFAULT_PADDING));
  }

  function commit(side: keyof OutputPadding) {
    if (!padding) return;
    const value = Number(draft[side]);
    if (draft[side].trim() === '' || !Number.isFinite(value)) {
      setDraft((d) => ({ ...d, [side]: String(padding[side]) }));
      return;
    }
    const clamped = Math.min(Math.max(Math.round(value), 0), MAX_PADDING);
    if (clamped === padding[side]) {
      setDraft((d) => ({ ...d, [side]: String(clamped) }));
      return;
    }
    save({ ...padding, [side]: clamped });
  }

  return (
    <div className="style-advanced">
      <button
        type="button"
        className="style-advanced__toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> Advanced
      </button>
      {open && (
        <div className="style-advanced__body">
          <label className="style-advanced__check">
            <input
              type="checkbox"
              checked={padding !== null}
              onChange={(e) => save(e.target.checked ? DEFAULT_PADDING : null)}
            />
            Custom padding
          </label>
          <div className="style-advanced__grid" role="group" aria-label={`${typeLabel} custom padding`}>
            {SIDES.map(({ key, label }) => (
              <label key={key} className="style-advanced__field">
                <span>{label}</span>
                <input
                  type="number"
                  min={0}
                  max={MAX_PADDING}
                  step={1}
                  className="field-select style-advanced__input"
                  aria-label={`${typeLabel} padding ${label.toLowerCase()}`}
                  disabled={padding === null}
                  value={draft[key]}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                  onBlur={() => commit(key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commit(key);
                  }}
                />
                <span className="style-advanced__unit">px</span>
              </label>
            ))}
          </div>
          <p className="settings-section__body">
            Space inside the caption box, in pixels of the OBS output. Bottom and sides move the
            text away from the frame edges; top adds room above the text. Applies to every {typeLabel.toLowerCase()}{' '}
            style. Unchecked, each style uses its own padding.
          </p>
        </div>
      )}
    </div>
  );
}

function toDraft(p: OutputPadding): Record<keyof OutputPadding, string> {
  return { top: String(p.top), right: String(p.right), bottom: String(p.bottom), left: String(p.left) };
}
