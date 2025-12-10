import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPrimaryHouseId } from "@/lib/house";

const mapPayment = (payment: Awaited<ReturnType<typeof prisma.payment.findFirst>>) => {
  if (!payment) return null;
  return {
    id: payment.id,
    date: payment.date.toISOString(),
    recordedOn: payment.recordedOn.toISOString(),
    from: payment.fromFloor.label,
    to: payment.toFloor.label,
    amount: Number(payment.amount),
    reference: payment.reference ?? undefined,
    note: payment.note ?? undefined,
  };
};

export async function GET() {
  try {
    const transfers = await prisma.payment.findMany({
      orderBy: { recordedOn: "desc" },
      include: {
        fromFloor: true,
        toFloor: true,
      },
    });
    return NextResponse.json({ transfers: transfers.map((payment) => mapPayment(payment)) });
  } catch (error) {
    console.error("Failed to load payments", error);
    return NextResponse.json({ error: "Unable to load payments" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const amount = Number(body.amount);
    if (!body.from || !body.to || !body.date || Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const houseId = await getPrimaryHouseId();
    const [fromFloor, toFloor] = await Promise.all([
      prisma.floor.findFirst({ where: { houseId, label: body.from }, select: { id: true } }),
      prisma.floor.findFirst({ where: { houseId, label: body.to }, select: { id: true } }),
    ]);
    if (!fromFloor || !toFloor) {
      return NextResponse.json({ error: "Unknown floor" }, { status: 400 });
    }
    const payment = await prisma.payment.create({
      data: {
        houseId,
        fromFloorId: fromFloor.id,
        toFloorId: toFloor.id,
        date: new Date(body.date),
        recordedOn: body.recordedOn ? new Date(body.recordedOn) : new Date(),
        amount,
        note: body.note ?? null,
        reference: body.reference ?? null,
      },
    });
    const fullPayment = await prisma.payment.findUnique({
      where: { id: payment.id },
      include: {
        fromFloor: true,
        toFloor: true,
      },
    });
    return NextResponse.json({ transfer: mapPayment(fullPayment) });
  } catch (error) {
    console.error("Failed to record payment", error);
    const message = error instanceof Error ? error.message : "Unable to record payment";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
