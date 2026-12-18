import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 400 });
  }

  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());

  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const text = buf.toString("utf-8").replace(/^\uFEFF/, "");
    const rows = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) =>
        l.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ""))
      );
    return NextResponse.json({ rows });
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  const ws = wb.worksheets[0];
  if (!ws) {
    return NextResponse.json({ rows: [] });
  }

  const rows: string[][] = [];
  ws.eachRow((row) => {
    const vals = (row.values as any[])
      .slice(1)
      .map((v) => (v == null ? "" : typeof v === "object" && v.text ? String(v.text) : String(v)).trim());
    if (vals.some(Boolean)) rows.push(vals);
  });

  return NextResponse.json({ rows });
}
