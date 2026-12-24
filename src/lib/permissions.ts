export const PERMISSIONS = [
  "dashboard.view",
  "customers.view",
  "customers.create",
  "customers.update",
  "customers.archive",
  "billing.view",
  "billing.generate",
  "billing.adjust",
  "payments.view",
  "payments.create",
  "payments.reverse",
  "due.view",
  "reports.view",
  "reports.export",
  "users.view",
  "users.manage",
  "roles.view",
  "roles.manage",
  "settings.manage",
  "audit.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_DEFINITIONS: {
  slug: string;
  name: string;
  nameBn: string;
  description: string;
  permissions: Permission[];
}[] = [
  {
    slug: "super_admin",
    name: "Super Admin",
    nameBn: "সুপার অ্যাডমিন",
    description: "Full access to every module, roles, settings and audit logs",
    permissions: [...PERMISSIONS],
  },
  {
    slug: "admin",
    name: "Admin / Manager",
    nameBn: "অ্যাডমিন / ম্যানেজার",
    description: "Manage customers, billing, collection, staff and reports",
    permissions: PERMISSIONS.filter((p) => !["roles.manage", "audit.view"].includes(p)),
  },
  {
    slug: "collector",
    name: "Collector",
    nameBn: "কালেক্টর",
    description: "Look up customers, record payments and handle due follow-up",
    permissions: ["dashboard.view", "customers.view", "payments.view", "payments.create", "due.view"],
  },
  {
    slug: "support",
    name: "Support Staff",
    nameBn: "সাপোর্ট স্টাফ",
    description: "View and update customer details and follow-up notes",
    permissions: ["dashboard.view", "customers.view", "customers.update", "due.view"],
  },
  {
    slug: "accountant",
    name: "Accountant",
    nameBn: "হিসাবরক্ষক",
    description: "Read-only billing, payments and financial reports with export",
    permissions: [
      "dashboard.view",
      "customers.view",
      "billing.view",
      "payments.view",
      "due.view",
      "reports.view",
      "reports.export",
    ],
  },
];

export function collectPermissions(roles: { permissions: string[] }[]): Set<Permission> {
  const set = new Set<Permission>();
  for (const role of roles) {
    for (const p of role.permissions || []) {
      if ((PERMISSIONS as readonly string[]).includes(p)) set.add(p as Permission);
    }
  }
  return set;
}
