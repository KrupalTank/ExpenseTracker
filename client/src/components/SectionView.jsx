import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  ArrowLeft,
  Plus,
  Archive,
  RotateCcw,
  Edit2,
  Trash2,
} from "lucide-react";
import CurrentMonthExpenses from "./CurrentMonthExpenses";
import CategoryChart from "./CategoryChart";
import MonthlyHistory from "./MonthlyHistory";

export default function SectionView({
  section,
  token,
  refreshKey,
  onBack,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onEditSection,
  onToggleArchive,
  onDeleteSection,
}) {
  const currentMonthKey = new Date().toLocaleDateString("en-CA").slice(0, 7); // YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [expenses, setExpenses] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [sectionHistory, setSectionHistory] = useState([]);

  const [selYear, selMonthNum] = selectedMonth.split("-");

  // Fetch selected month's expenses for this section
  useEffect(() => {
    if (!section || !token) return;
    setLoading(true);
    axios
      .get(`/api/expenses/history/month/${selectedMonth}`, {
        params: { sectionId: section.id },
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        setExpenses(res.data.expenses || []);
        setTotal(res.data.total || 0);
      })
      .catch((err) => console.error("Error loading section expenses:", err))
      .finally(() => setLoading(false));
  }, [section, token, selectedMonth, refreshKey]);

  // Fetch monthwise history summary for this section
  useEffect(() => {
    if (!section || !token) return;
    axios
      .get("/api/expenses/history/summary", {
        params: { sectionId: section.id },
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        setSectionHistory(res.data || []);
      })
      .catch((err) => console.error("Error loading section history:", err));
  }, [section, token, refreshKey]);

  const canHardDelete =
    (section.total_count || 0) === 0 && expenses.length === 0;

  return (
    <div className="space-y-4">
      {/* Gradient Header Card */}
      <div
        className={`rounded-2xl p-4 text-white shadow-md bg-gradient-to-br ${
          section.gradient || "from-blue-500 to-indigo-600"
        } ${section.is_archived ? "opacity-90" : ""}`}
      >
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={onBack}
            className="flex items-center space-x-1 text-xs font-semibold bg-white/20 hover:bg-white/30 px-2.5 py-1.5 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => onEditSection(section)}
              className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
              title="Edit Section"
            >
              <Edit2 className="w-4 h-4" />
            </button>

            <button
              onClick={() => onToggleArchive(section)}
              className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
              title={
                section.is_archived
                  ? "Restore to Active"
                  : "Move to Previous Sections"
              }
            >
              {section.is_archived ? (
                <RotateCcw className="w-4 h-4" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
            </button>

            {canHardDelete && (
              <button
                onClick={() => onDeleteSection(section)}
                className="p-2 bg-red-500/80 hover:bg-red-600 rounded-lg transition-colors"
                title="Delete Empty Section"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between">
          <div>
            {section.is_archived && (
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-full mb-1">
                Archived
              </span>
            )}
            <h2 className="text-xl font-bold leading-tight">{section.name}</h2>
            <p className="text-xs text-white/80 mt-0.5">
              {selectedMonth} • {expenses.length} entries
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-white/80">
              Month Spend
            </p>
            <p className="text-2xl font-extrabold">₹{total.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Month Picker + Add Expense Button */}
      <div className="flex items-center space-x-2">
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="flex-1 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-none min-h-[44px]"
        />
        {!section.is_archived && (
          <button
            onClick={() => onAddExpense(section.id)}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-sm flex items-center space-x-1.5 min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* Expenses List (reuses CurrentMonthExpenses accordion) */}
      {loading ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
          લોડ થઈ રહ્યું છે... (Loading...)
        </div>
      ) : (
        <CurrentMonthExpenses
          currentMonthExpenses={expenses}
          titleLabel={`${section.name} (${selectedMonth})`}
          onEdit={onEditExpense}
          onDelete={onDeleteExpense}
        />
      )}

      {/* Section-scoped Category Chart */}
      <CategoryChart
        token={token}
        sectionId={section.id}
        defaultYear={selYear}
        defaultMonth={selMonthNum}
        refreshKey={refreshKey}
      />

      {/* Section-scoped Monthwise History */}
      <MonthlyHistory
        historySummary={sectionHistory}
        sectionId={section.id}
        token={token}
        titleLabel={`${section.name} - માસિક હિસાબ (Monthly History)`}
        onEdit={onEditExpense}
        onDelete={onDeleteExpense}
      />
    </div>
  );
}
