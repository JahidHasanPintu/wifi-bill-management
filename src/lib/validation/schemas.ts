import { z } from "zod";
import { normalizeBangladeshPhone } from "@/lib/utils/phone";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(20),
  alternatePhone: z.string().trim().max(20).optional().default(""),
  wifiId: z.string().trim().min(2).max(30),
  areaId: z.string().min(1),
  packageId: z.string().optional().nullable(),
  monthlyCharge: z.coerce.number().min(0).max(1000000),
  address: z.string().trim().min(3).max(400),
  connectionDate: z.string().optional(),
  dueDay: z.coerce.number().int().min(1).max(28).optional().default(10),
  status: z.enum(["active", "suspended", "disconnected", "pending"]).optional().default("active"),
  assignedCollectorId: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const paymentSchema = z.object({
  customerId: z.string().min(1),
  amount: z.coerce.number().positive().max(10000000),
  method: z.enum(["cash", "bkash", "nagad", "rocket", "bank", "other"]).default("cash"),
  reference: z.string().trim().max(120).optional().default(""),
  paidAt: z.string().optional(),
  note: z.string().trim().max(500).optional().default(""),
  billId: z.string().optional().nullable(),
});

export const generateBillsSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  dueDay: z.coerce.number().int().min(1).max(28).optional(),
});

export const userSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().max(20).optional().default(""),
  password: z.string().min(6).optional(),
  roleIds: z.array(z.string()).min(1),
  isActive: z.boolean().optional().default(true),
});

export function parseBangladeshPhoneOrThrow(input: string): string {
  const normalized = normalizeBangladeshPhone(input);
  if (!normalized) throw new Error("Invalid Bangladesh mobile number");
  return normalized;
}
