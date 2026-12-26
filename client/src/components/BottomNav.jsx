import React from "react";
import { LayoutGrid, History, ArrowDownCircle } from "lucide-react";

const TABS = [
  { id: "sections", label: "Sections", labelGu: "વિભાગો", icon: LayoutGrid },
  { id: "history", label: "History", labelGu: "હિસાબ", icon: History },
  { id: "income", label: "Income", labelGu: "આવક", icon: ArrowDownCircle },
];

export default function BottomNav({ activeTab, onChangeTab }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_12px_rgba(0,0,0,0.04)]">
      <div className="max-w-md mx-auto grid grid-cols-3 h-16">
        {TABS.map(({ id, label, labelGu, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onChangeTab(id)}
              className={`flex flex-col items-center justify-center space-y-0.5 transition-colors relative ${
                isActive
                  ? "text-blue-700"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              {isActive && (
                <span className="absolute top-0 w-10 h-0.5 bg-blue-600 rounded-b-full" />
              )}
              <Icon
                className={`w-5 h-5 ${isActive ? "stroke-[2.5]" : "stroke-[1.8]"}`}
              />
              <span className="text-[11px] font-bold leading-none">
                {label}
              </span>
              <span className="text-[9px] font-medium opacity-80 leading-none">
                {labelGu}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
