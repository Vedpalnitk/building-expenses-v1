// Values manually transcribed from docs/expenses-*.jpeg screenshots so
// the portal mirrors the historical spreadsheet without retyping inside the UI.

export type FloorBalance = {
  id: string;
  floor: string;
  balance: number;
  updated: string;
  note?: string;
};

export type ExpenseRecord = {
  id: string;
  month: string;
  electricity: number;
  maid: number;
  misc: number;
  description: string;
  allocations: { floor: string; value: number }[];
  sheetRef: string;
};

export type TransferRecord = {
  id: string;
  date: string;
  from: string;
  to: string;
  amount: number;
  recordedOn: string;
  reference?: string;
};

export type VendorPaymentRecord = {
  id: string;
  vendor: string;
  service: string;
  amount: number;
  from: string;
  invoiceDate: string;
  dueDate: string;
  status: "PAID" | "DUE" | "SCHEDULED";
  method: string;
  reference: string;
};

export type ProjectItem = {
  id: string;
  name: string;
  category: string;
  status: "PLANNING" | "IN_PROGRESS" | "COMPLETE";
  estimate: number;
  allocated: number;
  due?: string;
  attachments: string[];
};

export const floorBalances: FloorBalance[] = [
  {
    id: "f1",
    floor: "Floor-1",
    balance: 11674.25,
    updated: "03 Nov 2025",
    note: "Receivable",
  },
  {
    id: "f2",
    floor: "Floor-2",
    balance: -40709.92,
    updated: "03 Nov 2025",
  },
  {
    id: "f3",
    floor: "Floor-3",
    balance: -13672.92,
    updated: "03 Nov 2025",
  },
  {
    id: "f4",
    floor: "Floor-4",
    balance: -22984.92,
    updated: "03 Nov 2025",
  },
];

export const expenseRecords: ExpenseRecord[] = [
  {
    id: "jul-24",
    month: "Jul-24",
    electricity: 0,
    maid: 2500,
    misc: 9125.5,
    description: "Watchman salary, society cleaning, lift service",
    allocations: [
      { floor: "Floor-1", value: 10895 },
      { floor: "Floor-2", value: 10245 },
      { floor: "Floor-3", value: 10245 },
      { floor: "Floor-4", value: 10365 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
  {
    id: "aug-24",
    month: "Aug-24",
    electricity: 0,
    maid: 2500,
    misc: 837.18,
    description: "Water tank cleaning, watchman advance",
    allocations: [
      { floor: "Floor-1", value: 11275 },
      { floor: "Floor-2", value: 10505 },
      { floor: "Floor-3", value: 10505 },
      { floor: "Floor-4", value: 10505 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
  {
    id: "sep-24",
    month: "Sep-24",
    electricity: 0,
    maid: 2500,
    misc: 10605.9,
    description: "Watchman salary, balcony grills, AMC",
    allocations: [
      { floor: "Floor-1", value: 12875 },
      { floor: "Floor-2", value: 12425 },
      { floor: "Floor-3", value: 12185 },
      { floor: "Floor-4", value: 12605 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
  {
    id: "oct-24",
    month: "Oct-24",
    electricity: 0,
    maid: 2500,
    misc: 11463.25,
    description: "Overhead tank sensors, plumber, LED upgrades",
    allocations: [
      { floor: "Floor-1", value: 12675 },
      { floor: "Floor-2", value: 12255 },
      { floor: "Floor-3", value: 11955 },
      { floor: "Floor-4", value: 12355 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
  {
    id: "nov-24",
    month: "Nov-24",
    electricity: 0,
    maid: 2500,
    misc: 11640.08,
    description: "Lift AMC, CCTV upgrades, water motor",
    allocations: [
      { floor: "Floor-1", value: 13610 },
      { floor: "Floor-2", value: 13265 },
      { floor: "Floor-3", value: 12985 },
      { floor: "Floor-4", value: 13365 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
  {
    id: "dec-24",
    month: "Dec-24",
    electricity: 0,
    maid: 2500,
    misc: 10596.5,
    description: "Solar cleaning, lobby repaint",
    allocations: [
      { floor: "Floor-1", value: 11850 },
      { floor: "Floor-2", value: 11410 },
      { floor: "Floor-3", value: 11145 },
      { floor: "Floor-4", value: 11525 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
  {
    id: "jan-25",
    month: "Jan-25",
    electricity: 450,
    maid: 2500,
    misc: 9800,
    description: "Generator service, lobby fixtures",
    allocations: [
      { floor: "Floor-1", value: 12325 },
      { floor: "Floor-2", value: 11875 },
      { floor: "Floor-3", value: 11625 },
      { floor: "Floor-4", value: 12025 },
    ],
    sheetRef: "docs/expenses-1.jpeg",
  },
];

export const transfers: TransferRecord[] = [
  { id: "p1", date: "Jul-24", from: "Floor-1", to: "Floor-2", amount: 2000, recordedOn: "02 Jul 2024" },
  { id: "p2", date: "Aug-24", from: "Floor-1", to: "Floor-2", amount: 3000, recordedOn: "03 Aug 2024" },
  { id: "p3", date: "Sep-24", from: "Floor-1", to: "Floor-2", amount: 3200, recordedOn: "03 Sep 2024" },
  { id: "p4", date: "Oct-24", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Oct 2024" },
  { id: "p5", date: "Nov-24", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Nov 2024" },
  { id: "p6", date: "Dec-24", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Dec 2024" },
  { id: "p7", date: "Jan-25", from: "Floor-1", to: "Floor-2", amount: 3600, recordedOn: "03 Jan 2025" },
  { id: "p8", date: "Feb-25", from: "Floor-1", to: "Floor-2", amount: 3600, recordedOn: "03 Feb 2025" },
  { id: "p9", date: "Mar-25", from: "Floor-1", to: "Floor-2", amount: 3600, recordedOn: "03 Mar 2025" },
  { id: "p10", date: "Apr-25", from: "Floor-1", to: "Floor-2", amount: 3700, recordedOn: "03 Apr 2025" },
  { id: "p11", date: "May-25", from: "Floor-1", to: "Floor-2", amount: 3700, recordedOn: "03 May 2025" },
  { id: "p12", date: "Jun-25", from: "Floor-1", to: "Floor-2", amount: 3700, recordedOn: "03 Jun 2025" },
  { id: "p13", date: "Jul-25", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Jul 2025" },
  { id: "p14", date: "Aug-25", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Aug 2025" },
  { id: "p15", date: "Sep-25", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Sep 2025" },
  { id: "p16", date: "Oct-25", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Oct 2025" },
  { id: "p17", date: "Nov-25", from: "Floor-1", to: "Floor-2", amount: 3500, recordedOn: "03 Nov 2025" },
];

export const vendorPayments: VendorPaymentRecord[] = [
  {
    id: "vendor-1",
    vendor: "Crystal Clean Services",
    service: "Common area cleaning",
    amount: 18500,
    from: "Floor-1",
    invoiceDate: "2025-10-28",
    dueDate: "2025-11-05",
    status: "PAID",
    method: "UPI",
    reference: "UPI-CCS-1125",
  },
  {
    id: "vendor-2",
    vendor: "LiftCare AMC",
    service: "Lift maintenance contract",
    amount: 32600,
    from: "Floor-2",
    invoiceDate: "2025-10-15",
    dueDate: "2025-11-15",
    status: "DUE",
    method: "Bank transfer",
    reference: "NEFT-LC-2231",
  },
  {
    id: "vendor-3",
    vendor: "Aquaflow Systems",
    service: "Hydro tank sensors",
    amount: 14250,
    from: "Floor-3",
    invoiceDate: "2025-11-01",
    dueDate: "2025-11-12",
    status: "SCHEDULED",
    method: "UPI",
    reference: "UPI-AFS-4578",
  },
  {
    id: "vendor-4",
    vendor: "SkyWatch Security",
    service: "CCTV storage + maintenance",
    amount: 9800,
    from: "Floor-1",
    invoiceDate: "2025-10-20",
    dueDate: "2025-11-03",
    status: "PAID",
    method: "Credit card",
    reference: "POS-SW-7781",
  },
  {
    id: "vendor-5",
    vendor: "GreenTouch Landscaping",
    service: "Garden upkeep & consumables",
    amount: 12600,
    from: "Floor-2",
    invoiceDate: "2025-10-30",
    dueDate: "2025-11-10",
    status: "DUE",
    method: "UPI",
    reference: "UPI-GTL-8894",
  },
  {
    id: "vendor-6",
    vendor: "BlueNova Energy",
    service: "Solar cleaning quarterly",
    amount: 15400,
    from: "Floor-4",
    invoiceDate: "2025-09-28",
    dueDate: "2025-10-05",
    status: "PAID",
    method: "Bank transfer",
    reference: "NEFT-BN-9915",
  },
];

export const projectItems: ProjectItem[] = [
  {
    id: "proj-1",
    name: "Basement waterproofing",
    category: "Structural",
    status: "IN_PROGRESS",
    estimate: 48000,
    allocated: 32000,
    due: "Dec 2025",
    attachments: ["docs/expenses-1.jpeg"],
  },
  {
    id: "proj-2",
    name: "Lobby lighting automation",
    category: "Ambience",
    status: "PLANNING",
    estimate: 28000,
    allocated: 15000,
    due: "Jan 2026",
    attachments: ["docs/expenses-1.jpeg"],
  },
  {
    id: "proj-3",
    name: "Lift modernization",
    category: "Infrastructure",
    status: "PLANNING",
    estimate: 125000,
    allocated: 30000,
    attachments: ["docs/expenses-3.jpeg"],
  },
  {
    id: "proj-4",
    name: "CCTV upgrade",
    category: "Security",
    status: "COMPLETE",
    estimate: 32000,
    allocated: 32000,
    attachments: ["docs/expenses-2.jpeg"],
  },
];
