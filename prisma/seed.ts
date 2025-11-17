import {
  PrismaClient,
  Prisma,
  ExpenseType,
  ShareStrategy,
  Role,
  ProjectStatus,
  VendorPaymentStatus,
} from "../src/generated/prisma/client";
import { floorBalances, expenseRecords, projectItems, transfers, vendorPayments } from "../src/data/mock";
import { defaultResidents } from "../src/data/residents";

const prisma = new PrismaClient();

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

const categorySeeds: Array<{
  name: string;
  type: ExpenseType;
  description: string;
}> = [
  {
    name: "Maintenance Pool",
    type: ExpenseType.MAINTENANCE,
    description: "Recurring housekeeping, retainers, and civic dues.",
  },
  {
    name: "Security & Ops",
    type: ExpenseType.MAINTENANCE,
    description: "Watchman salaries, CCTV storage, and access control.",
  },
  {
    name: "Lift & AMC",
    type: ExpenseType.REPAIR,
    description: "Lift upkeep, AMC visits, modernization tasks.",
  },
  {
    name: "Water Systems",
    type: ExpenseType.UTILITY,
    description: "Tank cleaning, sensors, plumbing, and consumables.",
  },
  {
    name: "Capital Upgrades",
    type: ExpenseType.CAPITAL,
    description: "Solar, automation, and other long-term improvements.",
  },
];

const categoryRules = [
  { test: /watchman|security|ops|guard/i, category: "Security & Ops" },
  { test: /lift|elevator|amc/i, category: "Lift & AMC" },
  { test: /water|tank|plumb|hydro/i, category: "Water Systems" },
  { test: /solar|upgrade|sensor|cctv|automation|modernization|energy/i, category: "Capital Upgrades" },
];

const toDecimal = (value: number) => new Prisma.Decimal(value.toFixed(2));

const parseMonthLabel = (label: string) => {
  const [rawMonth, rawYear] = label.split("-");
  const month = monthLookup[rawMonth.trim().toLowerCase()];
  const year = parseInt(rawYear, 10) + 2000;
  return new Date(Date.UTC(year, month ?? 0, 1));
};

const parseDisplayDate = (value: string) => {
  const segments = value.trim().split(/\s+/);
  const day = parseInt(segments[0], 10) || 1;
  const month = segments[1] ? monthLookup[segments[1].slice(0, 3).toLowerCase()] : 0;
  const year = parseInt(segments[2], 10) || new Date().getUTCFullYear();
  return new Date(Date.UTC(year, month ?? 0, day));
};

const parseDueLabel = (label?: string) => {
  if (!label) return null;
  const [rawMonth, rawYear] = label.split(" ");
  const month = monthLookup[rawMonth.trim().slice(0, 3).toLowerCase()];
  const year = parseInt(rawYear, 10);
  if (Number.isNaN(year)) return null;
  return new Date(Date.UTC(year, month ?? 0, 1));
};

const pickCategoryName = (description: string) => {
  for (const rule of categoryRules) {
    if (rule.test.test(description)) {
      return rule.category;
    }
  }
  return "Maintenance Pool";
};

const normalizeAttachmentKey = (value?: string | null) => {
  if (!value) return null;
  return value.startsWith("/") ? value : `/${value}`;
};

const resetDatabase = async () => {
  await prisma.$transaction([
    prisma.expenseShare.deleteMany(),
    prisma.ledgerEntry.deleteMany(),
    prisma.vendorPayment.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.floorBalanceSnapshot.deleteMany(),
    prisma.project.deleteMany(),
    prisma.userFloor.deleteMany(),
    prisma.user.deleteMany(),
    prisma.resident.deleteMany(),
    prisma.floor.deleteMany(),
    prisma.expenseCategory.deleteMany(),
    prisma.house.deleteMany(),
  ]);
};

const seedHouse = () =>
  prisma.house.create({
    data: {
      name: "B-175 Residency",
      address: "B-175 Residency, Indiranagar, Bengaluru",
      description: "Historical import from the building spreadsheets.",
    },
  });

const seedFloors = async (houseId: string) => {
  const floorMap = new Map<string, string>();
  for (const [index, floor] of floorBalances.entries()) {
    const record = await prisma.floor.create({
      data: {
        houseId,
        label: floor.floor,
        occupants: floor.note ?? null,
        shareWeight: toDecimal(25),
        meterNumber: `MTR-${index + 1}`,
        archived: false,
      },
    });
    floorMap.set(record.label, record.id);
    await prisma.floorBalanceSnapshot.create({
      data: {
        floorId: record.id,
        balance: toDecimal(floor.balance),
        note: floor.note,
        recordedAt: parseDisplayDate(floor.updated),
      },
    });
  }
  return floorMap;
};

const seedCategories = async (houseId: string) => {
  const lookup = new Map<string, string>();
  for (const category of categorySeeds) {
    const record = await prisma.expenseCategory.create({
      data: {
        houseId,
        name: category.name,
        description: category.description,
        type: category.type,
        defaultStrategy: ShareStrategy.EQUAL,
      },
    });
    lookup.set(record.name.toLowerCase(), record.id);
  }
  return lookup;
};

const ensureCategory = async (
  name: string,
  houseId: string,
  lookup: Map<string, string>,
  type: ExpenseType = ExpenseType.MAINTENANCE,
) => {
  const key = name.trim().toLowerCase();
  if (lookup.has(key)) return lookup.get(key)!;
  const record = await prisma.expenseCategory.create({
    data: {
      houseId,
      name,
      description: `${name} (auto-created during seed)`,
      type,
      defaultStrategy: ShareStrategy.CUSTOM,
    },
  });
  lookup.set(key, record.id);
  return record.id;
};

const seedResidents = async (houseId: string, floorMap: Map<string, string>) => {
  for (const resident of defaultResidents) {
    const floorId = floorMap.get(resident.floor);
    if (!floorId) continue;
    await prisma.resident.create({
      data: {
        houseId,
        floorId,
        name: resident.name,
        role: resident.role,
        contact: resident.contact,
        avatarUrl: resident.avatarUrl,
      },
    });
  }
};

const seedUsers = async (houseId: string, floorMap: Map<string, string>) => {
  for (const resident of defaultResidents) {
    const floorId = floorMap.get(resident.floor);
    if (!floorId) continue;
    const user = await prisma.user.create({
      data: {
        name: resident.name,
        email: resident.contact,
        avatarUrl: resident.avatarUrl,
        role: Role.RESIDENT,
        houseId,
      },
    });
    await prisma.userFloor.create({
      data: {
        userId: user.id,
        floorId,
        role: Role.RESIDENT,
      },
    });
  }
};

const seedProjects = async (houseId: string) => {
  const projectMap = new Map<string, string>();
  for (const project of projectItems) {
    const record = await prisma.project.create({
      data: {
        houseId,
        name: project.name,
        category: project.category,
        status: project.status as ProjectStatus,
        estimate: toDecimal(project.estimate),
        allocated: toDecimal(project.allocated),
        dueDate: parseDueLabel(project.due),
        attachments: project.attachments.map((attachment) => normalizeAttachmentKey(attachment) ?? attachment),
        notes: project.status === "COMPLETE" ? "Project delivered" : null,
      },
    });
    projectMap.set(project.name, record.id);
  }
  return projectMap;
};

const seedExpenses = async (
  houseId: string,
  floorMap: Map<string, string>,
  categoryLookup: Map<string, string>,
) => {
  for (const record of expenseRecords) {
    const categoryName = pickCategoryName(record.description);
    const categoryId = await ensureCategory(categoryName, houseId, categoryLookup, ExpenseType.MAINTENANCE);
    const totalAmount = record.electricity + record.maid + record.misc;
    const paidByFloorId = record.allocations[0]?.floor ? floorMap.get(record.allocations[0].floor) : undefined;

    const attachmentKey = normalizeAttachmentKey(record.sheetRef);
    const expense = await prisma.expense.create({
      data: {
        houseId,
        categoryId,
        paidByFloorId,
        date: parseMonthLabel(record.month),
        description: record.description,
        amount: toDecimal(totalAmount),
        type: ExpenseType.MAINTENANCE,
        shareStrategy: ShareStrategy.CUSTOM,
        sharePayload: record.allocations,
        notes: "Imported from ledger spreadsheet",
        attachmentKeys: attachmentKey ? [attachmentKey] : [],
      },
    });

    for (const allocation of record.allocations) {
      const floorId = floorMap.get(allocation.floor);
      if (!floorId) continue;
      await prisma.expenseShare.create({
        data: {
          expenseId: expense.id,
          floorId,
          amount: toDecimal(allocation.value),
          note: "Spreadsheet allocation",
        },
      });
    }

    await prisma.ledgerEntry.create({
      data: {
        houseId,
        expenseId: expense.id,
        date: parseMonthLabel(record.month),
        description: record.description,
        category: categoryName,
        paidBy: record.allocations[0]?.floor ?? null,
        amount: toDecimal(totalAmount),
        sharedAmong: record.allocations.map((allocation) => allocation.floor).join(", "),
        splitType: ShareStrategy.CUSTOM,
        notes: "Ledger snapshot entry",
      },
    });
  }
};

const seedVendorPayments = async (houseId: string, floorMap: Map<string, string>) => {
  for (const vendor of vendorPayments) {
    const floorId = floorMap.get(vendor.from);
    if (!floorId) continue;
    await prisma.vendorPayment.create({
      data: {
        houseId,
        floorId,
        vendor: vendor.vendor,
        service: vendor.service,
        amount: toDecimal(vendor.amount),
        status: vendor.status as VendorPaymentStatus,
        method: vendor.method,
        reference: vendor.reference,
        invoiceDate: new Date(vendor.invoiceDate),
        dueDate: vendor.dueDate ? new Date(vendor.dueDate) : null,
      },
    });
  }
};

const seedTransfers = async (houseId: string, floorMap: Map<string, string>) => {
  for (const transfer of transfers) {
    const fromFloorId = floorMap.get(transfer.from);
    const toFloorId = floorMap.get(transfer.to);
    if (!fromFloorId || !toFloorId) continue;
    await prisma.payment.create({
      data: {
        houseId,
        fromFloorId,
        toFloorId,
        date: parseMonthLabel(transfer.date),
        recordedOn: transfer.recordedOn ? parseDisplayDate(transfer.recordedOn) : new Date(),
        amount: toDecimal(transfer.amount),
        note: `Peer transfer for ${transfer.date}`,
        reference: transfer.reference ?? null,
      },
    });
  }
};

const seed = async () => {
  console.log("Resetting database...");
  await resetDatabase();

  console.log("Seeding core entities...");
  const house = await seedHouse();
  const floorMap = await seedFloors(house.id);
  const categoryLookup = await seedCategories(house.id);
  await seedResidents(house.id, floorMap);
  await seedUsers(house.id, floorMap);
  await seedProjects(house.id);

  console.log("Seeding financial records...");
  await seedExpenses(house.id, floorMap, categoryLookup);
  await seedVendorPayments(house.id, floorMap);
  await seedTransfers(house.id, floorMap);

  console.log("Seed complete.");
};

seed()
  .catch((error) => {
    console.error("Failed to seed database", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
