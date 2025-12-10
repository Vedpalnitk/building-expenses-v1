import { NextResponse } from "next/server";
import { Prisma, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPrimaryHouseId } from "@/lib/house";

const formatDue = (date?: Date | null) => {
  if (!date) return undefined;
  return date.toISOString().slice(0, 10);
};

const mapProject = (project: Awaited<ReturnType<typeof prisma.project.findFirst>>) => {
  if (!project) return null;
  return {
    id: project.id,
    name: project.name,
    category: project.category,
    status: project.status,
    estimate: Number(project.estimate ?? 0),
    allocated: Number(project.allocated ?? 0),
    due: formatDue(project.dueDate),
    attachments: project.attachments ?? [],
  };
};

export async function GET() {
  try {
    const projects = await prisma.project.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ projects: projects.map((project) => mapProject(project)) });
  } catch (error) {
    console.error("Failed to load projects", error);
    return NextResponse.json({ error: "Unable to load projects" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.category) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const houseId = await getPrimaryHouseId();
    const project = await prisma.project.create({
      data: {
        houseId,
        name: body.name,
        category: body.category,
        status: (body.status ?? "PLANNING") as ProjectStatus,
        estimate: body.estimate ? new Prisma.Decimal(Number(body.estimate).toFixed(2)) : null,
        allocated: body.allocated ? new Prisma.Decimal(Number(body.allocated).toFixed(2)) : null,
        dueDate: body.due ? new Date(body.due) : null,
        attachments: body.attachments ?? [],
        notes: null,
      },
    });
    return NextResponse.json({ project: mapProject(project) });
  } catch (error) {
    console.error("Failed to save project", error);
    return NextResponse.json({ error: "Unable to save project" }, { status: 500 });
  }
}
