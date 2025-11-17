"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  ClipboardList,
  Info,
  LineChart,
  ListChecks,
  Moon,
  Menu,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  Wallet2,
} from "lucide-react";
import { GlassPanel } from "@/components/glass-panel";
import { StatusBadge } from "@/components/status-badge";
import {
  expenseRecords,
  floorBalances,
  projectItems,
  transfers,
} from "@/data/mock";
import { formatINR } from "@/lib/format";

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LineChart },
  { id: "expenses", label: "Expenses", icon: ClipboardList },
  { id: "payments", label: "Payments", icon: Wallet2 },
  { id: "ledger", label: "Ledger", icon: BarChart2 },
  { id: "projects", label: "Projects", icon: Settings },
] as const;

type SectionId = (typeof navItems)[number]["id"];
const PAGE_SIZE = 10;
type SplitType = "EQUAL" | "WEIGHTED" | "CUSTOM";
type LedgerSummaryRow = {
  id: string;
  floor: string;
  totalShare: number;
  balance: number;
};
type LedgerTableRow = {
  id: string;
  dateLabel: string;
  dateValue: Date;
  description: string;
  category: string;
  paidBy: string;
  amount: number;
  sharedAmong: string;
  splitType: SplitType;
  eachShare: number;
  notes?: string;
};
type ExpenseEntry = {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  paidBy: string;
  notes?: string;
  attachmentName?: string;
  project?: string;
};
type ExpenseFormData = {
  date: string;
  description: string;
  category: string;
  amount: number;
  paidBy: string;
  notes?: string;
  attachmentName?: string;
  project?: string;
};

type SortDirection = "asc" | "desc";
type SortState<K extends string = string> = {
  key: K;
  direction: SortDirection;
};

const CUSTOM_CATEGORY_VALUE = "__custom-category";
const CUSTOM_PROJECT_VALUE = "__custom-project";

type AddExpenseFormProps = {
  categories: string[];
  projects: string[];
  onAddCategory: (label: string) => void;
  onAddProject: (label: string) => void;
  onSubmit: (expense: ExpenseFormData) => void;
};
type AddExpenseFormComponentProps = AddExpenseFormProps & { onSubmitted?: () => void };

const defaultCategories = [
  "Electricity",
  "Lift",
  "Water",
  "Advance (Building Pool)",
  "Cleaning Services",
  "Repair",
  "Renovation",
  "Miscellaneous",
];
const initialProjects = projectItems.map((project) => project.name);
const floorOptions = floorBalances.map((floor) => floor.floor);
type ProjectFormValues = Omit<ProjectItem, "id">;

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLookup: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};
const legacyExpenses: ExpenseEntry[] = expenseRecords.map((record) => ({
  id: record.id,
  date: monthLabelToISO(record.month),
  description: record.description,
  category: record.description.split(",")[0]?.trim() ?? "Miscellaneous",
  amount: record.electricity + record.maid + record.misc,
  paidBy: record.allocations[0]?.floor ?? "Floor-1",
  notes: "Imported from spreadsheet",
}));

const totalReceivable = floorBalances
  .filter((f) => f.balance > 0)
  .reduce((acc, item) => acc + item.balance, 0);
const totalPayable = floorBalances
  .filter((f) => f.balance < 0)
  .reduce((acc, item) => acc + item.balance, 0);
const totalOutstanding = totalReceivable + totalPayable;

const alerts = [
  {
    id: "alert-1",
    title: "Pending settlement",
    detail: "Floor-2 owes ₹40,709.92 to common pool.",
    type: "settlement",
  },
  {
    id: "alert-2",
    title: "Budget threshold",
    detail: "Maintenance spend is 12% above average.",
    type: "budget",
  },
  {
    id: "alert-3",
    title: "Upcoming entry",
    detail: "Record Nov electricity bill before 10 Nov.",
    type: "reminder",
  },
];

export default function Home() {
  const [activeSection, setActiveSection] = useState<SectionId>("dashboard");
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    const stored = window.localStorage.getItem("xp-theme");
    return stored === "light" || stored === "dark" ? stored : "dark";
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(legacyExpenses);
  const [categories, setCategories] = useState<string[]>(defaultCategories);
  const [projects, setProjects] = useState<string[]>(initialProjects);
  const [projectList, setProjectList] = useState(projectItems);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectEditing, setProjectEditing] = useState<ProjectItem | null>(null);
  const sortedExpenses = useMemo(
    () =>
      [...expenses].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      ),
    [expenses],
  );
  const monthlyTrend = useMemo(() => groupExpensesByMonth(sortedExpenses), [sortedExpenses]);
  const monthlyAverage = useMemo(() => {
    if (!monthlyTrend.length) return 0;
    const sum = monthlyTrend.reduce((acc, row) => acc + row.total, 0);
    return sum / monthlyTrend.length;
  }, [monthlyTrend]);
  const categoryBreakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    sortedExpenses.forEach((expense) => {
      totals[expense.category] = (totals[expense.category] ?? 0) + expense.amount;
    });
    return totals;
  }, [sortedExpenses]);
  const recentExpensesList = useMemo(
    () => sortedExpenses.slice(-5).reverse(),
    [sortedExpenses],
  );
  const handleAddCategory = (label: string) => {
    setCategories((prev) =>
      prev.includes(label) ? prev : [...prev, label],
    );
  };
  const handleAddProject = (label: string) => {
    setProjects((prev) => (prev.includes(label) ? prev : [...prev, label]));
  };
  const handleSaveProject = (project: ProjectFormValues) => {
    if (projectEditing) {
      setProjectList((prev) =>
        prev.map((existing) => (existing.id === projectEditing.id ? { ...existing, ...project } : existing)),
      );
    } else {
      const newProject: ProjectItem = {
        id: `project-${Date.now()}`,
        ...project,
      };
      setProjectList((prev) => [newProject, ...prev]);
    }
    setProjects((prev) => (prev.includes(project.name) ? prev : [...prev, project.name]));
    setProjectEditing(null);
    setProjectModalOpen(false);
  };
  const handleAddExpense = (data: ExpenseFormData) => {
    const newEntry: ExpenseEntry = {
      id: `expense-${Date.now()}`,
      date: data.date,
      description: data.description,
      category: data.category,
      amount: data.amount,
      paidBy: data.paidBy,
      notes: data.notes,
      attachmentName: data.attachmentName,
      project: data.project,
    };
    setExpenses((prev) => [newEntry, ...prev]);
  };
  const recentTransfers = useMemo(() => transfers.slice(-4).reverse(), []);
  const ledgerSummaryRows = useMemo(() => buildLedgerSummaryData(), []);
  const ledgerTableEntries = useMemo(
    () => buildLedgerTableEntries(sortedExpenses),
    [sortedExpenses],
  );

  const sidebarContent = (
    <>
      <div className="flex items-center gap-3 rounded-3xl border border-white/10 bg-white/5 px-4 py-3">
        <Sparkles className="h-5 w-5 text-cyan-300" />
        <div>
          <p className="text-xs uppercase tracking-[0.4em] text-slate-300">Console</p>
          <p className="text-base font-semibold text-white">B-175 Portal</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="flex items-center justify-between rounded-3xl border border-white/20 bg-white/5 px-4 py-3 text-xs font-medium uppercase tracking-[0.3em] text-slate-200 transition hover:border-white/40"
      >
        <div className="flex items-center gap-3 text-sm normal-case tracking-normal">
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-300" />
          ) : (
            <Moon className="h-4 w-4 text-indigo-500" />
          )}
          <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
        </div>
        <span className="rounded-full border border-white/30 px-2 py-0.5 text-[10px]">
          {theme === "dark" ? "OFF" : "ON"}
        </span>
      </button>
      <nav className="space-y-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setActiveSection(item.id);
              setMobileNavOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-3xl border px-4 py-3 text-left transition ${
              activeSection === item.id
                ? "border-white/50 bg-white/10 text-white"
                : "border-transparent text-slate-300 hover:border-white/20 hover:bg-white/5"
            }`}
          >
            <div className="flex items-center gap-3">
              <item.icon className="h-4 w-4" />
              <span className="text-sm font-medium">{item.label}</span>
            </div>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        ))}
      </nav>
    </>
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("xp-theme", theme);
  }, [theme]);
  const addExpenseProps = {
    categories,
    projects,
    onAddCategory: handleAddCategory,
    onAddProject: handleAddProject,
    onSubmit: handleAddExpense,
  };
  const openAddExpenseForm = () => setAddExpenseOpen(true);
  const closeAddExpenseForm = () => setAddExpenseOpen(false);
  const openAddProjectForm = () => {
    setProjectEditing(null);
    setProjectModalOpen(true);
  };
  const openEditProjectForm = (project: ProjectItem) => {
    setProjectEditing(project);
    setProjectModalOpen(true);
  };
  const closeProjectForm = () => {
    setProjectModalOpen(false);
    setProjectEditing(null);
  };
  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-8">
      {addExpenseOpen && (
        <AddExpenseDialog addExpenseProps={addExpenseProps} onClose={closeAddExpenseForm} />
      )}
      {projectModalOpen && (
        <ProjectDialog
          key={projectEditing?.id ?? "new-project"}
          onClose={closeProjectForm}
          onSubmit={handleSaveProject}
          project={projectEditing}
        />
      )}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 pb-6 lg:flex-row lg:pb-0">
        <aside className="hidden w-64 flex-shrink-0 flex-col gap-4 rounded-4xl border border-white/10 bg-white/5 p-5 text-sm text-slate-100 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl lg:flex lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto">
          {sidebarContent}
        </aside>

        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}
        <div
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-4 rounded-r-4xl border border-white/10 bg-white/5 p-5 text-sm text-slate-100 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl transition-transform duration-300 lg:hidden ${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebarContent}
        </div>

        <section className="flex-1 space-y-4 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-3">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white"
            >
              <Menu className="h-4 w-4" /> Menu
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-2 text-sm font-medium text-white"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
          {activeSection === "dashboard" && (
            <DashboardSection
              recentTransfers={recentTransfers}
              monthlyAverage={monthlyAverage}
              monthlyTrend={monthlyTrend}
              ledgerSummary={ledgerSummaryRows}
              categoryBreakdown={categoryBreakdown}
              recentExpenses={recentExpensesList}
              projectsData={projectList}
              onAddExpenseClick={openAddExpenseForm}
            />
          )}
          {activeSection === "expenses" && (
            <ExpensesSection
              expenses={sortedExpenses}
              onAddExpenseClick={openAddExpenseForm}
            />
          )}
          {activeSection === "payments" && <PaymentsSection />}
          {activeSection === "ledger" && <LedgerSection entries={ledgerTableEntries} />}
          {activeSection === "projects" && (
            <ProjectsSection
              projects={projectList}
              onAddProjectClick={openAddProjectForm}
              onEditProject={openEditProjectForm}
            />
          )}
        </section>
      </div>
    </main>
  );
}

function DashboardSection({
  recentTransfers,
  monthlyAverage,
  monthlyTrend,
  ledgerSummary,
  categoryBreakdown,
  recentExpenses,
  projectsData,
  onAddExpenseClick,
}: {
  recentTransfers: typeof transfers;
  monthlyAverage: number;
  monthlyTrend: MonthlyTrendRow[];
  ledgerSummary: LedgerSummaryRow[];
  categoryBreakdown: Record<string, number>;
  recentExpenses: ExpenseEntry[];
  projectsData: ProjectItem[];
  onAddExpenseClick: () => void;
}) {
  const yearlyProjection = monthlyAverage * 12;
  const weeklyRunRate = monthlyAverage / 4.33;
  const [snapshotFilter, setSnapshotFilter] = useState<"all" | "credit" | "debit">("all");
  const [summaryPeriod, setSummaryPeriod] = useState<"current" | "previous">("current");
  const [trendRange, setTrendRange] = useState<"3m" | "6m">("6m");
  const [runRateMode, setRunRateMode] = useState<"monthly" | "weekly">("monthly");
  const [balanceFilter, setBalanceFilter] = useState<"all" | "owing">("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | "top3">("all");
  const [transactionsFilter, setTransactionsFilter] = useState("all");
  const [alertsFilter, setAlertsFilter] = useState<"all" | "settlement" | "budget" | "reminder">("all");
  const [projectsFilter, setProjectsFilter] = useState<"all" | "PLANNING" | "IN_PROGRESS" | "COMPLETE">(
    "all",
  );
  const [currentPeriod, previousPeriod] = useMemo(() => {
    if (!recentExpenses.length) return [0, 0];
    const sorted = [...recentExpenses].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
    const current = sorted[0];
    const previous = sorted[1];
    return [current?.amount ?? 0, previous?.amount ?? 0];
  }, [recentExpenses]);
  const summaryValue = summaryPeriod === "current" ? currentPeriod : previousPeriod;
  const comparisonTarget = summaryPeriod === "current" ? previousPeriod : currentPeriod;
  const periodDelta =
    comparisonTarget === 0 ? 0 : ((summaryValue - comparisonTarget) / comparisonTarget) * 100;
  const snapshotMetrics = [
    { label: "Receivable", value: formatINR(totalReceivable), trend: "credit" as const },
    { label: "Payable", value: formatINR(totalPayable), trend: "debit" as const },
    {
      label: "Outstanding",
      value: formatINR(totalOutstanding),
      trend: totalOutstanding >= 0 ? ("credit" as const) : ("debit" as const),
    },
  ].filter((metric) => (snapshotFilter === "all" ? true : metric.trend === snapshotFilter));
  const filteredTrend = monthlyTrend.slice(-(trendRange === "3m" ? 3 : 6));
  const maxTrend = filteredTrend.reduce((max, item) => Math.max(max, item.total), 0) || 1;
  const runRateMetrics =
    runRateMode === "monthly"
      ? [
          { label: "Monthly average", value: formatINR(monthlyAverage) },
          { label: "Projected yearly", value: formatINR(yearlyProjection) },
        ]
      : [
          { label: "Weekly run rate", value: formatINR(weeklyRunRate) },
          { label: "Daily average", value: formatINR(weeklyRunRate / 7) },
        ];
  const filteredBalances =
    balanceFilter === "all" ? ledgerSummary : ledgerSummary.filter((row) => row.balance < 0);
  const categoryEntries = Object.entries(categoryBreakdown).sort((a, b) => b[1] - a[1]);
  const displayedCategories =
    categoryFilter === "top3" ? categoryEntries.slice(0, 3) : categoryEntries;
  const transactionCategories = [
    "all",
    ...new Set(recentExpenses.map((expense) => expense.description.split(",")[0]?.trim() ?? "General")),
  ];
  const filteredTransactions =
    transactionsFilter === "all"
      ? recentExpenses
      : recentExpenses.filter(
          (expense) =>
            (expense.description.split(",")[0]?.trim() ?? "General") === transactionsFilter,
        );
  const filteredAlerts =
    alertsFilter === "all" ? alerts : alerts.filter((alert) => alert.type === alertsFilter);
  const filteredProjects =
    projectsFilter === "all"
      ? projectsData
      : projectsData.filter((project) => project.status === projectsFilter);
  const prioritizedProjects = useMemo(() => {
    const statusPriority: Record<ProjectItem["status"], number> = {
      PLANNING: 0,
      IN_PROGRESS: 1,
      COMPLETE: 2,
    };
    return [...filteredProjects]
      .sort((a, b) => {
        const statusDiff = statusPriority[a.status] - statusPriority[b.status];
        if (statusDiff !== 0) return statusDiff;
        return projectsData.findIndex((proj) => proj.id === a.id) -
          projectsData.findIndex((proj) => proj.id === b.id);
      })
      .slice(0, 3);
  }, [filteredProjects, projectsData]);

  return (
    <div className="space-y-4">
      <GlassPanel
        variant="midnight"
        title="Live Snapshot"
        subtitle="Autocalculated every save"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={snapshotFilter}
              onChange={(event) => setSnapshotFilter(event.target.value as typeof snapshotFilter)}
            >
              <option value="all">All</option>
              <option value="credit">Receivable</option>
              <option value="debit">Payable</option>
            </select>
            <button
              type="button"
              onClick={onAddExpenseClick}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-900 hover:bg-white/90"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Add expense
            </button>
          </div>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {snapshotMetrics.map((metric) => (
            <MetricRow key={metric.label} label={metric.label} value={metric.value} trend={metric.trend} />
          ))}
        </div>
      </GlassPanel>

      <div className="grid gap-6 lg:grid-cols-3">
        <GlassPanel
          variant="graphite"
          title="Total expense summary"
          subtitle="Current vs last period"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={summaryPeriod}
              onChange={(event) => setSummaryPeriod(event.target.value as typeof summaryPeriod)}
            >
              <option value="current">Current</option>
              <option value="previous">Previous</option>
            </select>
          }
        >
          <div className="space-y-2">
            <p className="text-4xl font-semibold text-white">{formatINR(summaryValue)}</p>
            <p className="text-xs text-slate-200">
              Compare: {formatINR(comparisonTarget)} •{" "}
              <span className={periodDelta >= 0 ? "text-rose-300" : "text-emerald-300"}>
                {periodDelta >= 0 ? "+" : ""}
                {periodDelta.toFixed(1)}%
              </span>
            </p>
            <p className="text-xs text-slate-400">Based on imported Excel data</p>
          </div>
        </GlassPanel>

        <GlassPanel
          variant="cobalt"
          title="Expense timeline"
          subtitle="Totals per month"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={trendRange}
              onChange={(event) => setTrendRange(event.target.value as typeof trendRange)}
            >
              <option value="3m">Last 3 months</option>
              <option value="6m">Last 6 months</option>
            </select>
          }
        >
          <div className="space-y-3">
            {filteredTrend.map((trend) => (
              <TrendBar key={trend.id} label={trend.label} value={trend.total} max={maxTrend} />
            ))}
          </div>
        </GlassPanel>

        <GlassPanel
          variant="sunset"
          title="Run rates"
          subtitle="Autogenerated from the ledger"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={runRateMode}
              onChange={(event) => setRunRateMode(event.target.value as typeof runRateMode)}
            >
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
            </select>
          }
        >
          <div className="space-y-3 text-sm text-white">
            {runRateMetrics.map((metric) => (
              <p key={metric.label} className="flex items-center justify-between">
                <span>{metric.label}</span>
                <span className="font-semibold">{metric.value}</span>
              </p>
            ))}
            <p className="flex items-center gap-2 text-xs text-slate-100/80">
              <TrendingUp className="h-4 w-4" /> Based on seven months imported from docs/expenses-1.jpeg.
            </p>
          </div>
        </GlassPanel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassPanel
          variant="aurora"
          title="Member balance overview"
          subtitle="Who owes whom right now"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={balanceFilter}
              onChange={(event) => setBalanceFilter(event.target.value as typeof balanceFilter)}
            >
              <option value="all">All floors</option>
              <option value="owing">Only owing</option>
            </select>
          }
        >
          <div className="grid gap-3 text-sm">
            {filteredBalances.map((row) => (
              <div key={row.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-white">{row.floor}</p>
                  <p className="text-xs text-slate-300">
                    {row.balance >= 0 ? "Receives" : "Owes"} {formatINR(Math.abs(row.balance))}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    row.balance >= 0 ? "bg-emerald-500/20 text-emerald-200" : "bg-rose-500/20 text-rose-100"
                  }`}
                >
                  {row.balance >= 0 ? "Credit" : "Debit"}
                </span>
              </div>
            ))}
          </div>
        </GlassPanel>

        <GlassPanel
          variant="cobalt"
          title="Expense category breakdown"
          subtitle="Share of spend"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as typeof categoryFilter)}
            >
              <option value="all">All</option>
              <option value="top3">Top 3</option>
            </select>
          }
        >
          <div className="flex flex-wrap gap-4">
            {displayedCategories.map(([category, amount]) => {
              const total = Object.values(categoryBreakdown).reduce((acc, val) => acc + val, 0);
              const percent = total === 0 ? 0 : (amount / total) * 100;
              return (
                <div key={category} className="flex flex-1 min-w-[120px] flex-col rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-sm font-semibold text-white">{category}</p>
                  <p className="text-lg text-white">{formatINR(amount)}</p>
                  <p className="text-xs text-slate-300">{percent.toFixed(1)}%</p>
                  <div className="mt-2 h-1 rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-400" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </GlassPanel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassPanel variant="cobalt" title="Recent payments" subtitle="Last 4 settlements from docs/expenses-2.jpeg">
          <div className="space-y-3">
            {recentTransfers.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">
                    {payment.from} → {payment.to}
                  </p>
                  <p className="text-xs text-slate-300">Recorded {payment.recordedOn}</p>
                </div>
                <p className="text-sm font-semibold text-white">{formatINR(payment.amount)}</p>
              </div>
            ))}
          </div>
        </GlassPanel>

        <GlassPanel variant="midnight" title="Upcoming reminders" subtitle="Automation queue">
          <div className="space-y-3">
            {["Water usage alert", "Transfer follow-up", "Quarterly audit"]?.map((label) => (
              <div key={label} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
                <div>
                  <p className="text-white">{label}</p>
                  <p className="text-xs text-slate-300">Triggered when balance deviates ±5k</p>
                </div>
                <ListChecks className="h-4 w-4 text-emerald-300" />
              </div>
            ))}
          </div>
        </GlassPanel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassPanel
          variant="sunset"
          title="Recent transactions"
          subtitle="Latest expenses imported"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={transactionsFilter}
              onChange={(event) => setTransactionsFilter(event.target.value)}
            >
              {transactionCategories.map((category) => (
                <option key={category} value={category}>
                  {category === "all" ? "All categories" : category}
                </option>
              ))}
            </select>
          }
        >
          <div className="space-y-3 text-sm">
            {filteredTransactions.map((expense) => (
              <div key={expense.id} className="flex items-start justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div>
                  <p className="text-white">{expense.description}</p>
                  <p className="text-xs text-slate-300">{expense.month}</p>
                </div>
                <p className="text-sm font-semibold text-white">
                  {formatINR(expense.electricity + expense.maid + expense.misc)}
                </p>
              </div>
            ))}
          </div>
        </GlassPanel>

        <GlassPanel
          variant="midnight"
          title="Alerts & reminders"
          subtitle="Keep everyone in sync"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={alertsFilter}
              onChange={(event) => setAlertsFilter(event.target.value as typeof alertsFilter)}
            >
              <option value="all">All</option>
              <option value="settlement">Settlement</option>
              <option value="budget">Budget</option>
              <option value="reminder">Reminder</option>
            </select>
          }
        >
          <div className="space-y-3 text-sm">
            {filteredAlerts.map((alert) => (
              <div key={alert.id} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-white">{alert.title}</p>
                <p className="text-xs text-slate-300">{alert.detail}</p>
              </div>
            ))}
          </div>
        </GlassPanel>
      </div>

        <GlassPanel
          variant="aurora"
          title="Projects overview"
          subtitle="High level progress"
          actions={
            <select
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white"
              value={projectsFilter}
              onChange={(event) => setProjectsFilter(event.target.value as typeof projectsFilter)}
            >
              <option value="all">All</option>
              <option value="PLANNING">Planning</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="COMPLETE">Complete</option>
            </select>
          }
        >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {prioritizedProjects.map((project) => (
            <div key={project.id} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-100">
            <div className="flex items-center justify-between gap-2">
                <p className="text-base font-semibold text-white">{project.name}</p>
                <div className="-mt-2">
                  <StatusBadge label={project.status} />
                </div>
              </div>
              <p className="mt-1 text-xs uppercase tracking-[0.3em] text-slate-400">{project.category}</p>
              <p className="mt-2 text-xs text-slate-300">Status · {project.status.replace("_", " ")}</p>
              <p className="text-xs text-slate-300">Budget {formatINR(project.estimate)}</p>
              {project.due && <p className="text-xs text-slate-300">Due {project.due}</p>}
            </div>
          ))}
        </div>
      </GlassPanel>
    </div>
  );
}

function ExpensesSection({
  expenses,
  onAddExpenseClick,
}: {
  expenses: ExpenseEntry[];
  onAddExpenseClick: () => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [payerFilter, setPayerFilter] = useState("all");
  type ExpenseSortKey =
    | "date"
    | "description"
    | "category"
    | "amount"
    | "paidBy"
    | "project"
    | "notes"
    | "attachmentName";
  const [sortState, setSortState] = useState<SortState<ExpenseSortKey>>({
    key: "date",
    direction: "desc",
  });
  const rowsPerPage = 8;

  const categoryOptions = useMemo(
    () => ["all", ...new Set(expenses.map((expense) => expense.category))],
    [expenses],
  );
  const payerOptions = useMemo(
    () => ["all", ...new Set(expenses.map((expense) => expense.paidBy))],
    [expenses],
  );

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();
    return expenses.filter((expense) => {
      if (categoryFilter !== "all" && expense.category !== categoryFilter) return false;
      if (payerFilter !== "all" && expense.paidBy !== payerFilter) return false;
      if (!term) return true;
      return (
        expense.description.toLowerCase().includes(term) ||
        expense.category.toLowerCase().includes(term) ||
        expense.paidBy.toLowerCase().includes(term) ||
        expense.project?.toLowerCase().includes(term)
      );
    });
  }, [expenses, search, categoryFilter, payerFilter]);

  const sorted = useMemo(() => {
    const data = [...filtered];
    data.sort((a, b) => {
      const key = sortState.key;
      if (key === "amount") {
        return sortState.direction === "asc" ? a.amount - b.amount : b.amount - a.amount;
      }
      if (key === "date") {
        const aTime = new Date(a.date).getTime();
        const bTime = new Date(b.date).getTime();
        return sortState.direction === "asc" ? aTime - bTime : bTime - aTime;
      }
      const aValue = String(a[key] ?? "");
      const bValue = String(b[key] ?? "");
      return sortState.direction === "asc"
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    });
    return data;
  }, [filtered, sortState]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const currentRows = sorted.slice(startIndex, startIndex + rowsPerPage);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleSort = (key: ExpenseSortKey) => {
    setSortState((prev) =>
      prev.key === key ? { key, direction: prev.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" },
    );
    setPage(1);
  };

  return (
    <GlassPanel variant="cobalt" title="Expenses" subtitle="Track every shared spend">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-200">
        <p>Logged expenses: {expenses.length}</p>
        <button
          type="button"
          onClick={onAddExpenseClick}
          className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:border-white/60"
        >
          <Sparkles className="h-4 w-4" /> Add expense
        </button>
      </div>
      <div className="mb-4 flex flex-wrap gap-3 text-xs text-slate-200">
        <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
          <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Category</span>
          <select
            className="bg-transparent text-white focus:outline-none"
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}
          >
            {categoryOptions.map((category) => (
              <option key={category} value={category}>
                {category === "all" ? "All" : category}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
          <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Paid by</span>
          <select
            className="bg-transparent text-white focus:outline-none"
            value={payerFilter}
            onChange={(event) => {
              setPayerFilter(event.target.value);
              setPage(1);
            }}
          >
            {payerOptions.map((payer) => (
              <option key={payer} value={payer}>
                {payer === "all" ? "All" : payer}
              </option>
            ))}
          </select>
        </label>
      </div>
      <TableToolbar
        search={search}
        onSearch={handleSearch}
        page={currentPage}
        totalPages={totalPages}
        onPrev={() => setPage((prev) => Math.max(1, prev - 1))}
        onNext={() => setPage((prev) => Math.min(totalPages, prev + 1))}
        placeholder="Search description, payer, project"
      />
      <div className="overflow-auto rounded-2xl border border-white/5">
        <table className="w-full min-w-[720px] text-left text-sm text-slate-200">
          <thead className="sticky top-0 bg-[color:var(--table-head-bg)] backdrop-blur">
            <tr className="table-head text-xs uppercase tracking-wider">
              <th className="px-3 py-2">
                <SortableHeader label="Date" sortKey="date" sortState={sortState} onSort={handleSort} />
              </th>
              <th className="px-3 py-2">
                <SortableHeader
                  label="Description"
                  sortKey="description"
                  sortState={sortState}
                  onSort={handleSort}
                />
              </th>
              <th className="px-3 py-2">
                <SortableHeader
                  label="Category"
                  sortKey="category"
                  sortState={sortState}
                  onSort={handleSort}
                />
              </th>
              <th className="px-3 py-2 text-right">
                <SortableHeader label="Amount" sortKey="amount" sortState={sortState} onSort={handleSort} />
              </th>
              <th className="px-3 py-2">
                <SortableHeader label="Paid by" sortKey="paidBy" sortState={sortState} onSort={handleSort} />
              </th>
              <th className="px-3 py-2">
                <SortableHeader label="Project" sortKey="project" sortState={sortState} onSort={handleSort} />
              </th>
              <th className="px-3 py-2">
                <SortableHeader label="Notes" sortKey="notes" sortState={sortState} onSort={handleSort} />
              </th>
              <th className="px-3 py-2">
                <SortableHeader
                  label="Attachment"
                  sortKey="attachmentName"
                  sortState={sortState}
                  onSort={handleSort}
                />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {currentRows.map((expense) => (
              <tr key={expense.id}>
                <td className="px-3 py-3">{formatDate(expense.date)}</td>
                <td className="px-3 py-3 font-medium text-white">{expense.description}</td>
                <td className="px-3 py-3">{expense.category}</td>
                <td className="px-3 py-3 text-right">{formatINR(expense.amount)}</td>
                <td className="px-3 py-3">{expense.paidBy}</td>
                <td className="px-3 py-3 text-xs text-slate-300">{expense.project ?? "—"}</td>
                <td className="px-3 py-3 text-xs text-slate-300">{expense.notes ?? "—"}</td>
                <td className="px-3 py-3 text-xs text-slate-300">{expense.attachmentName ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassPanel>
  );
}

function PaymentsSection() {
  type TransferType = (typeof transfers)[number];
  type TransferSortKey = keyof TransferType;
  const [search, setSearch] = useState("");
  const [sortState, setSortState] = useState<SortState<TransferSortKey>>({
    key: "date",
    direction: "desc",
  });
  const [page, setPage] = useState(1);
  const [fromFilter, setFromFilter] = useState("all");
  const [toFilter, setToFilter] = useState("all");
  const fromOptions = useMemo(() => ["all", ...new Set(transfers.map((transfer) => transfer.from))], []);
  const toOptions = useMemo(() => ["all", ...new Set(transfers.map((transfer) => transfer.to))], []);

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();
    return transfers.filter((transfer) => {
      if (fromFilter !== "all" && transfer.from !== fromFilter) return false;
      if (toFilter !== "all" && transfer.to !== toFilter) return false;
      if (!term) return true;
      return (
        transfer.date.toLowerCase().includes(term) ||
        transfer.from.toLowerCase().includes(term) ||
        transfer.to.toLowerCase().includes(term)
      );
    });
  }, [search, fromFilter, toFilter]);

  const sorted = useMemo(() => {
    const data = [...filtered];
    data.sort((a, b) => {
      const aVal = a[sortState.key];
      const bVal = b[sortState.key];
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortState.direction === "asc" ? aVal - bVal : bVal - aVal;
      }
      return sortState.direction === "asc"
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
    return data;
  }, [filtered, sortState]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const currentRows = sorted.slice(start, start + PAGE_SIZE);

  const handleSort = (key: TransferSortKey) => {
    setSortState((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <GlassPanel
      variant="sunset"
      title="Payments Between Floors"
      subtitle="Keeps Final Balance sheet in sync"
      className="flex min-h-[65vh] flex-col"
    >
      <div className="flex h-full flex-col">
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-200">
          <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">From</span>
            <select
              className="bg-transparent text-white focus:outline-none"
              value={fromFilter}
              onChange={(event) => {
                setFromFilter(event.target.value);
                setPage(1);
              }}
            >
              {fromOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All" : option}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">To</span>
            <select
              className="bg-transparent text-white focus:outline-none"
              value={toFilter}
              onChange={(event) => {
                setToFilter(event.target.value);
                setPage(1);
              }}
            >
              {toOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All" : option}
                </option>
              ))}
            </select>
          </label>
        </div>
        <TableToolbar
          search={search}
          onSearch={handleSearch}
          page={currentPage}
          totalPages={totalPages}
          onPrev={() => setPage((prev) => Math.max(1, prev - 1))}
          onNext={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          placeholder="Search date, payer or receiver"
        />
        <div className="flex-1 min-h-0 overflow-auto rounded-2xl border border-white/5">
          <table className="w-full min-w-[600px] text-left text-sm text-slate-200">
            <thead className="sticky top-0 bg-[color:var(--table-head-bg)] backdrop-blur">
              <tr className="text-xs uppercase tracking-wider text-slate-400">
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Date"
                    sortKey="date"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as TransferSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="From"
                    sortKey="from"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as TransferSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="To"
                    sortKey="to"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as TransferSortKey)}
                  />
                </th>
                <th className="px-3 py-2 text-right">
                  <SortableHeader
                    label="Amount"
                    sortKey="amount"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as TransferSortKey)}
                  />
                </th>
                <th className="px-3 py-2">Recorded On</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {currentRows.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-3 py-3 font-medium text-white">{payment.date}</td>
                  <td className="px-3 py-3">{payment.from}</td>
                  <td className="px-3 py-3">{payment.to}</td>
                  <td className="px-3 py-3 text-right">{formatINR(payment.amount)}</td>
                  <td className="px-3 py-3 text-xs text-slate-300">{payment.recordedOn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
          <Info className="h-4 w-4" /> Auto-reminds every 30 days or when imbalance is &gt; ₹5,000.
        </div>
      </div>
    </GlassPanel>
  );
}

function LedgerSection({ entries }: { entries: LedgerTableRow[] }) {
  type LedgerSortKey =
    | "dateValue"
    | "description"
    | "category"
    | "paidBy"
    | "amount"
    | "sharedAmong"
    | "splitType"
    | "eachShare";
  const [search, setSearch] = useState("");
  const [sortState, setSortState] = useState<SortState<LedgerSortKey>>({
    key: "dateValue",
    direction: "desc",
  });
  const [page, setPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [paidByFilter, setPaidByFilter] = useState("all");
  const categoryOptions = useMemo(
    () => ["all", ...new Set(entries.map((entry) => entry.category))],
    [entries],
  );
  const paidByOptions = useMemo(
    () => ["all", ...new Set(entries.map((entry) => entry.paidBy))],
    [entries],
  );

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();
    return entries.filter((entry) => {
      if (categoryFilter !== "all" && entry.category !== categoryFilter) return false;
      if (paidByFilter !== "all" && entry.paidBy !== paidByFilter) return false;
      if (!term) return true;
      return (
        entry.description.toLowerCase().includes(term) ||
        entry.category.toLowerCase().includes(term) ||
        entry.notes?.toLowerCase().includes(term) ||
        entry.paidBy.toLowerCase().includes(term)
      );
    });
  }, [entries, search, categoryFilter, paidByFilter]);

  const sorted = useMemo(() => {
    const data = [...filtered];
    data.sort((a, b) => {
      const key = sortState.key;
      if (key === "dateValue") {
        return sortState.direction === "asc"
          ? a.dateValue.getTime() - b.dateValue.getTime()
          : b.dateValue.getTime() - a.dateValue.getTime();
      }
      if (key === "amount" || key === "eachShare") {
        return sortState.direction === "asc" ? a[key] - b[key] : b[key] - a[key];
      }
      return sortState.direction === "asc"
        ? String(a[key]).localeCompare(String(b[key]))
        : String(b[key]).localeCompare(String(a[key]));
    });
    return data;
  }, [filtered, sortState]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const currentRows = sorted.slice(start, start + PAGE_SIZE);

  const handleSort = (key: LedgerSortKey) => {
    setSortState((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <GlassPanel
      variant="midnight"
      title="Ledger"
      subtitle="Transaction-level breakdown generated from expenses"
      className="flex min-h-[70vh] flex-col"
    >
      <div className="flex h-full flex-col">
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-200">
          <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Category</span>
            <select
              className="bg-transparent text-white focus:outline-none"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
            >
              {categoryOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All" : option}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
            <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Paid by</span>
            <select
              className="bg-transparent text-white focus:outline-none"
              value={paidByFilter}
              onChange={(event) => {
                setPaidByFilter(event.target.value);
                setPage(1);
              }}
            >
              {paidByOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All" : option}
                </option>
              ))}
            </select>
          </label>
        </div>
        <TableToolbar
          search={search}
          onSearch={handleSearch}
          page={currentPage}
          totalPages={totalPages}
          onPrev={() => setPage((prev) => Math.max(1, prev - 1))}
          onNext={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          placeholder="Search description, category, notes"
        />
        <div className="flex-1 min-h-0 overflow-auto rounded-2xl border border-white/5">
          <table className="w-full min-w-[840px] text-left text-sm text-slate-200">
            <thead className="sticky top-0 bg-[color:var(--table-head-bg)] backdrop-blur">
              <tr className="text-xs uppercase tracking-wider text-slate-400">
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Date"
                    sortKey="dateValue"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Description"
                    sortKey="description"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Category"
                    sortKey="category"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Paid by"
                    sortKey="paidBy"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2 text-right">
                  <SortableHeader
                    label="Amount"
                    sortKey="amount"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Shared among"
                    sortKey="sharedAmong"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Split type"
                    sortKey="splitType"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2 text-right">
                  <SortableHeader
                    label="Each share"
                    sortKey="eachShare"
                    sortState={sortState}
                    onSort={(key) => handleSort(key as LedgerSortKey)}
                  />
                </th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {currentRows.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-3 py-3 text-white">{entry.dateLabel}</td>
                  <td className="px-3 py-3">{entry.description}</td>
                  <td className="px-3 py-3 text-slate-100">{entry.category}</td>
                  <td className="px-3 py-3">{entry.paidBy}</td>
                  <td className="px-3 py-3 text-right">{formatINR(entry.amount)}</td>
                  <td className="px-3 py-3 text-xs text-slate-300">{entry.sharedAmong}</td>
                  <td className="px-3 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
                    {entry.splitType}
                  </td>
                  <td className="px-3 py-3 text-right">{formatINR(entry.eachShare)}</td>
                  <td className="px-3 py-3 text-xs text-slate-300">{entry.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </GlassPanel>
  );
}

function ProjectsSection({
  projects,
  onAddProjectClick,
  onEditProject,
}: {
  projects: ProjectItem[];
  onAddProjectClick: () => void;
  onEditProject: (project: ProjectItem) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<ProjectItem["status"] | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categoryOptions = useMemo(
    () => ["all", ...new Set(projects.map((project) => project.category))],
    [projects],
  );
  const filteredProjects = useMemo(
    () =>
      projects.filter((project) => {
        if (statusFilter !== "all" && project.status !== statusFilter) return false;
        if (categoryFilter !== "all" && project.category !== categoryFilter) return false;
        return true;
      }),
    [projects, statusFilter, categoryFilter],
  );
  return (
    <GlassPanel
      variant="aurora"
      title="Building Projects"
      subtitle="Linked to the Building Renovation tab"
      actions={
        <button
          type="button"
          onClick={onAddProjectClick}
          className="rounded-full border border-white/30 px-4 py-1 text-xs uppercase tracking-[0.3em] text-white"
        >
          Add Project
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3 text-xs text-slate-200">
        <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
          <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Status</span>
          <select
            className="bg-transparent text-white focus:outline-none"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          >
            <option value="all">All</option>
            <option value="PLANNING">Planning</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETE">Complete</option>
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
          <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Category</span>
          <select
            className="bg-transparent text-white focus:outline-none"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option === "all" ? "All" : option}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {filteredProjects.map((project) => (
          <div key={project.id} className="rounded-2xl border border-white/15 bg-white/5 px-4 py-4 text-sm text-slate-100">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-2">
                <p className="text-base font-semibold text-white">{project.name}</p>
                <div className="-mt-2 inline-flex">
                  <StatusBadge label={project.status} />
                </div>
              </div>
            <button
              type="button"
              onClick={() => onEditProject(project)}
              className="mt-1 rounded-full border border-white/30 px-3 py-1 text-xs uppercase tracking-[0.3em] text-white hover:border-white/60"
            >
              Edit
            </button>
          </div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{project.category}</p>
            <div className="mt-3 space-y-1 text-xs text-slate-300">
              <p>Estimate · {formatINR(project.estimate)}</p>
              <p>Allocated · {formatINR(project.allocated)}</p>
              {project.due && <p>Due · {project.due}</p>}
            </div>
            <p className="mt-2 text-[10px] uppercase tracking-[0.3em] text-slate-500">
              Attachments: {project.attachments.join(", ")}
            </p>
          </div>
        ))}
      </div>
    </GlassPanel>
  );
}

function AddExpenseDialog({
  addExpenseProps,
  onClose,
}: {
  addExpenseProps: AddExpenseFormProps;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur">
      <div className="w-full max-w-3xl rounded-4xl border border-white/10 bg-slate-900/90 p-6 text-white shadow-2xl shadow-slate-900/50">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300">New expense</p>
            <p className="text-2xl font-semibold text-white">Log a shared cost</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-200"
          >
            Close
          </button>
        </div>
        <AddExpenseForm {...addExpenseProps} onSubmitted={onClose} />
      </div>
    </div>
  );
}

function ProjectDialog({
  onClose,
  onSubmit,
  project,
}: {
  onClose: () => void;
  onSubmit: (project: ProjectFormValues) => void;
  project: ProjectItem | null;
}) {
  const [form, setForm] = useState({
    name: project?.name ?? "",
    category: project?.category ?? "",
    status: project?.status ?? ("PLANNING" as ProjectItem["status"]),
    estimate: project ? String(project.estimate) : "",
    allocated: project ? String(project.allocated) : "",
    due: project?.due ?? "",
    attachments: project?.attachments.join(", ") ?? "",
  });

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    onSubmit({
      name: form.name.trim(),
      category: form.category.trim() || "General",
      status: form.status,
      estimate: Number(form.estimate) || 0,
      allocated: Number(form.allocated) || 0,
      due: form.due || undefined,
      attachments: form.attachments
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur">
      <div className="w-full max-w-2xl rounded-4xl border border-white/10 bg-slate-900/90 p-6 text-white shadow-2xl shadow-slate-900/50">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300">
              {project ? "Edit project" : "New project"}
            </p>
            <p className="text-2xl font-semibold text-white">
              {project ? "Update building initiative" : "Add building initiative"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-200"
          >
            Close
          </button>
        </div>
        <form className="grid gap-4 text-sm text-white" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Project name</span>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
              required
            />
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Category</span>
              <input
                type="text"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
                placeholder="e.g. Renovation"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Status</span>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
              >
                <option value="PLANNING">Planning</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="COMPLETE">Complete</option>
              </select>
            </label>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Estimate</span>
              <input
                type="number"
                name="estimate"
                value={form.estimate}
                onChange={handleChange}
                min="0"
                className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Allocated</span>
              <input
                type="number"
                name="allocated"
                value={form.allocated}
                onChange={handleChange}
                min="0"
                className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
                required
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Due date</span>
            <input
              type="date"
              name="due"
              value={form.due}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Attachments (comma separated)</span>
            <textarea
              name="attachments"
              value={form.attachments}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
              rows={2}
              placeholder="e.g. plan.pdf, budget.xlsx"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition hover:bg-white"
          >
            {project ? "Save changes" : "Save project"}
          </button>
        </form>
      </div>
    </div>
  );
}

function AddExpenseForm({
  categories,
  projects,
  onAddCategory,
  onAddProject,
  onSubmit,
  onSubmitted,
}: AddExpenseFormComponentProps) {
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    description: "",
    category: categories[0] ?? "Miscellaneous",
    amount: "",
    paidBy: floorOptions[0] ?? "",
    notes: "",
    project: "",
  });
  const [customCategory, setCustomCategory] = useState("");
  const [customProject, setCustomProject] = useState("");
  const [attachmentName, setAttachmentName] = useState<string>();

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    let finalCategory = form.category;
    if (finalCategory === CUSTOM_CATEGORY_VALUE) {
      const normalized = customCategory.trim();
      if (!normalized) return;
      onAddCategory(normalized);
      finalCategory = normalized;
    }

    let finalProject = form.project;
    if (finalProject === CUSTOM_PROJECT_VALUE) {
      const normalized = customProject.trim();
      if (normalized) {
        onAddProject(normalized);
        finalProject = normalized;
      } else {
        finalProject = "";
      }
    }

    onSubmit({
      date: form.date,
      description: form.description,
      category: finalCategory,
      amount: Number(form.amount),
      paidBy: form.paidBy,
      notes: form.notes,
      project: finalProject || undefined,
      attachmentName,
    });

    setForm((prev) => ({
      ...prev,
      description: "",
      amount: "",
      paidBy: floorOptions[0] ?? "",
      notes: "",
      project: "",
      category: categories[0] ?? "Miscellaneous",
    }));
    setCustomCategory("");
    setCustomProject("");
    setAttachmentName(undefined);
    onSubmitted?.();
  };

  return (
    <form className="grid gap-4 text-sm text-white" onSubmit={handleSubmit}>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Date</span>
          <input
            type="date"
            name="date"
            value={form.date}
            onChange={handleChange}
            className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            required
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Paid by</span>
          <select
            name="paidBy"
            value={form.paidBy}
            onChange={handleChange}
            className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            required
          >
            {floorOptions.map((floor) => (
              <option key={floor} value={floor}>
                {floor}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Description</span>
        <input
          type="text"
          name="description"
          value={form.description}
          onChange={handleChange}
          className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
          placeholder="Short summary"
          required
        />
      </label>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Category</span>
          <select
            name="category"
            value={form.category}
            onChange={handleChange}
            className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
            <option value={CUSTOM_CATEGORY_VALUE}>Custom…</option>
          </select>
        </label>
        {form.category === CUSTOM_CATEGORY_VALUE && (
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">New category</span>
            <input
              type="text"
              value={customCategory}
              onChange={(event) => setCustomCategory(event.target.value)}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            />
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Amount</span>
          <input
            type="number"
            name="amount"
            value={form.amount}
            onChange={handleChange}
            min="0"
            step="0.01"
            className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            required
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Project (optional)</span>
          <select
            name="project"
            value={form.project}
            onChange={handleChange}
            className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
          >
            <option value="">None</option>
            {projects.map((project) => (
              <option key={project} value={project}>
                {project}
              </option>
            ))}
            <option value={CUSTOM_PROJECT_VALUE}>New project…</option>
          </select>
        </label>
        {form.project === CUSTOM_PROJECT_VALUE && (
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Project name</span>
            <input
              type="text"
              value={customProject}
              onChange={(event) => setCustomProject(event.target.value)}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            />
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Attachment</span>
          <input
            type="file"
            onChange={(event) => setAttachmentName(event.target.files?.[0]?.name)}
            className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
          />
          {attachmentName && <span className="text-[10px] text-slate-300">Attached: {attachmentName}</span>}
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Notes</span>
        <textarea
          name="notes"
          value={form.notes}
          onChange={handleChange}
          className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
          rows={3}
          placeholder="Optional details"
        />
      </label>
      <button
        type="submit"
        className="inline-flex items-center justify-center rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition hover:bg-white"
      >
        Add expense
      </button>
    </form>
  );
}

function MetricRow({
  label,
  value,
  trend,
}: {
  label: string;
  value: string;
  trend: "credit" | "debit";
}) {
  const isCredit = trend === "credit";
  const trendStyles = isCredit ? "bg-emerald-500/10 text-emerald-200" : "bg-rose-500/10 text-rose-200";
  const TrendIcon = isCredit ? ArrowUpRight : ArrowDownRight;

  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
      <div className="pr-3">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-300">{label}</p>
        <p className="text-lg font-semibold text-white">{value}</p>
      </div>
      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${trendStyles}`}>
        <TrendIcon className="h-3.5 w-3.5" />
        {isCredit ? "Credit" : "Debit"}
      </span>
    </div>
  );
}

function TrendBar({ label, value, max }: { label: string; value: number; max: number }) {
  const ratio = max === 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div>
      <div className="flex items-center justify-between text-xs text-slate-200">
        <span>{label}</span>
        <span className="font-semibold text-white">{formatINR(value)}</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-blue-500"
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
  );
}

type TableToolbarProps = {
  search: string;
  onSearch: (value: string) => void;
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
  placeholder?: string;
};

function TableToolbar({
  search,
  onSearch,
  page,
  totalPages,
  onPrev,
  onNext,
  placeholder = "Search",
}: TableToolbarProps) {
  const disablePrev = page <= 1;
  const disableNext = page >= totalPages;

  return (
    <div className="my-4 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <input
        type="search"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        placeholder={placeholder}
        className="flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-white placeholder:text-slate-400"
      />
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <button
          type="button"
          onClick={onPrev}
          disabled={disablePrev}
          className="rounded-full border border-white/20 px-3 py-1 text-white disabled:border-white/5 disabled:text-slate-500"
        >
          Prev
        </button>
        <span className="text-white">
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={disableNext}
          className="rounded-full border border-white/20 px-3 py-1 text-white disabled:border-white/5 disabled:text-slate-500"
        >
          Next
        </button>
      </div>
    </div>
  );
}

type SortableHeaderProps<K extends string> = {
  label: string;
  sortKey: K;
  sortState: SortState<K>;
  onSort: (key: K) => void;
};

function SortableHeader<K extends string>({ label, sortKey, sortState, onSort }: SortableHeaderProps<K>) {
  const isActive = sortState.key === sortKey;
  const indicator = isActive ? (sortState.direction === "asc" ? "^" : "v") : "·";

  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex w-full items-center justify-between gap-2 rounded-full px-2 py-1 text-left ${
        isActive ? "bg-white/10 text-white" : "text-slate-300"
      }`}
    >
      <span>{label}</span>
      <span className="text-xs">{indicator}</span>
    </button>
  );
}

function buildLedgerSummaryData(): LedgerSummaryRow[] {
  const shareTotals: Record<string, number> = {};

  expenseRecords.forEach((record) => {
    record.allocations.forEach((allocation) => {
      shareTotals[allocation.floor] = (shareTotals[allocation.floor] ?? 0) + allocation.value;
    });
  });

  const floors = new Map(floorBalances.map((floor) => [floor.floor, floor]));

  return Array.from(floors.values()).map((floor) => ({
    id: floor.id,
    floor: floor.floor,
    totalShare: shareTotals[floor.floor] ?? 0,
    balance: floor.balance,
  }));
}

function buildLedgerTableEntries(expenses: ExpenseEntry[]): LedgerTableRow[] {
  const participants = floorBalances.map((floor) => floor.floor);
  const sharedAmong = participants.length ? participants.join(", ") : "Common pool";
  const divisor = Math.max(1, participants.length);

  return expenses.map((expense) => {
    const dateValue = new Date(expense.date);
    const normalizedDate = Number.isNaN(dateValue.getTime()) ? new Date() : dateValue;
    const splitType: SplitType = expense.project ? "CUSTOM" : "EQUAL";

    return {
      id: expense.id,
      dateLabel: formatDate(expense.date),
      dateValue: normalizedDate,
      description: expense.description,
      category: expense.category,
      paidBy: expense.paidBy,
      amount: expense.amount,
      sharedAmong: expense.project ?? sharedAmong,
      splitType,
      eachShare: expense.amount / divisor,
      notes: expense.notes ?? "",
    };
  });
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

type MonthlyTrendRow = {
  id: string;
  label: string;
  total: number;
};

function groupExpensesByMonth(expenses: ExpenseEntry[]): MonthlyTrendRow[] {
  const buckets = new Map<
    string,
    {
      total: number;
      timestamp: number;
    }
  >();

  expenses.forEach((expense) => {
    const date = new Date(expense.date);
    if (Number.isNaN(date.getTime())) return;
    const monthStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.total += expense.amount;
    } else {
      buckets.set(key, { total: expense.amount, timestamp: monthStart });
    }
  });

  return Array.from(buckets.entries())
    .sort((a, b) => a[1].timestamp - b[1].timestamp)
    .map(([key, bucket]) => ({
      id: key,
      label: formatMonthLabel(new Date(bucket.timestamp).toISOString()),
      total: bucket.total,
    }));
}

function monthLabelToISO(label: string) {
  const [rawMonth, rawYear] = label.split("-");
  const monthIndex = monthLookup[rawMonth.toLowerCase()] ?? 0;
  const year = Number(rawYear.length === 2 ? `20${rawYear}` : rawYear);
  return new Date(Date.UTC(year, monthIndex, 1)).toISOString().slice(0, 10);
}

function formatMonthLabel(dateString: string) {
  const date = new Date(dateString);
  const month = monthNames[date.getUTCMonth()] ?? "Jan";
  const year = String(date.getUTCFullYear()).slice(-2);
  return `${month}-${year}`;
}
