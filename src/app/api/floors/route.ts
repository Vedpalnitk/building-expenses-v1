import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const toFloorBalance = (floor: { id: string; label: string; balanceSnapshots: { balance: Prisma.Decimal; recordedAt: Date; note: string | null }[] }) => {
  const latest = floor.balanceSnapshots[0];
  return {
    id: floor.id,
    floor: floor.label,
    balance: latest ? Number(latest.balance) : 0,
    updated: latest ? latest.recordedAt.toISOString() : new Date().toISOString(),
    note: latest?.note ?? undefined,
  };
};

export async function GET() {
  try {
    const floors = await prisma.floor.findMany({
      include: {
        balanceSnapshots: {
          orderBy: { recordedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { label: "asc" },
    });
    return NextResponse.json({ floors: floors.map((floor) => toFloorBalance(floor)) });
  } catch (error) {
    console.error("Failed to load floors", error);
    return NextResponse.json({ error: "Unable to load floors" }, { status: 500 });
  }
}
