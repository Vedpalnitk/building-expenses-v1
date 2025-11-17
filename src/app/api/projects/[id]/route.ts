import { NextResponse } from "next/server";
import { Prisma, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const formatDue = (date?: Date | null) => {
  if (!date) return undefined;
  return date.toISOString().slice(0, 10);
};

const mapProject = (project: Awaited<ReturnType<typeof prisma.project.findUnique>>) => {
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

export async function PUT(
  request: Request,
  {
    params,
  }: {
    params: { id: string };
  },
) {
  try {
    const body = await request.json();
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Missing project id" }, { status: 400 });
    }
    const project = await prisma.project.update({
      where: { id },
      data: {
        name: body.name,
        category: body.category,
        status: (body.status ?? "PLANNING") as ProjectStatus,
        estimate: body.estimate ? new Prisma.Decimal(Number(body.estimate).toFixed(2)) : null,
        allocated: body.allocated ? new Prisma.Decimal(Number(body.allocated).toFixed(2)) : null,
        dueDate: body.due ? new Date(body.due) : null,
        attachments: body.attachments ?? [],
      },
    });
    return NextResponse.json({ project: mapProject(project) });
  } catch (error) {
    console.error("Failed to update project", error);
    return NextResponse.json({ error: "Unable to update project" }, { status: 500 });
  }
}
