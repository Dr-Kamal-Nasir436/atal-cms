// lib/lab/inventory-auth.ts
// Shared authorization for the Laboratory Inventory subsystem.
// Reuses the existing authenticateRequest (supports Bearer header + cookie).
// Roles that may operate the lab inventory. The core system has
// "lab_technician" and "admin"; we also honour a few forward-compatible roles
// so a future RBAC upgrade does not require code changes.
import { authenticateRequest, AuthResult } from "@/lib/auth";

export const LAB_INVENTORY_ROLES = [
  "lab_technician",
  "lab_manager",
  "lab_admin",
  "lab_inventory_officer",
  "lab_purchasing_officer",
  "lab_accountant",
  "admin",
];

export const LAB_INVENTORY_WRITE_ROLES = [
  "lab_technician",
  "lab_manager",
  "lab_admin",
  "lab_inventory_officer",
  "admin",
];

export const LAB_PURCHASING_ROLES = [
  "lab_purchasing_officer",
  "lab_manager",
  "lab_admin",
  "admin",
];

export interface LabAuthResult {
  success: boolean;
  auth?: AuthResult;
  error?: string;
  status?: number;
}

export async function requireLabInventory(
  req: Request,
  write = false,
): Promise<LabAuthResult> {
  const auth = await authenticateRequest(req);
  if (!auth.success || !auth.userRole) {
    return { success: false, error: auth.error || "Unauthorized", status: 401 };
  }
  const allowed = write ? LAB_INVENTORY_WRITE_ROLES : LAB_INVENTORY_ROLES;
  if (!allowed.includes(auth.userRole)) {
    return {
      success: false,
      error: "Forbidden. You do not have lab inventory permission.",
      status: 403,
    };
  }
  return { success: true, auth };
}

export async function requireLabPurchasing(
  req: Request,
): Promise<LabAuthResult> {
  const auth = await authenticateRequest(req);
  if (!auth.success || !auth.userRole) {
    return { success: false, error: auth.error || "Unauthorized", status: 401 };
  }
  if (!LAB_PURCHASING_ROLES.includes(auth.userRole)) {
    return {
      success: false,
      error: "Forbidden. Purchasing permission required.",
      status: 403,
    };
  }
  return { success: true, auth };
}