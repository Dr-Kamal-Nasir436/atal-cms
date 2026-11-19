// lib/schemas/employeeSchema.ts
import { z } from "zod";

export const EmployeeRoleEnum = [
  "staff",
  "nurse",
  "receptionist",
  "pharmacist",
  "lab_technician",
  "radiologist",
  "admission",
  "doctor",
] as const;

export const FinanceEmployeeSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phone: z.string().min(10, "Phone number must be at least 10 digits").max(15),
  role: z.enum(EmployeeRoleEnum),
  department: z.string().optional(),
  designation: z.string().optional(),
  joiningDate: z.string().optional(),
  availability: z
    .object({
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      breakStart: z.string().optional(),
      breakEnd: z.string().optional(),
    })
    .optional(),
});

export type FinanceEmployeeInput = z.infer<typeof FinanceEmployeeSchema>;