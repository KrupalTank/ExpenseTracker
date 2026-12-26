import React, { useState, useEffect } from "react";
import { X, Check } from "lucide-react";

const GRADIENTS = [
  { id: "from-blue-500 to-indigo-600", label: "Ocean" },
  { id: "from-emerald-500 to-teal-600", label: "Emerald" },
  { id: "from-purple-500 to-pink-600", label: "Berry" },
  { id: "from-amber-500 to-orange-600", label: "Sunset" },
  { id: "from-cyan-500 to-blue-600", label: "Sky" },
  { id: "from-rose-500 to-red-600", label: "Crimson" },
  { id: "from-slate-600 to-slate-800", label: "Slate" },
];

export default function SectionFormModal({
  isOpen,
  onClose,
  onSave,
  editingSection,
}) {
  const [name, setName] = useState("");
  const [gradient, setGradient] = useState(GRADIENTS[0].id);

  useEffect(() => {
    if (editingSection) {
      setName(editingSection.name || "");
      setGradient(editingSection.gradient || GRADIENTS[0].id);
    } else {
      setName("");
      setGradient(GRADIENTS[0].id);
    }
  }, [editingSection, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: editingSection?.id,
      name: name.trim(),
      gradient,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden animate-in slide-in-from-bottom duration-200">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-bold text-slate-800">
            {editingSection
              ? "વિભાગ સુધારો (Edit Section)"
              : "નવો વિભાગ (New Section)"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Live Card Preview */}
          <div
            className={`p-4 rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-md`}
          >
            <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">
              Preview
            </p>
            <p className="text-lg font-bold mt-0.5 truncate">
              {name.trim() || "Section Name"}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              વિભાગનું નામ (Section Name)
            </label>
            <input
              type="text"
              required
              placeholder="e.g. College, Home, Radhe Krishna - PG"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none text-slate-900 min-h-[48px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              રંગ પસંદ કરો (Card Color)
            </label>
            <div className="grid grid-cols-7 gap-2">
              {GRADIENTS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGradient(g.id)}
                  className={`h-9 rounded-xl bg-gradient-to-br ${g.id} transition-transform ${
                    gradient === g.id
                      ? "ring-2 ring-offset-2 ring-slate-800 scale-105"
                      : "opacity-80 hover:opacity-100"
                  }`}
                  title={g.label}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 border border-slate-300 font-medium text-slate-700 rounded-xl hover:bg-slate-50 min-h-[48px]"
            >
              રદ કરો (Cancel)
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl flex items-center justify-center space-x-1 min-h-[48px]"
            >
              <Check className="w-5 h-5" />
              <span>સેવ કરો (Save)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
