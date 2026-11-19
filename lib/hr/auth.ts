// lib/hr/auth.ts
// Authorization for HR / payroll / expenses.
import { authenticateRequest, AuthResult } from "@/lib/auth";

export const HR_ROLES = ["admin", "finance_manager"];
export const HR_WRITE_ROLES = ["admin", "finance_manager"];

export interface HrAuthResult {
  success: boolean;
  auth?: AuthResult;
  error?: string;
  status?: number;
}

export async function requireHR(req: Request, write = false): Promise<HrAuthResult> {
  const auth = await authenticateRequest(req);
  if (!auth.success || !auth.userRole) {
    return { success: false, error: auth.error || "Unauthorized", status: 401 };
  }
  const allowed = write ? HR_WRITE_ROLES : HR_ROLES;
  if (!allowed.includes(auth.userRole)) {
    return {
      success: false,
      error: "Forbidden. HR/Finance permission required.",
      status: 403,
    };
  }
  return { success: true, auth };
}