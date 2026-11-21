// app/api/laboratory/templates/import/route.ts
// Trigger the laboratory catalog import from the UI (admin only).
// Returns the full import report (imported / matched / updated / skipped / failed).

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { importCatalog } from "@/lib/lab/catalog-import";
import { authenticateRequest, hasRequiredRole } from "@/lib/auth";

const DEFAULT_SOURCE =
  "/Users/macbookk/Downloads/laboratory-templates-249-priced-tests-and-325-master-catalog.json";

export async function POST(request: NextRequest) {
  try {
    await dbConnect();

    const auth = await authenticateRequest(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: auth.status || 401 },
      );
    }

    // Only authorized administrators may run the catalog import
    if (!hasRequiredRole(auth.userRole, ["admin"])) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden. Only administrators can import the laboratory catalog.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      file?: string;
      tenantId?: string;
      dryRun?: boolean;
    };

    const report = await importCatalog({
      jsonPath: body.file || DEFAULT_SOURCE,
      actorId: auth.userId,
      tenantId: body.tenantId || "default",
      dryRun: !!body.dryRun,
    });

    return NextResponse.json({
      success: true,
      message: "Laboratory catalog import completed",
      report,
    });
  } catch (reportOrError: any) {
    const report = reportOrError?.runId ? reportOrError : null;
    return NextResponse.json(
      {
        success: false,
        error: report
          ? `Import failed. Rolled back: ${report.rolledBack}. See report.`
          : reportOrError?.message || "Import failed",
        report,
      },
      { status: 500 },
    );
  }
}
