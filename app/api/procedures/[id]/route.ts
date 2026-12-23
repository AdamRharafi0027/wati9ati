import { NextResponse } from "next/server";
import { ProcedureApiError, fetchProcedureDetails, isValidProcedureId } from "../../../lib/procedures-api";

export async function GET(_request: Request, context: RouteContext<"/api/procedures/[id]">) {
  const { id } = await context.params;
  if (!isValidProcedureId(id)) {
    return NextResponse.json({ error: "معرّف الإجراء غير صالح." }, { status: 400 });
  }

  try {
    return NextResponse.json(await fetchProcedureDetails(id));
  } catch (error) {
    if (error instanceof ProcedureApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(`Could not load Idarati procedure ${id}.`, error);
    return NextResponse.json(
      { error: "خدمة تفاصيل الإجراءات غير متاحة حالياً. يرجى المحاولة لاحقاً." },
      { status: 502 },
    );
  }
}
