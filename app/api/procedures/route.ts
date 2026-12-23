import { connection, NextResponse } from "next/server";
import type { ProcedureDirectoryPayload } from "../../data/procedure-types";
import { getProcedureDirectory } from "../../lib/procedure-directory";

export async function GET() {
  await connection();
  try {
    const procedures = await getProcedureDirectory();
    const payload: ProcedureDirectoryPayload = {
      procedures,
    };
    return NextResponse.json(payload);
  } catch (error) {
    console.error("Could not load the Idarati procedure directory.", error);
    return NextResponse.json(
      { error: "دليل الإجراءات غير متاح حالياً. يرجى المحاولة لاحقاً." },
      { status: 502 },
    );
  }
}
