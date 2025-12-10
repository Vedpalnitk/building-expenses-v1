import { NextResponse } from "next/server";
import { Prisma, ExpenseType, ShareStrategy } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPrimaryHouseId } from "@/lib/house";

const toAttachment = (value: string) => {
  const normalized = value.startsWith("http") || value.startsWith("/") ? value : `/${value}`;
  const name = normalized.split("/").pop() ?? normalized;
  return {
    key: normalized,
    url: normalized,
    name,
    size: 0,
  };
};

const mapExpense = (expense: Awaited<ReturnType<typeof prisma.expense.findFirst>>) => {
  if (!expense) return null;
  return {
    id: expense.id,
    date: expense.date.toISOString(),
    description: expense.description,
    category: expense.category?.name ?? "Miscellaneous",
    amount: Number(expense.amount),
    paidBy: expense.paidByFloor?.label ?? "Common Pool",
    notes: expense.notes ?? undefined,
    project: expense.project?.name ?? undefined,
    attachment: expense.attachmentKeys[0] ? toAttachment(expense.attachmentKeys[0]) : undefined,
    allocations: expense.shares.map((share) => ({
      floor: share.floor.label,
      value: Number(share.amount),
    })),
  };
};

const mapLedgerEntry = (entry: Awaited<ReturnType<typeof prisma.ledgerEntry.findFirst>>) => {
  if (!entry) return null;
  return {
    id: entry.id,
    dateLabel: entry.date.toISOString(),
    dateValue: entry.date.toISOString(),
    description: entry.description,
    category: entry.category,
    paidBy: entry.paidBy ?? "Common Pool",
    amount: Number(entry.amount),
    sharedAmong: entry.sharedAmong ?? "Common Pool",
    splitType: entry.splitType,
    eachShare: entry.eachShare ? Number(entry.eachShare) : null,
    notes: entry.notes ?? undefined,
  };
};

export async function GET() {
  try {
    const expenses = await prisma.expense.findMany({
      orderBy: { date: "desc" },
      include: {
        category: true,
        paidByFloor: true,
        project: true,
        shares: {
          include: { floor: true },
        },
      },
    });
    const categories = await prisma.expenseCategory.findMany({
      orderBy: { name: "asc" },
      select: { name: true },
    });
    return NextResponse.json({
      expenses: expenses.map((expense) => mapExpense(expense)),
      categories: categories.map((category) => category.name),
    });
  } catch (error) {
    console.error("Failed to load expenses", error);
    return NextResponse.json({ error: "Unable to load expenses" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const amount = Number(body.amount);
    if (!body.date || !body.description || !body.category || !body.paidBy || Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const houseId = await getPrimaryHouseId();
    const floors = await prisma.floor.findMany({ where: { houseId }, select: { id: true, label: true } });
    if (floors.length === 0) {
      return NextResponse.json({ error: "No floors configured" }, { status: 400 });
    }
    const paidByFloor = floors.find((floor) => floor.label === body.paidBy);
    let category = await prisma.expenseCategory.findFirst({ where: { houseId, name: body.category } });
    if (!category) {
      category = await prisma.expenseCategory.create({
        data: {
          houseId,
          name: body.category,
          description: `${body.category} (created via API)`,
          type: ExpenseType.MAINTENANCE,
          defaultStrategy: ShareStrategy.EQUAL,
        },
      });
    }
    let projectId: string | undefined;
    if (body.project) {
      const project = await prisma.project.findFirst({
        where: { houseId, name: body.project },
      });
      if (project) {
        projectId = project.id;
      }
    }
    const attachmentKey = body.attachment?.url && typeof body.attachment.url === "string" ? body.attachment.url : undefined;
    const expense = await prisma.expense.create({
      data: {
        houseId,
        categoryId: category.id,
        paidByFloorId: paidByFloor?.id,
        date: new Date(body.date),
        description: body.description,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        type: ExpenseType.MAINTENANCE,
        shareStrategy: ShareStrategy.EQUAL,
        sharePayload: null,
        notes: body.notes ?? null,
        attachmentKeys: attachmentKey ? [attachmentKey] : [],
        projectId,
      },
    });
    const equalShare = amount / floors.length;
    await prisma.$transaction([
      prisma.expenseShare.createMany({
        data: floors.map((floor) => ({
          expenseId: expense.id,
          floorId: floor.id,
          amount: new Prisma.Decimal(equalShare.toFixed(2)),
        })),
      }),
      prisma.ledgerEntry.create({
        data: {
          houseId,
          expenseId: expense.id,
          date: new Date(body.date),
          description: body.description,
          category: category.name,
          paidBy: body.paidBy,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          sharedAmong: floors.length ? floors.map((floor) => floor.label).join(", ") : "Common pool",
          splitType: ShareStrategy.EQUAL,
          eachShare: new Prisma.Decimal(equalShare.toFixed(2)),
          notes: body.notes ?? null,
        },
      }),
    ]);
    const fullExpense = await prisma.expense.findUnique({
      where: { id: expense.id },
      include: {
        category: true,
        paidByFloor: true,
        project: true,
        shares: { include: { floor: true } },
      },
    });
    const ledgerEntry = await prisma.ledgerEntry.findFirst({
      where: { expenseId: expense.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ expense: mapExpense(fullExpense), ledgerEntry: mapLedgerEntry(ledgerEntry) });
  } catch (error) {
    console.error("Failed to create expense", error);
    return NextResponse.json({ error: "Unable to create expense" }, { status: 500 });
  }
}
