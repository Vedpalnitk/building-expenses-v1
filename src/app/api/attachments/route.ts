import { NextResponse } from "next/server";
import { saveAttachmentFile } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const stored = await saveAttachmentFile(buffer, file.name, file.type);
    return NextResponse.json({ attachment: stored });
  } catch (error) {
    console.error("Failed to store attachment", error);
    return NextResponse.json({ error: "Failed to store attachment" }, { status: 500 });
  }
}
