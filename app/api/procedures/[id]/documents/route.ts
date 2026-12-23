import { NextResponse } from "next/server";
import { ProcedureApiError, fetchProcedureDocuments, isValidProcedureId } from "../../../../lib/procedures-api";

export async function GET(_request: Request, context: RouteContext<"/api/procedures/[id]/documents">) {
  const { id } = await context.params;
  if (!isValidProcedureId(id)) {
    return NextResponse.json({ error: "معرّف الإجراء غير صالح." }, { status: 400 });
  }

  try {
    return NextResponse.json(await fetchProcedureDocuments(id));
  } catch (error) {
    if (error instanceof ProcedureApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(`Could not load Idarati documents for procedure ${id}.`, error);
    return NextResponse.json(
      { error: "خدمة وثائق الإجراءات غير متاحة حالياً. يرجى المحاولة لاحقاً." },
      { status: 502 },
    );
  }
}
