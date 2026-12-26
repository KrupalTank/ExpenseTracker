import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Loader2,
  Sparkles,
  Plus,
  Archive,
  ChevronDown,
  ChevronUp,
  ChevronRight,
} from "lucide-react";

axios.defaults.baseURL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

import Navbar from "./components/Navbar";
import SummaryCards from "./components/SummaryCards";
import MonthlyHistory from "./components/MonthlyHistory";
import DateRangeFilter from "./components/DateRangeFilter";
import ExpenseFormModal from "./components/ExpenseFormModal";
import CategoryChart from "./components/CategoryChart";
import BottomNav from "./components/BottomNav";
import SectionFormModal from "./components/SectionFormModal";
import SectionView from "./components/SectionView";
import IncomeTab from "./components/IncomeTab";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(null);

  // Login Form States
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [authError, setAuthError] = useState("");

  // Loading & Cold-Start States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slowServerNotice, setSlowServerNotice] = useState(false);

  // Navigation
  const [activeTab, setActiveTab] = useState("sections"); // 'sections' | 'history' | 'income'
  const [selectedSection, setSelectedSection] = useState(null);
  const [showPreviousSections, setShowPreviousSections] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Dashboard Data
  const [summary, setSummary] = useState({
    currentBalance: 0,
    monthTotal: 0,
    yearTotal: 0,
  });
  const [activeSections, setActiveSections] = useState([]);
  const [archivedSections, setArchivedSections] = useState([]);
  const [historySummary, setHistorySummary] = useState([]);
  const [rangeData, setRangeData] = useState(null);

  // Modals
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [defaultExpenseSectionId, setDefaultExpenseSectionId] = useState(null);

  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);

  useEffect(() => {
    if (token) {
      axios
        .get("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
        .then((res) => {
          setUser(res.data.user);
          fetchDashboardData(token);
        })
        .catch(() => handleLogout());
    }
  }, [token]);

  const fetchDashboardData = async (authToken) => {
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [sumRes, activeRes, archivedRes, histRes] = await Promise.all([
        axios.get("/api/expenses/summary", { headers }),
        axios.get("/api/sections?archived=false", { headers }),
        axios.get("/api/sections?archived=true", { headers }),
        axios.get("/api/expenses/history/summary", { headers }),
      ]);

      setSummary(sumRes.data);
      setActiveSections(activeRes.data);
      setArchivedSections(archivedRes.data);
      setHistorySummary(histRes.data);
      setRefreshKey((k) => k + 1);

      // Keep currently opened SectionView synced
      if (selectedSection) {
        const all = [...activeRes.data, ...archivedRes.data];
        const updated = all.find((s) => s.id === selectedSection.id);
        setSelectedSection(updated || null);
      }
    } catch (err) {
      console.error("Error loading dashboard:", err);
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setAuthError("");
    setIsSubmitting(true);
    setSlowServerNotice(false);

    const slowTimer = setTimeout(() => setSlowServerNotice(true), 3000);
    const endpoint = isRegistering ? "/api/auth/register" : "/api/auth/login";

    try {
      const res = await axios.post(endpoint, {
        username: usernameInput,
        password: passwordInput,
      });

      const newToken = res.data.token;
      localStorage.setItem("token", newToken);
      setToken(newToken);
      setUser(res.data.user);
      await fetchDashboardData(newToken);
    } catch (err) {
      setAuthError(
        err.response?.data?.message ||
          "Authentication failed. Please try again.",
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSubmitting(false);
      setSlowServerNotice(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken("");
    setUser(null);
    setSelectedSection(null);
    setActiveTab("sections");
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedSection(null);
  };

  // Expense Handlers
  const handleSaveExpense = async (expenseData) => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      if (expenseData.id) {
        await axios.put(`/api/expenses/${expenseData.id}`, expenseData, {
          headers,
        });
      } else {
        await axios.post("/api/expenses", expenseData, { headers });
      }
      await fetchDashboardData(token);
      setRangeData(null);
    } catch (err) {
      console.error("Error saving expense:", err);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm("આ ખર્ચ કાઢી નાખવો છે? (Delete expense?)")) return;
    try {
      await axios.delete(`/api/expenses/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchDashboardData(token);
      if (rangeData) {
        const remaining = rangeData.expenses.filter((e) => e.id !== id);
        setRangeData({
          ...rangeData,
          expenses: remaining,
          total: remaining.reduce(
            (acc, curr) => acc + parseFloat(curr.amount),
            0,
          ),
        });
      }
    } catch (err) {
      console.error("Error deleting expense:", err);
    }
  };

  // Section Handlers
  const handleSaveSection = async (sectionData) => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      if (sectionData.id) {
        await axios.put(`/api/sections/${sectionData.id}`, sectionData, {
          headers,
        });
      } else {
        await axios.post("/api/sections", sectionData, { headers });
      }
      await fetchDashboardData(token);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to save section.");
    }
  };

  const handleToggleArchiveSection = async (section) => {
    const nextArchived = !section.is_archived;
    const msg = nextArchived
      ? `"${section.name}" ને Previous Sections (History) માં ખસેડવો છે?`
      : `"${section.name}" ને ફરી Active Sections માં લાવવો છે?`;
    if (!window.confirm(msg)) return;

    try {
      await axios.patch(
        `/api/sections/${section.id}/archive`,
        { is_archived: nextArchived },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSelectedSection(null);
      await fetchDashboardData(token);
    } catch (err) {
      console.error("Error archiving section:", err);
    }
  };

  const handleDeleteSection = async (section) => {
    if (!window.confirm(`"${section.name}" કાયમ માટે કાઢી નાખવો છે?`)) return;
    try {
      await axios.delete(`/api/sections/${section.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSelectedSection(null);
      await fetchDashboardData(token);
    } catch (err) {
      alert(err.response?.data?.message || "Could not delete section.");
    }
  };

  const handleFetchRange = async (startDate, endDate) => {
    try {
      const res = await axios.get(
        `/api/expenses/range?startDate=${startDate}&endDate=${endDate}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setRangeData(res.data);
    } catch (err) {
      console.error("Error fetching range:", err);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-blue-700">KharchBook</h1>
            <p className="text-sm text-slate-500">
              મોબાઈલ ખર્ચ મેનેજર (Mobile Expense Tracker)
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Username
              </label>
              <input
                type="text"
                required
                disabled={isSubmitting}
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none min-h-[48px] disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                disabled={isSubmitting}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none min-h-[48px] disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            {slowServerNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  સર્વર ચાલુ થઈ રહ્યું છે, કૃપા કરીને થોડી સેકન્ડ રાહ જુઓ...{" "}
                  <br />
                  (Free server is waking up, please wait a moment...)
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:bg-blue-400 text-white font-bold rounded-xl shadow-sm transition-all flex items-center justify-center space-x-2 min-h-[48px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>
                    {isRegistering
                      ? "રજીસ્ટ્રેશન થઈ રહ્યું છે..."
                      : "લોગીન થઈ રહ્યું છે..."}
                  </span>
                </>
              ) : (
                <span>
                  {isRegistering
                    ? "રજીસ્ટર કરો (Register)"
                    : "લોગીન કરો (Login)"}
                </span>
              )}
            </button>
          </form>

          <div className="text-center">
            <button
              disabled={isSubmitting}
              onClick={() => setIsRegistering(!isRegistering)}
              className="text-xs font-semibold text-blue-600 hover:underline disabled:text-slate-400"
            >
              {isRegistering
                ? "પહેલેથી એકાઉન્ટ છે? લોગીન કરો (Already have an account?)"
                : "નવું એકાઉન્ટ બનાવો (Create new account)"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar username={user.username} onLogout={handleLogout} token={token} />

      <main className="max-w-md mx-auto p-4 space-y-4">
        {selectedSection ? (
          <SectionView
            section={selectedSection}
            token={token}
            refreshKey={refreshKey}
            onBack={() => setSelectedSection(null)}
            onAddExpense={(secId) => {
              setEditingExpense(null);
              setDefaultExpenseSectionId(secId);
              setIsExpenseModalOpen(true);
            }}
            onEditExpense={(expense) => {
              setEditingExpense(expense);
              setIsExpenseModalOpen(true);
            }}
            onDeleteExpense={handleDeleteExpense}
            onEditSection={(sec) => {
              setEditingSection(sec);
              setIsSectionModalOpen(true);
            }}
            onToggleArchive={handleToggleArchiveSection}
            onDeleteSection={handleDeleteSection}
          />
        ) : activeTab === "sections" ? (
          <>
            <SummaryCards
              currentBalance={summary.currentBalance}
              monthTotal={summary.monthTotal}
              yearTotal={summary.yearTotal}
              onOpenAddModal={() => {
                setEditingExpense(null);
                setDefaultExpenseSectionId(null);
                setIsExpenseModalOpen(true);
              }}
              token={token}
              onBalanceUpdated={() => fetchDashboardData(token)}
            />

            {/* Active Sections Header */}
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-sm font-bold text-slate-800">
                તમારા વિભાગો (Sections)
              </h2>
              <button
                onClick={() => {
                  setEditingSection(null);
                  setIsSectionModalOpen(true);
                }}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1 bg-blue-50 px-2.5 py-1.5 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Section</span>
              </button>
            </div>

            {/* Active Gradient Section Cards */}
            {activeSections.length === 0 ? (
              <button
                onClick={() => {
                  setEditingSection(null);
                  setIsSectionModalOpen(true);
                }}
                className="w-full py-10 px-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/50 hover:bg-blue-50 text-blue-700 flex flex-col items-center justify-center space-y-2 transition-colors"
              >
                <div className="p-3 bg-blue-100 rounded-full">
                  <Plus className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold">તમારો પહેલો વિભાગ બનાવો</p>
                <p className="text-xs text-blue-600/80">
                  Create your first section (e.g. College, Home, PG)
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {activeSections.map((sec) => (
                  <button
                    key={sec.id}
                    onClick={() => setSelectedSection(sec)}
                    className={`p-4 rounded-2xl bg-gradient-to-br ${
                      sec.gradient || "from-blue-500 to-indigo-600"
                    } text-white shadow-md hover:shadow-lg active:scale-[0.98] transition-all text-left flex flex-col justify-between min-h-[116px]`}
                  >
                    <div className="flex items-start justify-between">
                      <p className="text-sm font-bold leading-snug line-clamp-2 pr-1">
                        {sec.name}
                      </p>
                      <ChevronRight className="w-4 h-4 text-white/70 shrink-0 mt-0.5" />
                    </div>
                    <div className="mt-3">
                      <p className="text-lg font-extrabold leading-none">
                        ₹{sec.month_total.toFixed(0)}
                      </p>
                      <p className="text-[10px] text-white/80 mt-1">
                        {sec.expense_count} entries this month
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : activeTab === "history" ? (
          <>
            {/* Collapsible Previous (Archived) Sections inside History Tab */}
            {archivedSections.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <button
                  onClick={() => setShowPreviousSections((v) => !v)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center space-x-2">
                    <Archive className="w-4 h-4 text-slate-500" />
                    <span className="text-sm font-bold text-slate-800">
                      જૂના વિભાગો (Previous Sections)
                    </span>
                    <span className="text-[11px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                      {archivedSections.length}
                    </span>
                  </div>
                  {showPreviousSections ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {showPreviousSections && (
                  <div className="px-4 pb-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3">
                    {archivedSections.map((sec) => (
                      <button
                        key={sec.id}
                        onClick={() => setSelectedSection(sec)}
                        className={`p-3 rounded-xl bg-gradient-to-br ${
                          sec.gradient || "from-slate-500 to-slate-700"
                        } opacity-85 hover:opacity-100 text-white shadow-sm text-left flex flex-col justify-between min-h-[88px] transition-opacity`}
                      >
                        <p className="text-xs font-bold leading-snug line-clamp-2">
                          {sec.name}
                        </p>
                        <div className="mt-2">
                          <p className="text-sm font-extrabold leading-none">
                            ₹{sec.total_amount.toFixed(0)}
                          </p>
                          <p className="text-[10px] text-white/80 mt-0.5">
                            {sec.total_count} total entries
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <CategoryChart token={token} refreshKey={refreshKey} />

            <MonthlyHistory
              historySummary={historySummary}
              onEdit={(expense) => {
                setEditingExpense(expense);
                setIsExpenseModalOpen(true);
              }}
              onDelete={handleDeleteExpense}
            />

            <DateRangeFilter
              onFetchRange={handleFetchRange}
              rangeData={rangeData}
              onEdit={(expense) => {
                setEditingExpense(expense);
                setIsExpenseModalOpen(true);
              }}
              onDelete={handleDeleteExpense}
            />
          </>
        ) : (
          <IncomeTab
            token={token}
            onBalanceChanged={() => fetchDashboardData(token)}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onChangeTab={handleTabChange} />

      <ExpenseFormModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSave={handleSaveExpense}
        editingExpense={editingExpense}
        token={token}
        sections={activeSections}
        defaultSectionId={defaultExpenseSectionId}
      />

      <SectionFormModal
        isOpen={isSectionModalOpen}
        onClose={() => setIsSectionModalOpen(false)}
        onSave={handleSaveSection}
        editingSection={editingSection}
      />
    </div>
  );
}
