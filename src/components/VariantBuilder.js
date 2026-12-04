'use client'

export default function VariantBuilder({ variants, onChange }) {
  const addGroup = () => {
    onChange([
      ...variants,
      {
        name: variants.length === 0 ? 'Size' : 'Color',
        options: [{ value: '', price: '', stock: '0' }],
      },
    ])
  }

  const removeGroup = (groupIndex) => {
    onChange(variants.filter((_, idx) => idx !== groupIndex))
  }

  const updateGroupName = (groupIndex, name) => {
    onChange(
      variants.map((g, idx) => (idx === groupIndex ? { ...g, name } : g))
    )
  }

  const addOption = (groupIndex) => {
    onChange(
      variants.map((g, idx) =>
        idx === groupIndex
          ? {
              ...g,
              options: [...g.options, { value: '', price: '', stock: '0' }],
            }
          : g
      )
    )
  }

  const removeOption = (groupIndex, optIndex) => {
    onChange(
      variants.map((g, idx) =>
        idx === groupIndex
          ? { ...g, options: g.options.filter((_, oi) => oi !== optIndex) }
          : g
      )
    )
  }

  const updateOption = (groupIndex, optIndex, key, val) => {
    onChange(
      variants.map((g, idx) =>
        idx === groupIndex
          ? {
              ...g,
              options: g.options.map((o, oi) =>
                oi === optIndex ? { ...o, [key]: val } : o
              ),
            }
          : g
      )
    )
  }

  return (
    <div className="pt-2 border-t border-[#E3D2B4]/80">
      <div className="flex items-center justify-between mb-2">
        <div>
          <label className="block text-xs font-medium text-[#5B5347]">
            Product variants (optional)
          </label>
          <p className="text-[11px] text-[#8A7C63]">
            Add Size, Color, etc. with per-option stock and optional price override.
          </p>
        </div>
        <button
          type="button"
          onClick={addGroup}
          className="text-xs font-medium text-[#A6472F] hover:underline shrink-0"
        >
          + Add variant
        </button>
      </div>

      {variants.length > 0 && (
        <div className="space-y-3 mt-3">
          {variants.map((group, gIdx) => (
            <div
              key={gIdx}
              className="rounded-xl border border-[#E3D2B4] bg-white/50 p-3 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={group.name}
                  onChange={(e) => updateGroupName(gIdx, e.target.value)}
                  placeholder="Variant name (e.g. Size)"
                  className="flex-1 bg-transparent border-b border-[#DDCBAE] focus:border-[#A6472F] outline-none py-1 text-sm font-medium text-[#241F1C]"
                />
                <button
                  type="button"
                  onClick={() => removeGroup(gIdx)}
                  className="text-xs text-[#8A7C63] hover:text-[#A6472F]"
                >
                  Remove
                </button>
              </div>

              <div className="space-y-2">
                {group.options.map((opt, oIdx) => (
                  <div key={oIdx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={opt.value}
                      onChange={(e) => updateOption(gIdx, oIdx, 'value', e.target.value)}
                      placeholder="Option (e.g. M)"
                      className="col-span-5 bg-white/80 border border-[#DDCBAE] rounded-lg px-2.5 py-1.5 text-xs text-[#241F1C] outline-none focus:border-[#A6472F]"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={opt.price ?? ''}
                      onChange={(e) => updateOption(gIdx, oIdx, 'price', e.target.value)}
                      placeholder="Price (opt)"
                      className="col-span-3 bg-white/80 border border-[#DDCBAE] rounded-lg px-2 py-1.5 text-xs text-[#241F1C] outline-none focus:border-[#A6472F]"
                    />
                    <input
                      type="number"
                      min="0"
                      value={opt.stock ?? '0'}
                      onChange={(e) => updateOption(gIdx, oIdx, 'stock', e.target.value)}
                      placeholder="Stock"
                      className="col-span-3 bg-white/80 border border-[#DDCBAE] rounded-lg px-2 py-1.5 text-xs text-[#241F1C] outline-none focus:border-[#A6472F]"
                    />
                    <button
                      type="button"
                      onClick={() => removeOption(gIdx, oIdx)}
                      aria-label="Remove option"
                      className="col-span-1 text-xs text-[#8A7C63] hover:text-[#A6472F] text-center"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => addOption(gIdx)}
                className="text-xs font-medium text-[#5B5347] hover:text-[#A6472F]"
              >
                + Add option
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
