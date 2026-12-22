import type { OrganizationRole } from '@prisma/client';

export const ORG_PERMISSIONS = [
  'org.view',
  'org.projects.create',
  'org.manage',
  'org.roles.manage',
  'org.members.access.read',
  'org.members.disable',
  'org.audit.read',
  'org.sso.read'
] as const;
export type OrgPermission = (typeof ORG_PERMISSIONS)[number];

export const PROJECT_PERMISSIONS = [
  'project.view',
  'project.app.open',
  'project.app.stop',
  'project.logs.read',
  'project.security.read',
  'project.security.scan',
  'project.edit',
  'project.env.reveal',
  'project.members.manage',
  'project.delete'
] as const;
export type ProjectPermission = (typeof PROJECT_PERMISSIONS)[number];

export type ProjectRoleName = 'admin' | 'member' | 'viewer';

export const EXTRA_ROLES = ['security_manager'] as const;
export type ExtraRole = (typeof EXTRA_ROLES)[number];

export const EXTRA_ROLE_LABELS: Record<ExtraRole, string> = {
  security_manager: 'Security manager'
};

interface OrgRoleGrant {
  org: readonly OrgPermission[];
  everyProject: readonly ProjectPermission[];
}

const without = <T>(all: readonly T[], ...excluded: T[]): T[] =>
  all.filter((permission) => !excluded.includes(permission));

const ORG_ROLE_GRANTS: Record<OrganizationRole, OrgRoleGrant> = {
  owner: { org: ORG_PERMISSIONS, everyProject: PROJECT_PERMISSIONS },
  admin: { org: without(ORG_PERMISSIONS, 'org.roles.manage'), everyProject: PROJECT_PERMISSIONS },
  member: { org: ['org.view', 'org.projects.create'], everyProject: [] },
  guest: { org: ['org.view'], everyProject: [] }
};

const EXTRA_ROLE_GRANTS: Record<ExtraRole, OrgRoleGrant> = {
  security_manager: {
    org: ['org.members.access.read', 'org.members.disable', 'org.audit.read', 'org.sso.read'],
    everyProject: [
      'project.view',
      'project.app.stop',
      'project.logs.read',
      'project.security.read',
      'project.security.scan'
    ]
  }
};

const PROJECT_ROLE_GRANTS: Record<ProjectRoleName, readonly ProjectPermission[]> = {
  admin: without(PROJECT_PERMISSIONS, 'project.env.reveal'),
  member: without(
    PROJECT_PERMISSIONS,
    'project.env.reveal',
    'project.members.manage',
    'project.delete'
  ),
  viewer: ['project.view', 'project.app.open']
};

export function isExtraRole(role: unknown): role is ExtraRole {
  return typeof role === 'string' && (EXTRA_ROLES as readonly string[]).includes(role);
}

export function effectiveExtraRoles(
  orgRole: OrganizationRole,
  assigned: readonly { role: string }[] | undefined
): ExtraRole[] {
  if (orgRole === 'guest') return [];
  return EXTRA_ROLES.filter((role) => assigned?.some((row) => row.role === role));
}

export function orgRoleWrite(role: OrganizationRole) {
  return role === 'member' ? { role } : { role, extraRoles: { deleteMany: {} } };
}

export function orgPermissions(
  orgRole: OrganizationRole,
  extraRoles: readonly ExtraRole[]
): ReadonlySet<OrgPermission> {
  return new Set([
    ...ORG_ROLE_GRANTS[orgRole].org,
    ...extraRoles.flatMap((role) => EXTRA_ROLE_GRANTS[role].org)
  ]);
}

export function everyProjectPermissions(
  orgRole: OrganizationRole,
  extraRoles: readonly ExtraRole[]
): ReadonlySet<ProjectPermission> {
  return new Set([
    ...ORG_ROLE_GRANTS[orgRole].everyProject,
    ...extraRoles.flatMap((role) => EXTRA_ROLE_GRANTS[role].everyProject)
  ]);
}

export function projectRoleOrViewer(name: string): ProjectRoleName {
  return name === 'admin' || name === 'member' ? name : 'viewer';
}

export function projectRolePermissions(name: string): readonly ProjectPermission[] {
  return PROJECT_ROLE_GRANTS[projectRoleOrViewer(name)];
}
