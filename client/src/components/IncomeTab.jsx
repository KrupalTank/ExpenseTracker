import React, { useState, useEffect } from "react";
import axios from "axios";
import { ArrowDownCircle, Plus, Edit, Trash2, X, Check } from "lucide-react";

export default function IncomeTab({ token, onBalanceChanged }) {
  const getLocalToday = () => new Date().toLocaleDateString("en-CA");
  const currentMonthKey = getLocalToday().slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [incomes, setIncomes] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // Form Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [source, setSource] = useState("");
  const [amount, setAmount] = useState("");
  const [incomeDate, setIncomeDate] = useState(getLocalToday());
  const [note, setNote] = useState("");

  const fetchIncomes = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await axios.get(`/api/incomes?month=${selectedMonth}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setIncomes(res.data.incomes || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      console.error("Error loading incomes:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncomes();
  }, [token, selectedMonth]);

  const openAdd = () => {
    setEditing(null);
    setSource("");
    setAmount("");
    setIncomeDate(getLocalToday());
    setNote("");
    setIsModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setSource(item.source || "");
    setAmount(item.amount || "");
    setIncomeDate(
      item.income_date ? item.income_date.substring(0, 10) : getLocalToday(),
    );
    setNote(item.note || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!source.trim() || !amount) return;

    const payload = {
      source: source.trim(),
      amount: parseFloat(amount),
      income_date: incomeDate,
      note: note.trim(),
    };

    try {
      const headers = { Authorization: `Bearer ${token}` };
      if (editing) {
        await axios.put(`/api/incomes/${editing.id}`, payload, { headers });
      } else {
        await axios.post("/api/incomes", payload, { headers });
      }
      setIsModalOpen(false);
      await fetchIncomes();
      if (onBalanceChanged) onBalanceChanged();
    } catch (err) {
      console.error("Error saving income:", err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("આ આવક કાઢી નાખવી છે? (Delete income entry?)")) return;
    try {
      await axios.delete(`/api/incomes/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchIncomes();
      if (onBalanceChanged) onBalanceChanged();
    } catch (err) {
      console.error("Error deleting income:", err);
    }
  };

  return (
    <div className="space-y-4">
      {/* Total Income Gradient Card */}
      <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-emerald-100">
            મહિનાની આવક (Monthly Income)
          </p>
          <p className="text-2xl font-extrabold mt-0.5">₹{total.toFixed(2)}</p>
          <p className="text-[11px] text-emerald-100 mt-1">
            {incomes.length} entries
          </p>
        </div>
        <button
          onClick={openAdd}
          className="px-4 py-2.5 bg-white text-emerald-700 hover:bg-emerald-50 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add Income</span>
        </button>
      </div>

      {/* Month Filter */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700">
          મહિનો પસંદ કરો (Month)
        </span>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800"
        />
      </div>

      {/* Income Entries List */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
          <ArrowDownCircle className="w-4 h-4 text-emerald-600" />
          <span>આવકની યાદી (Income History)</span>
        </h3>

        {loading ? (
          <p className="text-xs text-slate-400 text-center py-6">
            લોડ થઈ રહ્યું છે... (Loading...)
          </p>
        ) : incomes.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            આ મહિનામાં કોઈ આવક નોંધાયેલ નથી (No income entries)
          </p>
        ) : (
          <div className="space-y-2">
            {incomes.map((item) => (
              <div
                key={item.id}
                className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between"
              >
                <div className="pr-2 overflow-hidden">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {item.source}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.income_date?.substring(0, 10)}
                    {item.note ? ` • ${item.note}` : ""}
                  </p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-sm font-bold text-emerald-700">
                    +₹{parseFloat(item.amount).toFixed(2)}
                  </span>
                  <button
                    onClick={() => openEdit(item)}
                    className="p-1 text-slate-400 hover:text-blue-600"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Income Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">
                {editing ? "આવક સુધારો (Edit Income)" : "નવી આવક (Add Income)"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  સ્ત્રોત (Source)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Salary, Pocket Money, Freelance"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[48px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    રકમ (Amount ₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[48px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    તારીખ (Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={incomeDate}
                    onChange={(e) => setIncomeDate(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[48px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  નોંધ (Note - Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bank transfer"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[48px]"
                />
              </div>

              <div className="pt-2 flex space-x-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 border border-slate-300 font-medium text-slate-700 rounded-xl hover:bg-slate-50 min-h-[48px]"
                >
                  રદ કરો (Cancel)
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl flex items-center justify-center space-x-1 min-h-[48px]"
                >
                  <Check className="w-5 h-5" />
                  <span>સેવ કરો (Save)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
