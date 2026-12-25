export type ProjectReader = {
  project: {
    findMany(args: {
      where: { namespace: { in: string[] } };
      select: { id: true; namespace: true; organizationId: true };
    }): Promise<{ id: string; namespace: string; organizationId: string }[]>;
  };
};

export function repoOwner<T extends { namespace: string }>(
  repo: string,
  projects: readonly T[]
): T | null {
  let owner: T | null = null;
  for (const project of projects) {
    if (!repo.startsWith(`${project.namespace}-`)) continue;
    if (!owner || project.namespace.length > owner.namespace.length) owner = project;
  }
  return owner;
}

function namespaceCandidates(repo: string): string[] {
  const candidates: string[] = [];
  for (let i = repo.indexOf('-'); i !== -1; i = repo.indexOf('-', i + 1)) {
    candidates.push(repo.slice(0, i));
  }
  return candidates;
}

export async function repoOwners(
  db: ProjectReader,
  repos: string[]
): Promise<Map<string, { id: string; namespace: string; organizationId: string }>> {
  const unique = [...new Set(repos)];
  const candidates = [...new Set(unique.flatMap(namespaceCandidates))];
  const owners = new Map<string, { id: string; namespace: string; organizationId: string }>();
  if (candidates.length === 0) return owners;
  const projects = await db.project.findMany({
    where: { namespace: { in: candidates } },
    select: { id: true, namespace: true, organizationId: true }
  });
  for (const repo of unique) {
    const owner = repoOwner(repo, projects);
    if (owner) owners.set(repo, owner);
  }
  return owners;
}

export async function reposWithinOrg(
  db: ProjectReader,
  organizationId: string,
  repos: string[]
): Promise<string[]> {
  const owners = await repoOwners(db, repos);
  return repos.filter((repo) => {
    const owner = owners.get(repo);
    return !owner || owner.organizationId === organizationId;
  });
}
