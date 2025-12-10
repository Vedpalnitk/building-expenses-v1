import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { defaultResidents } from "@/data/residents";

const toClient = (resident: { id: string; name: string; role: string; contact: string; avatarUrl: string | null; floor: { label: string } }) => ({
  id: resident.id,
  name: resident.name,
  floor: resident.floor.label,
  role: resident.role,
  contact: resident.contact,
  avatarUrl: resident.avatarUrl ?? undefined,
});

const ensureSeededResidents = async () => {
  const house = await prisma.house.findFirst({ select: { id: true } });
  if (!house) return;
  const floors = await prisma.floor.findMany({ where: { houseId: house.id }, select: { id: true, label: true } });
  if (floors.length === 0) return;
  const floorMap = new Map(floors.map((floor) => [floor.label, floor.id]));
  const data = defaultResidents
    .map((seed) => {
      const floorId = floorMap.get(seed.floor);
      if (!floorId) return null;
      return {
        houseId: house.id,
        floorId,
        name: seed.name,
        role: seed.role,
        contact: seed.contact,
        avatarUrl: seed.avatarUrl,
      };
    })
    .filter((entry): entry is { houseId: string; floorId: string; name: string; role: string; contact: string; avatarUrl?: string } => Boolean(entry));
  if (data.length === 0) return;
  await prisma.resident.createMany({ data, skipDuplicates: true });
};

export async function GET() {
  try {
    let residents = await prisma.resident.findMany({ include: { floor: true }, orderBy: { name: "asc" } });
    if (residents.length === 0) {
      await ensureSeededResidents();
      residents = await prisma.resident.findMany({ include: { floor: true }, orderBy: { name: "asc" } });
    }
    return NextResponse.json({ residents: residents.map(toClient) });
  } catch (error) {
    console.error("Failed to fetch residents", error);
    return NextResponse.json({ error: "Unable to fetch residents" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, name, role, contact, floor } = body as {
      id?: string;
      name?: string;
      role?: string;
      contact?: string;
      floor?: string;
    };
    if (!id || !name || !role || !contact || !floor) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const existing = await prisma.resident.findUnique({ where: { id }, select: { houseId: true } });
    if (!existing) {
      return NextResponse.json({ error: "Resident not found" }, { status: 404 });
    }

    const nextFloor = await prisma.floor.findFirst({
      where: { label: floor, houseId: existing.houseId },
      select: { id: true, label: true },
    });
    if (!nextFloor) {
      return NextResponse.json({ error: `Unknown floor ${floor}` }, { status: 400 });
    }

    const resident = await prisma.resident.update({
      where: { id },
      data: {
        name,
        role,
        contact,
        floorId: nextFloor.id,
      },
      include: { floor: true },
    });
    return NextResponse.json({ resident: toClient(resident) });
  } catch (error) {
    console.error("Failed to update resident", error);
    return NextResponse.json({ error: "Unable to update resident" }, { status: 500 });
  }
}
