import { NextResponse } from "next/server";
import { ProcedureApiError, fetchProcedureDurations, isValidProcedureId } from "../../../../lib/procedures-api";

export async function GET(_request: Request, context: RouteContext<"/api/procedures/[id]/durations">) {
  const { id } = await context.params;
  if (!isValidProcedureId(id)) {
    return NextResponse.json({ error: "معرّف الإجراء غير صالح." }, { status: 400 });
  }

  try {
    return NextResponse.json(await fetchProcedureDurations(id));
  } catch (error) {
    if (error instanceof ProcedureApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(`Could not load Idarati procedure durations for ${id}.`, error);
    return NextResponse.json(
      { error: "خدمة آجال الإجراءات غير متاحة حالياً. يرجى المحاولة لاحقاً." },
      { status: 502 },
    );
  }
}
