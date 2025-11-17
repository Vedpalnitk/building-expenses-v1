"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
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
import { ToastProvider, useToast } from "@/components/toast-provider";
import type { FloorBalance, ProjectItem, VendorPaymentRecord } from "@/data/mock";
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
  attachment?: UploadedAttachment;
  project?: string;
  allocations: { floor: string; value: number }[];
};
type ExpenseFormData = {
  date: string;
  description: string;
  category: string;
  amount: number;
  paidBy: string;
  notes?: string;
  attachment?: UploadedAttachment;
  project?: string;
};
type UploadedAttachment = {
  key: string;
  url: string;
  name: string;
  size: number;
};
type TransferRecord = {
  id: string;
  date: string; // ISO string
  from: string;
  to: string;
  amount: number;
  recordedOn: string; // ISO string
  reference?: string;
};
type ResidentProfile = {
  id: string;
  name: string;
  floor: string;
  role: string;
  contact: string;
};
type PeerTransferFormData = {
  from: string;
  to: string;
  amount: string;
  date: string;
  reference?: string;
};
type VendorPaymentFormData = {
  vendor: string;
  service: string;
  amount: string;
  from: string;
  invoiceDate: string;
  dueDate: string;
  method: string;
  reference: string;
  status: VendorPaymentRecord["status"];
};
type PaymentFormSubmission =
  | { kind: "peer"; data: PeerTransferFormData }
  | { kind: "vendor"; data: VendorPaymentFormData };

type SortDirection = "asc" | "desc";
type SortState<K extends string = string> = {
  key: K;
  direction: SortDirection;
};

const CUSTOM_CATEGORY_VALUE = "__custom-category";
const CUSTOM_PROJECT_VALUE = "__custom-project";
const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

type AddExpenseFormProps = {
  categories: string[];
  projects: string[];
  floors: string[];
  onAddCategory: (label: string) => void;
  onAddProject: (label: string) => void;
  onUploadAttachment: (file: File) => Promise<UploadedAttachment>;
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
type Alert = {
  id: string;
  title: string;
  detail: string;
  type: "settlement" | "budget" | "reminder";
};

export default function Home() {
  return (
    <ToastProvider>
      <DashboardApp />
    </ToastProvider>
  );
}

function DashboardApp() {
  const pushToast = useToast();
  const getErrorMessage = useCallback((error: unknown) => {
    if (error instanceof Error) return error.message;
    if (typeof error === "string") return error;
    return "Unexpected error. Please try again.";
  }, []);
  const notifyError = useCallback(
    (title: string, error: unknown) => {
      pushToast({ title, description: getErrorMessage(error), variant: "error" });
    },
    [getErrorMessage, pushToast],
  );
  const notifySuccess = useCallback(
    (title: string, description?: string) => {
      pushToast({ title, description, variant: "success" });
    },
    [pushToast],
  );
  const [activeSection, setActiveSection] = useState<SectionId>("dashboard");
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    const stored = window.localStorage.getItem("xp-theme");
    return stored === "light" || stored === "dark" ? stored : "dark";
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [categories, setCategories] = useState<string[]>(defaultCategories);
  const [projects, setProjects] = useState<string[]>([]);
  const [projectList, setProjectList] = useState<ProjectItem[]>([]);
  const [floorBalances, setFloorBalances] = useState<FloorBalance[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerTableRow[]>([]);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectEditing, setProjectEditing] = useState<ProjectItem | null>(null);
  const [residents, setResidents] = useState<ResidentProfile[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return residents.find((profile) => profile.id === currentUserId) ?? null;
  }, [currentUserId, residents]);
  const [transferRecords, setTransferRecords] = useState<TransferRecord[]>([]);
  const [vendorPaymentRecords, setVendorPaymentRecords] = useState<VendorPaymentRecord[]>([]);
  const vendorNameOptions = useMemo(
    () => Array.from(new Set(vendorPaymentRecords.map((payment) => payment.vendor))),
    [vendorPaymentRecords],
  );
  const floorOptions = useMemo(() => floorBalances.map((floor) => floor.floor), [floorBalances]);
  const totalReceivable = useMemo(
    () => floorBalances.filter((floor) => floor.balance > 0).reduce((sum, floor) => sum + floor.balance, 0),
    [floorBalances],
  );
  const totalPayable = useMemo(
    () => floorBalances.filter((floor) => floor.balance < 0).reduce((sum, floor) => sum + floor.balance, 0),
    [floorBalances],
  );
  const totalOutstanding = useMemo(() => totalReceivable + totalPayable, [totalReceivable, totalPayable]);
  useEffect(() => {
    setProjects((prev) => {
      const names = projectList.map((project) => project.name);
      const combined = new Set([...prev, ...names]);
      return Array.from(combined);
    });
  }, [projectList]);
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
  const alerts = useMemo<Alert[]>(() => {
    const list: Alert[] = [];
    const sortedFloors = [...floorBalances].sort((a, b) => a.balance - b.balance);
    const largestDebt = sortedFloors[0];
    if (largestDebt && largestDebt.balance < -5000) {
      list.push({
        id: `alert-settlement-${largestDebt.id}`,
        title: "Pending settlement",
        detail: `${largestDebt.floor} owes ${formatINR(Math.abs(largestDebt.balance))} to the pool.`,
        type: "settlement",
      });
    }
    if (monthlyAverage > 10000) {
      list.push({
        id: "alert-budget",
        title: "Budget threshold",
        detail: `Monthly average spend is ${formatINR(monthlyAverage)}.`,
        type: "budget",
      });
    }
    const upcomingVendor = [...vendorPaymentRecords]
      .filter((payment) => payment.status !== "PAID")
      .sort((a, b) => {
        const aDate = new Date(a.dueDate ?? a.invoiceDate).getTime();
        const bDate = new Date(b.dueDate ?? b.invoiceDate).getTime();
        return aDate - bDate;
      })[0];
    if (upcomingVendor) {
      list.push({
        id: `alert-vendor-${upcomingVendor.id}`,
        title: "Upcoming entry",
        detail: `${upcomingVendor.vendor} due by ${formatDate(upcomingVendor.dueDate ?? upcomingVendor.invoiceDate)}`,
        type: "reminder",
      });
    }
    if (!list.length) {
      list.push({
        id: "alert-clear",
        title: "All clear",
        detail: "No pending reminders right now.",
        type: "reminder",
      });
    }
    return list;
  }, [floorBalances, monthlyAverage, vendorPaymentRecords]);
  const handleAddCategory = (label: string) => {
    setCategories((prev) =>
      prev.includes(label) ? prev : [...prev, label],
    );
  };
  const handleAddProject = (label: string) => {
    setProjects((prev) => (prev.includes(label) ? prev : [...prev, label]));
  };
  const handleSaveProject = async (project: ProjectFormValues) => {
    try {
      if (projectEditing) {
        const response = await fetch(`/api/projects/${projectEditing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(project),
        });
        if (!response.ok) throw new Error("Failed to update project");
        const data = await response.json();
        if (data?.project) {
          setProjectList((prev) =>
            prev.map((existing) => (existing.id === data.project.id ? data.project : existing)),
          );
        }
      } else {
        const response = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(project),
        });
        if (!response.ok) throw new Error("Failed to create project");
        const data = await response.json();
        if (data?.project) {
          setProjectList((prev) => [data.project, ...prev]);
        }
      }
      setProjects((prev) => (prev.includes(project.name) ? prev : [...prev, project.name]));
      notifySuccess(projectEditing ? "Project updated" : "Project added", project.name);
    } catch (error) {
      console.error("Failed to save project", error);
      notifyError("Failed to save project", error);
    } finally {
      setProjectEditing(null);
      setProjectModalOpen(false);
    }
  };
  const handleUserChange = (userId: string) => {
    setCurrentUserId(userId);
  };
  const handleSaveProfile = async (updated: ResidentProfile) => {
    try {
      const response = await fetch("/api/residents", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: updated.id,
          name: updated.name,
          role: updated.role,
          contact: updated.contact,
          floor: updated.floor,
        }),
      });
      if (!response.ok) throw new Error("Failed to update resident");
      const data = await response.json();
      setResidents((prev) => prev.map((profile) => (profile.id === data.resident.id ? data.resident : profile)));
      if (!currentUserId || data.resident.id === currentUserId) {
        setCurrentUserId(data.resident.id);
      }
      notifySuccess("Profile updated", updated.name);
    } catch (error) {
      console.error("Failed to update resident profile", error);
      notifyError("Failed to update resident", error);
    } finally {
      setProfileEditOpen(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    const bootstrap = async () => {
      try {
        const [
          residentsRes,
          floorsRes,
          expensesRes,
          transfersRes,
          vendorRes,
          projectsRes,
          ledgerRes,
        ] = await Promise.all([
          fetch("/api/residents", { cache: "no-store" }),
          fetch("/api/floors", { cache: "no-store" }),
          fetch("/api/expenses", { cache: "no-store" }),
          fetch("/api/payments", { cache: "no-store" }),
          fetch("/api/vendor-payments", { cache: "no-store" }),
          fetch("/api/projects", { cache: "no-store" }),
          fetch("/api/ledger", { cache: "no-store" }),
        ]);
        if (!residentsRes.ok) throw new Error("Failed to load residents");
        if (!floorsRes.ok) throw new Error("Failed to load floors");
        if (!expensesRes.ok) throw new Error("Failed to load expenses");
        if (!transfersRes.ok) throw new Error("Failed to load payments");
        if (!vendorRes.ok) throw new Error("Failed to load vendor payments");
        if (!projectsRes.ok) throw new Error("Failed to load projects");
        if (!ledgerRes.ok) throw new Error("Failed to load ledger");

        const [
          residentsData,
          floorsData,
          expensesData,
          transfersData,
          vendorData,
          projectsData,
          ledgerData,
        ] = await Promise.all([
          residentsRes.json(),
          floorsRes.json(),
          expensesRes.json(),
          transfersRes.json(),
          vendorRes.json(),
          projectsRes.json(),
          ledgerRes.json(),
        ]);
        if (ignore) return;

        if (Array.isArray(residentsData.residents)) {
          setResidents(residentsData.residents);
          setCurrentUserId((prev) => {
            if (prev && residentsData.residents.some((profile: ResidentProfile) => profile.id === prev)) return prev;
            return residentsData.residents[0]?.id ?? null;
          });
        }
        if (Array.isArray(floorsData.floors)) {
          setFloorBalances(floorsData.floors);
        }
        if (Array.isArray(expensesData.expenses)) {
          setExpenses(expensesData.expenses);
        }
        if (Array.isArray(expensesData.categories)) {
          setCategories((prev) => {
            const merged = new Set([...prev, ...expensesData.categories]);
            return Array.from(merged);
          });
        }
        if (Array.isArray(transfersData.transfers)) {
          const mapped: TransferRecord[] = transfersData.transfers.map((transfer: any) => ({
            id: transfer.id,
            date: transfer.date,
            from: transfer.from,
            to: transfer.to,
            amount: transfer.amount,
            recordedOn: transfer.recordedOn,
            reference: transfer.reference ?? undefined,
          }));
          setTransferRecords(mapped);
        }
        if (Array.isArray(vendorData.vendorPayments)) {
          setVendorPaymentRecords(
            vendorData.vendorPayments.map((payment: VendorPaymentRecord) => ({
              ...payment,
              invoiceDate: payment.invoiceDate.slice(0, 10),
              dueDate: payment.dueDate ? payment.dueDate.slice(0, 10) : undefined,
            })),
          );
        }
        if (Array.isArray(projectsData.projects)) {
          setProjectList(projectsData.projects);
        }
        if (Array.isArray(ledgerData.entries)) {
          const mapped: LedgerTableRow[] = ledgerData.entries.map((entry: any) => {
            const parsedDate = new Date(entry.dateValue);
            const dateValue = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
            return {
              id: entry.id,
              dateLabel: formatDate(entry.dateLabel),
              dateValue,
              description: entry.description,
              category: entry.category,
              paidBy: entry.paidBy ?? "Common Pool",
              amount: entry.amount,
              sharedAmong: entry.sharedAmong ?? "Common Pool",
              splitType: entry.splitType,
              eachShare: entry.eachShare ?? 0,
              notes: entry.notes ?? undefined,
            };
          });
          setLedgerEntries(mapped);
        }
      } catch (error) {
        console.error("Failed to load dashboard data", error);
        notifyError("Failed to load dashboard data", error);
      }
    };
    bootstrap();
    return () => {
      ignore = true;
    };
  }, []);
  const handleAddExpense = async (data: ExpenseFormData) => {
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to create expense");
      const payload = await response.json();
      if (payload?.expense) {
        setExpenses((prev) => [payload.expense, ...prev]);
        setCategories((prev) =>
          prev.includes(payload.expense.category) ? prev : [...prev, payload.expense.category],
        );
        notifySuccess("Expense saved", `${payload.expense.category} · ${formatINR(payload.expense.amount)}`);
      }
      if (payload?.ledgerEntry) {
        const parsed = new Date(payload.ledgerEntry.dateValue);
        const dateValue = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
        setLedgerEntries((prev) => [
          {
            id: payload.ledgerEntry.id,
            dateLabel: formatDate(payload.ledgerEntry.dateLabel),
            dateValue,
            description: payload.ledgerEntry.description,
            category: payload.ledgerEntry.category,
            paidBy: payload.ledgerEntry.paidBy ?? "Common Pool",
            amount: payload.ledgerEntry.amount,
            sharedAmong: payload.ledgerEntry.sharedAmong ?? "Common Pool",
            splitType: payload.ledgerEntry.splitType,
            eachShare: payload.ledgerEntry.eachShare ?? 0,
            notes: payload.ledgerEntry.notes ?? undefined,
          },
          ...prev,
        ]);
      }
      await refreshFloors();
    } catch (error) {
      console.error("Failed to add expense", error);
      notifyError("Failed to add expense", error);
    }
  };
  const handleAddPayment = async (payload: PaymentFormSubmission) => {
    try {
      if (payload.kind === "peer") {
        const amountValue = Number(payload.data.amount);
        if (!Number.isFinite(amountValue) || amountValue <= 0) return;
        const response = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: payload.data.from,
            to: payload.data.to,
            amount: amountValue,
            date: payload.data.date,
            reference: payload.data.reference,
          }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) {
          const message =
            (data && typeof data.error === "string" && data.error) ||
            (await response.text().catch(() => null)) ||
            "Failed to record payment";
          throw new Error(message);
        }
        if (data?.transfer) {
          const transfer: TransferRecord = {
            id: data.transfer.id,
            date: data.transfer.date,
            from: data.transfer.from,
            to: data.transfer.to,
            amount: data.transfer.amount,
            recordedOn: data.transfer.recordedOn,
            reference: data.transfer.reference ?? undefined,
          };
          setTransferRecords((prev) => [transfer, ...prev]);
          notifySuccess("Payment recorded", `${transfer.from} → ${transfer.to}`);
        }
        await Promise.all([refreshFloors(), refreshTransfers()]);
        return;
      }
      const amountValue = Number(payload.data.amount);
      if (!Number.isFinite(amountValue) || amountValue <= 0) return;
      const response = await fetch("/api/vendor-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendor: payload.data.vendor,
          service: payload.data.service,
          from: payload.data.from,
          amount: amountValue,
          invoiceDate: payload.data.invoiceDate,
          dueDate: payload.data.dueDate,
          method: payload.data.method,
          reference: payload.data.reference,
          status: payload.data.status,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        const message =
          (data && typeof data.error === "string" && data.error) ||
          (await response.text().catch(() => null)) ||
          "Failed to add vendor payment";
        throw new Error(message);
      }
      if (data?.vendorPayment) {
        const vendorPayment: VendorPaymentRecord = {
          id: data.vendorPayment.id,
          vendor: data.vendorPayment.vendor,
          service: data.vendorPayment.service,
          from: data.vendorPayment.from,
          amount: data.vendorPayment.amount,
          invoiceDate: data.vendorPayment.invoiceDate.slice(0, 10),
          dueDate: data.vendorPayment.dueDate?.slice(0, 10),
          method: data.vendorPayment.method,
          reference: data.vendorPayment.reference ?? "",
          status: data.vendorPayment.status,
        };
        setVendorPaymentRecords((prev) => [vendorPayment, ...prev]);
        notifySuccess("Vendor payment logged", vendorPayment.vendor);
      }
      await Promise.all([refreshFloors(), refreshVendorPayments()]);
    } catch (error) {
      console.error("Failed to add payment", error);
      notifyError("Failed to add payment", error);
    }
  };
  const recentTransfers = useMemo(() => transferRecords.slice(0, 4), [transferRecords]);
  const ledgerSummaryRows = useMemo(() => buildLedgerSummaryData(expenses, floorBalances), [expenses, floorBalances]);
  const ledgerTableEntries = ledgerEntries;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("xp-theme", theme);
  }, [theme]);

  if (!currentUser) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
        <p className="text-sm uppercase tracking-[0.4em] text-slate-400">Loading resident data…</p>
      </main>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col gap-4">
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
      {currentUser && (
        <div className="mt-auto rounded-3xl border border-white/10 bg-white/5 p-4 text-sm text-white">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Logged in as</p>
              <p className="text-lg font-semibold text-white">{currentUser.name}</p>
              <p className="text-xs text-slate-300">{currentUser.role} · {currentUser.floor}</p>
              <p className="text-xs text-slate-400">{currentUser.contact}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/10 text-sm font-semibold">
              {getInitials(currentUser.name)}
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 text-xs text-slate-300">
            <label className="flex flex-col gap-1">
              <span className="uppercase tracking-[0.3em]">Switch user</span>
              <select
                className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
                value={currentUserId}
                onChange={(event) => handleUserChange(event.target.value)}
              >
                {residents.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name} · {profile.floor}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setProfileEditOpen(true)}
              className="inline-flex items-center justify-center rounded-full border border-white/30 px-3 py-1 text-xs font-semibold text-white hover:border-white/60"
            >
              Edit profile
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const uploadAttachment = async (file: File): Promise<UploadedAttachment> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/attachments", { method: "POST", body: formData });
      if (!response.ok) {
        const message = await response.text().catch(() => "Failed to upload attachment");
        throw new Error(message);
      }
      const data = await response.json();
      return data.attachment as UploadedAttachment;
    } catch (error) {
      notifyError("Failed to upload attachment", error);
      throw error;
    }
  };
  const refreshFloors = async () => {
    try {
      const response = await fetch("/api/floors", { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to refresh floors");
      const data = await response.json();
      if (Array.isArray(data.floors)) {
        setFloorBalances(data.floors);
      }
    } catch (error) {
      console.error("Failed to refresh floor balances", error);
    }
  };
  const refreshTransfers = async () => {
    try {
      const response = await fetch("/api/payments", { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to refresh transfers");
      const data = await response.json();
      if (Array.isArray(data.transfers)) {
        const mapped: TransferRecord[] = data.transfers.map((transfer: any) => ({
          id: transfer.id,
          date: transfer.date,
          from: transfer.from,
          to: transfer.to,
          amount: transfer.amount,
          recordedOn: transfer.recordedOn,
          reference: transfer.reference ?? undefined,
        }));
        setTransferRecords(mapped);
      }
    } catch (error) {
      console.error("Failed to refresh transfers", error);
    }
  };
  const refreshVendorPayments = async () => {
    try {
      const response = await fetch("/api/vendor-payments", { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to refresh vendor payments");
      const data = await response.json();
      if (Array.isArray(data.vendorPayments)) {
        setVendorPaymentRecords(
          data.vendorPayments.map((payment: VendorPaymentRecord) => ({
            ...payment,
            invoiceDate: payment.invoiceDate.slice(0, 10),
            dueDate: payment.dueDate ? payment.dueDate.slice(0, 10) : undefined,
          })),
        );
      }
    } catch (error) {
      console.error("Failed to refresh vendor payments", error);
    }
  };
  const addExpenseProps = {
    categories,
    projects,
    floors: floorOptions,
    onAddCategory: handleAddCategory,
    onAddProject: handleAddProject,
    onUploadAttachment: uploadAttachment,
    onSubmit: handleAddExpense,
  };
  const openAddExpenseForm = () => setAddExpenseOpen(true);
  const closeAddExpenseForm = () => setAddExpenseOpen(false);
  const openAddPaymentForm = () => setAddPaymentOpen(true);
  const closeAddPaymentForm = () => setAddPaymentOpen(false);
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
  const handleAttachmentChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const uploaded = await onUploadAttachment(file);
      setAttachment(uploaded);
    } catch (error) {
      // Toast handled upstream in onUploadAttachment.
    } finally {
      setUploading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-8">
      {addExpenseOpen && (
        <AddExpenseDialog addExpenseProps={addExpenseProps} onClose={closeAddExpenseForm} />
      )}
      {addPaymentOpen && (
        <AddPaymentDialog
          floors={floorOptions}
          vendors={vendorNameOptions}
          onClose={closeAddPaymentForm}
          onSubmit={async (payload) => {
            await handleAddPayment(payload);
            closeAddPaymentForm();
          }}
        />
      )}
      {profileEditOpen && currentUser && (
        <EditProfileDialog
          floors={floorOptions}
          profile={currentUser}
          onClose={() => setProfileEditOpen(false)}
          onSave={handleSaveProfile}
        />
      )}
      {projectModalOpen && (
        <ProjectDialog
          key={projectEditing?.id ?? "new-project"}
          onClose={closeProjectForm}
          onSubmit={handleSaveProject}
          onUploadAttachment={uploadAttachment}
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
              onAddPaymentClick={openAddPaymentForm}
              currentUser={currentUser}
              onUserChange={handleUserChange}
              userProfiles={residents}
              floorBalances={floorBalances}
              totalPayable={totalPayable}
              alerts={alerts}
            />
          )}
          {activeSection === "expenses" && (
            <ExpensesSection
              expenses={sortedExpenses}
              onAddExpenseClick={openAddExpenseForm}
            />
          )}
          {activeSection === "payments" && (
            <PaymentsSection
              transfers={transferRecords}
              vendorPayments={vendorPaymentRecords}
              onAddPaymentClick={openAddPaymentForm}
            />
          )}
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
  onAddPaymentClick,
  currentUser,
  onUserChange,
  userProfiles,
  floorBalances,
  totalPayable,
  alerts,
}: {
  recentTransfers: TransferRecord[];
  monthlyAverage: number;
  monthlyTrend: MonthlyTrendRow[];
  ledgerSummary: LedgerSummaryRow[];
  categoryBreakdown: Record<string, number>;
  recentExpenses: ExpenseEntry[];
  projectsData: ProjectItem[];
  onAddExpenseClick: () => void;
  onAddPaymentClick: () => void;
  currentUser: ResidentProfile;
  onUserChange: (userId: string) => void;
  userProfiles: ResidentProfile[];
  floorBalances: FloorBalance[];
  totalPayable: number;
  alerts: Alert[];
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
  const poolBalance = useMemo(
    () => floorBalances.reduce((acc, floor) => acc + floor.balance, 0),
    [floorBalances],
  );
  const outstandingDues = Math.abs(totalPayable);
  const myBalance = useMemo(() => {
    if (!currentUser) return 0;
    return floorBalances.find((entry) => entry.floor === currentUser.floor)?.balance ?? 0;
  }, [floorBalances, currentUser]);
  const myPositionTrend = myBalance >= 0 ? ("credit" as const) : ("debit" as const);
  const snapshotMetrics = [
    {
      label: "Pool balance",
      value: formatINR(poolBalance),
      trend: poolBalance >= 0 ? ("credit" as const) : ("debit" as const),
    },
    { label: "Outstanding dues", value: formatINR(outstandingDues), trend: "debit" as const },
    { label: "My position", value: formatINR(myBalance), trend: myPositionTrend },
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
              value={currentUser.id}
              onChange={(event) => onUserChange(event.target.value)}
            >
              {userProfiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  Viewing as {profile.name}
                </option>
              ))}
            </select>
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
              onClick={onAddPaymentClick}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:border-white/60"
            >
              <Wallet2 className="h-4 w-4" /> + Payment
            </button>
            <button
              type="button"
              onClick={onAddExpenseClick}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:border-white/60"
            >
              <Sparkles className="h-4 w-4" /> + Expense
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
            {filteredBalances.map((row) => {
              const isCurrent = row.floor === currentUser.floor;
              return (
                <div
                  key={row.id}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                    isCurrent ? "border-white/40 bg-white/10" : "border-white/10 bg-white/5"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {row.floor} {isCurrent && <span className="text-xs text-emerald-300">(You)</span>}
                    </p>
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
              );
            })}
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
                  <p className="text-xs text-slate-300">
                    Recorded {formatDate(payment.recordedOn)} · {formatMonthLabel(payment.date)}
                  </p>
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
              {project.due && <p className="text-xs text-slate-300">Due {formatDate(project.due)}</p>}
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
    | "attachment";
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
      if (key === "attachment") {
        const aName = a.attachment?.name ?? "";
        const bName = b.attachment?.name ?? "";
        return sortState.direction === "asc" ? aName.localeCompare(bName) : bName.localeCompare(aName);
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
          <Sparkles className="h-4 w-4" /> + Expense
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
                <SortableHeader label="Attachment" sortKey="attachment" sortState={sortState} onSort={handleSort} />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
            {currentRows.map((expense) => (
              <tr key={expense.id}>
                <td className="px-3 py-3">{formatDate(expense.date)}</td>
                <td className="px-3 py-3 font-medium text-white">{expense.description}</td>
                <td className="px-3 py-3">{expense.category}</td>
                <td className="px-3 py-3 text-right">{formatINR(expense.amount)}</td>
                <td className="px-3 py-3">{expense.paidBy}</td>
                <td className="px-3 py-3 text-xs text-slate-300">{expense.project ?? "—"}</td>
                <td className="px-3 py-3 text-xs text-slate-300">{expense.notes ?? "—"}</td>
                <td className="px-3 py-3 text-xs text-slate-300">
                  {expense.attachment ? (
                    <a
                      href={expense.attachment.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-300 underline-offset-2 hover:underline"
                    >
                      {expense.attachment.name}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassPanel>
  );
}

function PaymentsSection({
  transfers,
  vendorPayments,
  onAddPaymentClick,
}: {
  transfers: TransferRecord[];
  vendorPayments: VendorPaymentRecord[];
  onAddPaymentClick: () => void;
}) {
  type TransferSortKey = keyof TransferRecord;
  type VendorSortKey = "dueDate" | "vendor" | "service" | "amount" | "status" | "from";
  const TRANSFER_PAGE_SIZE = 6;
  const VENDOR_PAGE_SIZE = 5;
  const [search, setSearch] = useState("");
  const [sortState, setSortState] = useState<SortState<TransferSortKey>>({
    key: "date",
    direction: "desc",
  });
  const [page, setPage] = useState(1);
  const [fromFilter, setFromFilter] = useState("all");
  const [toFilter, setToFilter] = useState("all");
  const fromOptions = useMemo(
    () => ["all", ...new Set(transfers.map((transfer) => transfer.from))],
    [transfers],
  );
  const toOptions = useMemo(
    () => ["all", ...new Set(transfers.map((transfer) => transfer.to))],
    [transfers],
  );
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorStatusFilter, setVendorStatusFilter] = useState("all");
  const [vendorPage, setVendorPage] = useState(1);
  const [vendorSortState, setVendorSortState] = useState<SortState<VendorSortKey>>({
    key: "dueDate",
    direction: "asc",
  });
  const vendorStatusOptions = useMemo(
    () => ["all", ...new Set(vendorPayments.map((payment) => payment.status))],
    [vendorPayments],
  );

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();
    return transfers.filter((transfer) => {
      if (fromFilter !== "all" && transfer.from !== fromFilter) return false;
      if (toFilter !== "all" && transfer.to !== toFilter) return false;
      if (!term) return true;
      const dateLabel = formatMonthLabel(transfer.date).toLowerCase();
      const recordedLabel = formatDate(transfer.recordedOn).toLowerCase();
      return (
        dateLabel.includes(term) ||
        recordedLabel.includes(term) ||
        transfer.from.toLowerCase().includes(term) ||
        transfer.to.toLowerCase().includes(term)
      );
    });
  }, [search, fromFilter, toFilter, transfers]);

  const sorted = useMemo(() => {
    const data = [...filtered];
    data.sort((a, b) => {
      if (sortState.key === "amount") {
        return sortState.direction === "asc" ? a.amount - b.amount : b.amount - a.amount;
      }
      if (sortState.key === "date" || sortState.key === "recordedOn") {
        const aTime = new Date(a[sortState.key]).getTime();
        const bTime = new Date(b[sortState.key]).getTime();
        return sortState.direction === "asc" ? aTime - bTime : bTime - aTime;
      }
      const aVal = String(a[sortState.key] ?? "");
      const bVal = String(b[sortState.key] ?? "");
      return sortState.direction === "asc"
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    });
    return data;
  }, [filtered, sortState]);

  const vendorFiltered = useMemo(() => {
    const term = vendorSearch.toLowerCase().trim();
    return vendorPayments.filter((payment) => {
      if (vendorStatusFilter !== "all" && payment.status !== vendorStatusFilter) return false;
      if (!term) return true;
      return (
        payment.vendor.toLowerCase().includes(term) ||
        payment.service.toLowerCase().includes(term) ||
        payment.method.toLowerCase().includes(term) ||
        payment.reference.toLowerCase().includes(term) ||
        payment.from.toLowerCase().includes(term)
      );
    });
  }, [vendorSearch, vendorStatusFilter, vendorPayments]);

  const vendorSorted = useMemo(() => {
    const data = [...vendorFiltered];
    data.sort((a, b) => {
      const key = vendorSortState.key;
      if (key === "amount") {
        return vendorSortState.direction === "asc" ? a.amount - b.amount : b.amount - a.amount;
      }
      if (key === "dueDate") {
        const aTime = new Date(a.dueDate).getTime();
        const bTime = new Date(b.dueDate).getTime();
        return vendorSortState.direction === "asc" ? aTime - bTime : bTime - aTime;
      }
      return vendorSortState.direction === "asc"
        ? String(a[key]).localeCompare(String(b[key]))
        : String(b[key]).localeCompare(String(a[key]));
    });
    return data;
  }, [vendorFiltered, vendorSortState]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / TRANSFER_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * TRANSFER_PAGE_SIZE;
  const currentRows = sorted.slice(start, start + TRANSFER_PAGE_SIZE);
  const vendorTotalPages = Math.max(1, Math.ceil(vendorSorted.length / VENDOR_PAGE_SIZE));
  const vendorCurrentPage = Math.min(vendorPage, vendorTotalPages);
  const vendorStart = (vendorCurrentPage - 1) * VENDOR_PAGE_SIZE;
  const vendorRows = vendorSorted.slice(vendorStart, vendorStart + VENDOR_PAGE_SIZE);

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

  const handleVendorSort = (key: VendorSortKey) => {
    setVendorSortState((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
    setVendorPage(1);
  };

  const handleVendorSearch = (value: string) => {
    setVendorSearch(value);
    setVendorPage(1);
  };

  return (
    <div className="space-y-6">
      <GlassPanel variant="sunset" title="Payments Between Floors" subtitle="Keeps Final Balance sheet in sync">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
          <div className="flex flex-wrap gap-3">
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
          <button
            type="button"
            onClick={onAddPaymentClick}
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:border-white/60"
          >
            <Wallet2 className="h-4 w-4" /> + Payment
          </button>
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
        <div className="overflow-x-auto rounded-2xl border border-white/5">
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
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
              {currentRows.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-3 py-3 font-medium text-white">{formatMonthLabel(payment.date)}</td>
                  <td className="px-3 py-3">{payment.from}</td>
                  <td className="px-3 py-3">{payment.to}</td>
                  <td className="px-3 py-3 text-right">{formatINR(payment.amount)}</td>
                  <td className="px-3 py-3 text-xs text-slate-300">{formatDate(payment.recordedOn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
          <Info className="h-4 w-4" /> Auto-reminds every 30 days or when imbalance is &gt; ₹5,000.
        </div>
      </GlassPanel>

      <GlassPanel variant="graphite" title="Payments to Vendors" subtitle="Track AMC, cleaning and utility payouts">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
              <span className="uppercase tracking-[0.3em] text-[10px] text-slate-400">Status</span>
              <select
                className="bg-transparent text-white focus:outline-none"
                value={vendorStatusFilter}
                onChange={(event) => {
                  setVendorStatusFilter(event.target.value);
                  setVendorPage(1);
                }}
              >
                {vendorStatusOptions.map((option) => (
                  <option key={option} value={option}>
                    {option === "all" ? "All" : option}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            onClick={onAddPaymentClick}
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:border-white/60"
          >
            <Wallet2 className="h-4 w-4" /> + Payment
          </button>
        </div>
        <TableToolbar
          search={vendorSearch}
          onSearch={handleVendorSearch}
          page={vendorCurrentPage}
          totalPages={vendorTotalPages}
          onPrev={() => setVendorPage((prev) => Math.max(1, prev - 1))}
          onNext={() => setVendorPage((prev) => Math.min(vendorTotalPages, prev + 1))}
          placeholder="Search vendor, service, reference"
        />
        <div className="overflow-x-auto rounded-2xl border border-white/5">
            <table className="w-full min-w-[650px] text-left text-sm text-slate-200">
              <thead className="sticky top-0 bg-[color:var(--table-head-bg)] backdrop-blur">
                <tr className="text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2">
                    <SortableHeader
                      label="Due"
                      sortKey="dueDate"
                      sortState={vendorSortState}
                      onSort={(key) => handleVendorSort(key as VendorSortKey)}
                    />
                  </th>
                  <th className="px-3 py-2">
                    <SortableHeader
                      label="Vendor"
                      sortKey="vendor"
                      sortState={vendorSortState}
                      onSort={(key) => handleVendorSort(key as VendorSortKey)}
                    />
                  </th>
                  <th className="px-3 py-2">
                    <SortableHeader
                      label="From"
                      sortKey="from"
                      sortState={vendorSortState}
                      onSort={(key) => handleVendorSort(key as VendorSortKey)}
                    />
                  </th>
                  <th className="px-3 py-2">
                    <SortableHeader
                      label="Service"
                      sortKey="service"
                      sortState={vendorSortState}
                    onSort={(key) => handleVendorSort(key as VendorSortKey)}
                  />
                </th>
                <th className="px-3 py-2 text-right">
                  <SortableHeader
                    label="Amount"
                    sortKey="amount"
                    sortState={vendorSortState}
                    onSort={(key) => handleVendorSort(key as VendorSortKey)}
                  />
                </th>
                <th className="px-3 py-2">
                  <SortableHeader
                    label="Status"
                    sortKey="status"
                    sortState={vendorSortState}
                    onSort={(key) => handleVendorSort(key as VendorSortKey)}
                  />
                </th>
              </tr>
            </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                {vendorRows.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-3 py-3 font-medium text-white">{formatDate(payment.dueDate)}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-white">{payment.vendor}</p>
                      <p className="text-xs text-slate-400">
                        {payment.method} • {payment.reference}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-sm text-slate-200">{payment.from}</td>
                    <td className="px-3 py-3 text-sm">
                      <p>{payment.service}</p>
                      <p className="text-xs text-slate-400">Invoice {formatDate(payment.invoiceDate)}</p>
                    </td>
                  <td className="px-3 py-3 text-right text-white">{formatINR(payment.amount)}</td>
                  <td className="px-3 py-3">
                    <StatusBadge label={payment.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
          <Info className="h-4 w-4" /> Includes AMC, utilities and upkeep vendors with reminders 5 days before due.
        </div>
      </GlassPanel>
    </div>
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
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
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
              {project.due && <p>Due · {formatDate(project.due)}</p>}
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

type AddPaymentDialogProps = {
  floors: string[];
  vendors: string[];
  onClose: () => void;
  onSubmit: (payload: PaymentFormSubmission) => Promise<void> | void;
};

function AddPaymentDialog({ floors, vendors, onClose, onSubmit }: AddPaymentDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur">
      <div
        data-testid="payment-dialog"
        className="w-full max-w-2xl rounded-4xl border border-white/10 bg-slate-900/90 p-6 text-white shadow-2xl shadow-slate-900/50"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300">New payment</p>
            <p className="text-2xl font-semibold text-white">Record transfer</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-200"
          >
            Close
          </button>
        </div>
        <AddPaymentForm floors={floors} vendors={vendors} onSubmit={onSubmit} onSubmitted={onClose} />
      </div>
    </div>
  );
}

type EditProfileDialogProps = {
  profile: ResidentProfile;
  floors: string[];
  onClose: () => void;
  onSave: (profile: ResidentProfile) => void;
};

function EditProfileDialog({ profile, floors, onClose, onSave }: EditProfileDialogProps) {
  const [form, setForm] = useState({
    name: profile.name,
    floor: profile.floor,
    role: profile.role,
    contact: profile.contact,
  });

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSave({ ...profile, ...form });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/90 p-6 text-white shadow-2xl shadow-slate-900/50">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300">Profile</p>
            <p className="text-2xl font-semibold text-white">Edit resident</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-200"
          >
            Close
          </button>
        </div>
        <form className="space-y-3 text-sm" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Full name</span>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Role</span>
            <input
              type="text"
              name="role"
              value={form.role}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Contact</span>
            <input
              type="email"
              name="contact"
              value={form.contact}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Floor</span>
            <select
              name="floor"
              value={form.floor}
              onChange={handleChange}
              className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-white"
            >
              {floors.map((floor) => (
                <option key={floor} value={floor}>
                  {floor}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:border-white/60"
            >
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type AddPaymentFormProps = {
  floors: string[];
  vendors: string[];
  onSubmit: (payload: PaymentFormSubmission) => Promise<void> | void;
  onSubmitted: () => void;
};

function AddPaymentForm({ floors, vendors, onSubmit, onSubmitted }: AddPaymentFormProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState<"peer" | "vendor">("peer");
  const [peerData, setPeerData] = useState<PeerTransferFormData>({
    from: floors[0] ?? "",
    to: floors[1] ?? floors[0] ?? "",
    amount: "",
    date: today,
    reference: "",
  });
  const [vendorData, setVendorData] = useState<VendorPaymentFormData>({
    vendor: vendors[0] ?? "",
    service: "",
    amount: "",
    from: floors[0] ?? "",
    invoiceDate: today,
    dueDate: today,
    method: "UPI",
    reference: "",
    status: "DUE",
  });
  useEffect(() => {
    setPeerData((prev) => {
      if (!floors.length) return prev;
      const fallbackTo = floors[1] ?? floors[0];
      return {
        ...prev,
        from: floors.includes(prev.from) ? prev.from : floors[0],
        to: floors.includes(prev.to) ? prev.to : fallbackTo,
      };
    });
    setVendorData((prev) => {
      if (!floors.length) return prev;
      return { ...prev, from: floors.includes(prev.from) ? prev.from : floors[0] };
    });
  }, [floors]);
  useEffect(() => {
    setVendorData((prev) => {
      if (!vendors.length) return prev;
      return { ...prev, vendor: vendors.includes(prev.vendor) ? prev.vendor : vendors[0] };
    });
  }, [vendors]);

  const peerDisabled =
    floors.length < 1 ||
    !peerData.from ||
    !peerData.to ||
    peerData.from === peerData.to ||
    Number(peerData.amount) <= 0 ||
    !peerData.date;
  const vendorDisabled =
    floors.length < 1 ||
    vendors.length < 1 ||
    !vendorData.vendor ||
    !vendorData.service ||
    !vendorData.from ||
    Number(vendorData.amount) <= 0 ||
    !vendorData.invoiceDate ||
    !vendorData.dueDate;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "peer") {
      await onSubmit({
        kind: "peer",
        data: {
          ...peerData,
        },
      });
    } else {
      await onSubmit({
        kind: "vendor",
        data: {
          ...vendorData,
        },
      });
    }
    onSubmitted();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-sm text-white">
      <div className="flex gap-3">
        {[
          { id: "peer", label: "User → User" },
          { id: "vendor", label: "User → Vendor" },
        ].map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setMode(option.id as "peer" | "vendor")}
            className={`flex-1 rounded-2xl border px-4 py-3 font-semibold ${
              mode === option.id ? "border-white/60 bg-white/10" : "border-white/10 text-slate-300"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {mode === "peer" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">From</span>
            <select
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              value={peerData.from}
              onChange={(event) => setPeerData((prev) => ({ ...prev, from: event.target.value }))}
              required
            >
              <option value="" disabled>
                Select payer
              </option>
              {floors.map((floor) => (
                <option key={floor} value={floor}>
                  {floor}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">To</span>
            <select
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              value={peerData.to}
              onChange={(event) => setPeerData((prev) => ({ ...prev, to: event.target.value }))}
              required
            >
              <option value="" disabled>
                Select receiver
              </option>
              {floors.map((floor) => (
                <option key={floor} value={floor}>
                  {floor}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Amount</span>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="decimal"
              value={peerData.amount}
              onChange={(event) => setPeerData((prev) => ({ ...prev, amount: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Transfer date</span>
            <input
              type="date"
              value={peerData.date}
              onChange={(event) => setPeerData((prev) => ({ ...prev, date: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              required
            />
          </label>
          <label className="md:col-span-2 space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Reference / Notes</span>
            <input
              type="text"
              value={peerData.reference ?? ""}
              onChange={(event) => setPeerData((prev) => ({ ...prev, reference: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              placeholder="UPI/NEFT ref, spreadsheet link, etc."
            />
          </label>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">From</span>
            <select
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              value={vendorData.from}
              onChange={(event) => setVendorData((prev) => ({ ...prev, from: event.target.value }))}
              required
            >
              <option value="" disabled>
                Select payer
              </option>
              {floors.map((floor) => (
                <option key={floor} value={floor}>
                  {floor}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Vendor</span>
            <input
              type="text"
              value={vendorData.vendor}
              onChange={(event) => setVendorData((prev) => ({ ...prev, vendor: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Service</span>
            <input
              type="text"
              value={vendorData.service}
              onChange={(event) => setVendorData((prev) => ({ ...prev, service: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              placeholder="e.g. Lift AMC"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Amount</span>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="decimal"
              value={vendorData.amount}
              onChange={(event) => setVendorData((prev) => ({ ...prev, amount: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Payment method</span>
            <input
              type="text"
              value={vendorData.method}
              onChange={(event) => setVendorData((prev) => ({ ...prev, method: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              placeholder="UPI / NEFT / Card"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Invoice date</span>
            <input
              type="date"
              value={vendorData.invoiceDate}
              onChange={(event) => setVendorData((prev) => ({ ...prev, invoiceDate: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Due date</span>
            <input
              type="date"
              value={vendorData.dueDate}
              onChange={(event) => setVendorData((prev) => ({ ...prev, dueDate: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Reference</span>
            <input
              type="text"
              value={vendorData.reference}
              onChange={(event) => setVendorData((prev) => ({ ...prev, reference: event.target.value }))}
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              placeholder="Invoice # / UPI ref"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Status</span>
            <select
              className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              value={vendorData.status}
              onChange={(event) =>
                setVendorData((prev) => ({ ...prev, status: event.target.value as VendorPaymentRecord["status"] }))
              }
            >
              {["DUE", "SCHEDULED", "PAID"].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={mode === "peer" ? peerDisabled : vendorDisabled}
          className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-2 text-sm font-medium text-white hover:border-white/60 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Wallet2 className="h-4 w-4" /> Save payment
        </button>
      </div>
    </form>
  );
}

function ProjectDialog({
  onClose,
  onSubmit,
  onUploadAttachment,
  project,
}: {
  onClose: () => void;
  onSubmit: (project: ProjectFormValues) => void;
  onUploadAttachment: (file: File) => Promise<UploadedAttachment>;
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
  const [uploading, setUploading] = useState(false);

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
                step="1"
                inputMode="decimal"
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
                step="1"
                inputMode="decimal"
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
            <input
              type="file"
              onChange={handleAttachmentUpload}
              className="mt-2 rounded-2xl border border-dashed border-white/30 bg-white/5 px-3 py-2 text-white file:text-white"
            />
            {uploading && <span className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Uploading…</span>}
          </label>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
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
  floors,
  onAddCategory,
  onAddProject,
  onUploadAttachment,
  onSubmit,
  onSubmitted,
}: AddExpenseFormComponentProps) {
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    description: "",
    category: categories[0] ?? "Miscellaneous",
    amount: "",
    paidBy: floors[0] ?? "",
    notes: "",
    project: "",
  });
  const [customCategory, setCustomCategory] = useState("");
  const [customProject, setCustomProject] = useState("");
  const [attachment, setAttachment] = useState<UploadedAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    setForm((prev) => {
      if (!floors.length) return prev;
      return prev.paidBy && floors.includes(prev.paidBy) ? prev : { ...prev, paidBy: floors[0] };
    });
  }, [floors]);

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
      attachment: attachment ?? undefined,
    });

    setForm((prev) => ({
      ...prev,
      description: "",
      amount: "",
      paidBy: floors[0] ?? "",
      notes: "",
      project: "",
      category: categories[0] ?? "Miscellaneous",
    }));
    setCustomCategory("");
    setCustomProject("");
    setAttachment(null);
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
            {floors.map((floor) => (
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
            step="1"
            inputMode="decimal"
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
      <label className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-[0.3em] text-slate-300">Attachment</span>
        <input
          type="file"
          onChange={handleAttachmentChange}
          className="rounded-2xl border border-dashed border-white/30 bg-white/5 px-3 py-2 text-white file:text-white"
        />
        {uploading && <span className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Uploading…</span>}
        {!uploading && attachment && (
          <span className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Attached: {attachment.name}</span>
        )}
      </label>
      <button
        type="submit"
        disabled={uploading || !floors.length}
        className="inline-flex items-center justify-center rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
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
  const trendStyles = isCredit
    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-200"
    : "bg-rose-500/10 text-rose-600 dark:text-rose-200";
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

function buildLedgerSummaryData(expenses: ExpenseEntry[], floors: FloorBalance[]): LedgerSummaryRow[] {
  const shareTotals: Record<string, number> = {};

  expenses.forEach((expense) => {
    expense.allocations.forEach((allocation) => {
      shareTotals[allocation.floor] = (shareTotals[allocation.floor] ?? 0) + allocation.value;
    });
  });

  return floors.map((floor) => ({
    id: floor.id,
    floor: floor.floor,
    totalShare: shareTotals[floor.floor] ?? 0,
    balance: floor.balance,
  }));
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
