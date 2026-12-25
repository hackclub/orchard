import { freshId } from '../ids.ts';
import type { MockContext } from '../plugin.ts';
import { notFound, reply, type Router } from '../router.ts';
import { ingress } from '../serialize.ts';

export function resourceMoveRoutes(r: Router, { store }: MockContext) {
	function envOf(projectId: string, envId?: string | null) {
		const envs = store.state.environments.filter((e) => e.projectId === projectId);
		return (
			(envId ? envs.find((e) => e.id === envId) : null) ??
			envs.find((e) => e.isDefault) ??
			envs[0] ??
			null
		);
	}

	r.get('/deployments/:id/move/preview', ({ params, query }) => {
		const dep = store.deployment(params.id);
		if (!dep) return notFound('Deployment not found');
		const srcProj = store.project(dep.projectId)!;
		const destProj = store.project(query.get('destinationProjectId') ?? '');
		if (!destProj || destProj.organizationId !== srcProj.organizationId) {
			return notFound('Destination project not found');
		}
		const srcEnv = envOf(srcProj.id, dep.environmentId);
		const destEnv = envOf(destProj.id, query.get('destinationEnvironmentId'));
		if (!destEnv) return notFound('Destination environment not found');
		if (dep.projectId === destProj.id && dep.environmentId === destEnv.id) {
			return reply(400, { message: 'This app is already in that project and environment' });
		}

		const proposedName = (query.get('name') ?? '').trim() || dep.name;
		const blockers: string[] = [];
		const warnings: { code: string; title: string; detail: string }[] = [];

		if (dep.buildStatus === 'building') {
			blockers.push('A build is currently running. Wait for it to finish or cancel it first.');
		}
		const pvcs = dep.volumes.filter((v) => v.type === 'pvc');
		if (pvcs.length > 0) {
			blockers.push(
				`This app has ${pvcs.length === 1 ? 'a persistent volume' : `${pvcs.length} persistent volumes`}, which Kubernetes ties to its current namespace. Back up the data and detach ${pvcs.length === 1 ? 'it' : 'them'} before moving.`
			);
		}
		const clash = store.state.deployments.some(
			(d) => d.id !== dep.id && d.environmentId === destEnv.id && d.name === proposedName
		);
		if (clash) {
			blockers.push(`An app named "${proposedName}" already exists in ${destProj.name}.`);
		}

		if (!dep.stopped) {
			warnings.push({
				code: 'brief_restart',
				title: 'Brief restart during move',
				detail: `Pods will start in ${destProj.name}'s namespace before the old pods are removed.`
			});
		}

		const secretCount = dep.envVars.filter((v) => v.secret).length;
		const items: { kind: string; label: string; detail?: string }[] = [];
		if (dep.githubRepo) {
			items.push({
				kind: 'build_source',
				label: `GitHub ${dep.githubRepo}`,
				detail: dep.githubBranch ? `branch ${dep.githubBranch}` : undefined
			});
		} else {
			items.push({ kind: 'image', label: dep.image });
		}
		if (dep.envVars.length > 0) {
			items.push({
				kind: 'env',
				label: `${dep.envVars.length} environment ${dep.envVars.length === 1 ? 'variable' : 'variables'}`,
				detail:
					secretCount > 0
						? `includes ${secretCount} ${secretCount === 1 ? 'secret' : 'secrets'}`
						: undefined
			});
		}
		items.push({
			kind: 'resources',
			label: `${dep.cpuRequestMilli}m CPU, ${Math.round(dep.memoryRequestBytes / (1024 * 1024))}Mi memory`,
			detail: dep.stopped
				? 'stopped (0 replicas)'
				: `${dep.replicas} ${dep.replicas === 1 ? 'replica' : 'replicas'}`
		});
		if (dep.autoDeployEnabled) {
			items.push({
				kind: 'auto_deploy',
				label: 'Auto-deploy',
				detail: dep.githubBranch ?? undefined
			});
		}
		for (const ing of ingress(dep)) {
			items.push({
				kind: 'domain',
				label: ing.host,
				detail: 'TLS, zero-downtime'
			});
		}

		return {
			resource: { id: dep.id, name: dep.displayName ?? dep.name, type: 'deployment' },
			sourceProject: { id: srcProj.id, name: srcProj.name, slug: srcProj.slug },
			sourceEnvironment: srcEnv
				? { id: srcEnv.id, name: srcEnv.name, slug: srcEnv.slug, namespace: srcEnv.namespace }
				: null,
			destinationProject: { id: destProj.id, name: destProj.name, slug: destProj.slug },
			destinationEnvironment: {
				id: destEnv.id,
				name: destEnv.name,
				slug: destEnv.slug,
				namespace: destEnv.namespace
			},
			proposedName,
			nameCollision: clash,
			blockers,
			warnings,
			items
		};
	});

	r.post('/deployments/:id/move', ({ params, body }) => {
		const dep = store.deployment(params.id);
		if (!dep) return notFound('Deployment not found');
		const srcProj = store.project(dep.projectId)!;
		const destProj = store.project(String(body?.destinationProjectId ?? ''));
		if (!destProj || destProj.organizationId !== srcProj.organizationId) {
			return notFound('Destination project not found');
		}
		const destEnv = envOf(destProj.id, body?.destinationEnvironmentId);
		if (!destEnv) return notFound('Destination environment not found');
		const oldProjectId = dep.projectId;
		dep.projectId = destProj.id;
		dep.environmentId = destEnv.id;
		if (typeof body?.name === 'string' && body.name.trim()) {
			dep.name = body.name.trim();
		}
		dep.updatedAt = new Date().toISOString();
		store.emit('deployment.changed', dep.id, destProj.id);
		store.emit('project.changed', destProj.id, destProj.id);
		if (oldProjectId !== destProj.id) {
			store.emit('project.changed', oldProjectId, oldProjectId);
		}
		return {
			id: dep.id,
			name: dep.name,
			projectId: destProj.id,
			projectSlug: destProj.slug,
			environmentId: destEnv.id,
			namespace: destEnv.namespace,
			copiedRegistryCredentials: []
		};
	});

	r.get('/databases/:id/move/preview', ({ params, query }) => {
		const db = store.database(params.id);
		if (!db) return notFound('Database not found');
		const srcProj = store.project(db.projectId)!;
		const destProj = store.project(query.get('destinationProjectId') ?? '');
		if (!destProj || destProj.organizationId !== srcProj.organizationId) {
			return notFound('Destination project not found');
		}
		const srcEnv = envOf(srcProj.id, db.environmentId);
		const destEnv = envOf(destProj.id, query.get('destinationEnvironmentId'));
		if (!destEnv) return notFound('Destination environment not found');
		if (db.projectId === destProj.id && db.environmentId === destEnv.id) {
			return reply(400, { message: 'This database is already in that project and environment' });
		}
		const proposedName = (query.get('name') ?? '').trim() || db.name;
		const blockers: string[] = [];
		const clash = store.state.databases.some(
			(other) =>
				other.id !== db.id && other.environmentId === destEnv.id && other.name === proposedName
		);
		if (clash) {
			blockers.push(`A database named "${proposedName}" already exists in ${destProj.name}.`);
		}
		return {
			resource: { id: db.id, name: db.name, type: 'database' },
			sourceProject: { id: srcProj.id, name: srcProj.name, slug: srcProj.slug },
			sourceEnvironment: srcEnv
				? { id: srcEnv.id, name: srcEnv.name, slug: srcEnv.slug, namespace: srcEnv.namespace }
				: null,
			destinationProject: { id: destProj.id, name: destProj.name, slug: destProj.slug },
			destinationEnvironment: {
				id: destEnv.id,
				name: destEnv.name,
				slug: destEnv.slug,
				namespace: destEnv.namespace
			},
			proposedName,
			nameCollision: clash,
			blockers,
			warnings: [
				{
					code: 'cnpg_clone_cutover',
					title: 'Cloned into a new Postgres cluster',
					detail: `Orchard will copy the data into ${destProj.name}'s namespace, cut over once ready, and remove the old cluster.`
				}
			],
			items: [
				{
					kind: 'database',
					label: `Postgres ${db.version ?? '17'} (${db.mode})`,
					detail: `${db.storageSize ?? '10Gi'} storage, ${db.instances ?? 1} instance${(db.instances ?? 1) === 1 ? '' : 's'}`
				}
			]
		};
	});

	r.post('/databases/:id/move', ({ params, body }) => {
		const db = store.database(params.id);
		if (!db) return notFound('Database not found');
		const srcProj = store.project(db.projectId)!;
		const destProj = store.project(String(body?.destinationProjectId ?? ''));
		if (!destProj || destProj.organizationId !== srcProj.organizationId) {
			return notFound('Destination project not found');
		}
		const destEnv = envOf(destProj.id, body?.destinationEnvironmentId);
		if (!destEnv) return notFound('Destination environment not found');
		const oldProjectId = db.projectId;
		db.projectId = destProj.id;
		db.environmentId = destEnv.id;
		if (typeof body?.name === 'string' && body.name.trim()) db.name = body.name.trim();
		store.emit('database.changed', db.id, destProj.id);
		store.emit('project.changed', destProj.id, destProj.id);
		if (oldProjectId !== destProj.id) store.emit('project.changed', oldProjectId, oldProjectId);
		return {
			id: freshId(),
			kind: 'move',
			status: 'succeeded',
			phase: 'done',
			databaseId: db.id,
			result: {
				fromProjectId: oldProjectId,
				toProjectId: destProj.id,
				databaseId: db.id,
				name: db.name,
				host: `${db.name}-rw.${destEnv.namespace}.svc.cluster.local`,
				updatedDeployments: [],
				staleDeployments: []
			}
		};
	});

	r.get('/jobs/:id/move/preview', ({ params, query }) => {
		const job = store.state.jobs.find((j) => j.id === params.id);
		if (!job) return notFound('Job not found');
		const srcProj = store.project(job.projectId)!;
		const destProj = store.project(query.get('destinationProjectId') ?? '');
		if (!destProj || destProj.organizationId !== srcProj.organizationId) {
			return notFound('Destination project not found');
		}
		const destEnv = envOf(destProj.id);
		if (!destEnv) return notFound('Destination environment not found');
		const proposedName = (query.get('name') ?? '').trim() || job.name;
		return {
			resource: { id: job.id, name: job.name, type: 'job' },
			sourceProject: { id: srcProj.id, name: srcProj.name, slug: srcProj.slug },
			sourceEnvironment: null,
			destinationProject: { id: destProj.id, name: destProj.name, slug: destProj.slug },
			destinationEnvironment: {
				id: destEnv.id,
				name: destEnv.name,
				slug: destEnv.slug,
				namespace: destEnv.namespace
			},
			proposedName,
			nameCollision: false,
			blockers: [],
			warnings: [],
			items: [
				{ kind: 'steps', label: `${job.steps.length} steps` },
				...(job.scheduleCron ? [{ kind: 'schedule', label: `Schedule ${job.scheduleCron}` }] : [])
			]
		};
	});

	r.post('/jobs/:id/move', ({ params, body }) => {
		const job = store.state.jobs.find((j) => j.id === params.id);
		if (!job) return notFound('Job not found');
		const destProj = store.project(String(body?.destinationProjectId ?? ''));
		if (!destProj) return notFound('Destination project not found');
		job.projectId = destProj.id;
		if (typeof body?.name === 'string' && body.name.trim()) job.name = body.name.trim();
		store.emit('job.changed', job.id, destProj.id);
		return {
			id: job.id,
			name: job.name,
			projectId: destProj.id,
			projectSlug: destProj.slug
		};
	});

	r.get('/ingresses/:id/move/preview', ({ params, query }) => {
		const all = store.state.deployments.flatMap((d) => ingress(d).map((ing) => ({ dep: d, ing })));
		const match = all.find((x) => x.ing.id === params.id);
		if (!match) return notFound('Domain not found');
		const destDep = store.deployment(query.get('destinationDeploymentId') ?? '');
		if (!destDep) return notFound('Destination deployment not found');
		const srcProj = store.project(match.dep.projectId)!;
		const destProj = store.project(destDep.projectId)!;
		const destEnv = envOf(destProj.id, destDep.environmentId)!;
		return {
			resource: { id: match.ing.id, name: match.ing.host, type: 'ingress' },
			sourceProject: { id: srcProj.id, name: srcProj.name, slug: srcProj.slug },
			sourceEnvironment: null,
			destinationProject: { id: destProj.id, name: destProj.name, slug: destProj.slug },
			destinationEnvironment: {
				id: destEnv.id,
				name: destEnv.name,
				slug: destEnv.slug,
				namespace: destEnv.namespace
			},
			destinationDeployment: {
				id: destDep.id,
				name: destDep.displayName ?? destDep.name,
				serviceId: `svc-${destDep.id}`,
				serviceName: destDep.name,
				servicePort: destDep.port
			},
			proposedName: match.ing.host,
			nameCollision: false,
			blockers: [],
			warnings: [],
			items: [
				{
					kind: 'domain',
					label: match.ing.host,
					detail: `routes to ${destDep.displayName ?? destDep.name} (${destDep.name}:${destDep.port})`
				},
				{
					kind: 'tls',
					label: 'TLS certificate',
					detail: 'copied to destination namespace'
				}
			]
		};
	});

	r.post('/ingresses/:id/move', ({ params, body }) => {
		const all = store.state.deployments.flatMap((d) => ingress(d).map((ing) => ({ dep: d, ing })));
		const match = all.find((x) => x.ing.id === params.id);
		if (!match) return notFound('Domain not found');
		const destDep = store.deployment(String(body?.destinationDeploymentId ?? ''));
		if (!destDep) return notFound('Destination deployment not found');
		const host = match.ing.host;
		if (match.dep.host === host) {
			match.dep.host = null;
		} else if (match.dep.extraHosts) {
			match.dep.extraHosts = match.dep.extraHosts.filter((h) => h !== host);
		}
		if (!destDep.host) {
			destDep.host = host;
		} else {
			destDep.extraHosts = [...(destDep.extraHosts ?? []), host];
		}
		store.emit('deployment.changed', match.dep.id, match.dep.projectId);
		store.emit('deployment.changed', destDep.id, destDep.projectId);
		return {
			id: match.ing.id,
			host,
			deploymentId: destDep.id,
			projectId: destDep.projectId,
			servicePort: destDep.port,
			url: `https://${host}`
		};
	});
}
