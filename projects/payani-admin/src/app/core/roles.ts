/** Admin roles issued by Identity Service (the JWT "role" claim). */
export const Roles = {
  SuperAdmin: 'SuperAdmin',
  Operations: 'Operations',
  Finance: 'Finance',
  Support: 'Support',
} as const;

export type AdminRole = (typeof Roles)[keyof typeof Roles];

export const AllAdminRoles: readonly AdminRole[] = [
  Roles.SuperAdmin,
  Roles.Operations,
  Roles.Finance,
  Roles.Support,
];

/** Same groups as the backend policies (PayaniPolicies). */
export const Can = {
  /** Read fleet, network and trips. */
  review: [Roles.SuperAdmin, Roles.Operations, Roles.Support] as readonly AdminRole[],
  /** Approve owners, edit stops and routes, cancel trips. */
  operate: [Roles.SuperAdmin, Roles.Operations] as readonly AdminRole[],
  /** Change prices, fees and refund policies. */
  price: [Roles.SuperAdmin, Roles.Finance] as readonly AdminRole[],
  /** Payment settings, commission, refund retries, cash collected. */
  finance: [Roles.SuperAdmin, Roles.Finance] as readonly AdminRole[],
  /** Any admin. */
  admin: AllAdminRoles,
  /** Give or take admin roles, read the audit log. */
  superAdmin: [Roles.SuperAdmin] as readonly AdminRole[],
};
