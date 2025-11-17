import { prisma } from "./prisma";

const DEFAULT_HOUSE = {
  name: "B-175 Residency",
  address: "B-175 Residency, Indiranagar, Bengaluru",
  description: "Auto-created house",
};

export async function getPrimaryHouseId() {
  const existing = await prisma.house.findFirst({ select: { id: true } });
  if (existing) return existing.id;
  const created = await prisma.house.create({ data: DEFAULT_HOUSE });
  return created.id;
}
