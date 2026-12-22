---
title: Run privileged apps
description: Let an app run Docker inside its pod by running its container in privileged mode.
sidebar:
  order: 5
---

Some apps need more than a normal container allows. A self-hosted CI runner that builds images, or an app that runs code in containers of its own, needs Docker inside its pod (Docker-in-Docker), and Docker needs a privileged container.

:::danger
A privileged container is root on its node. Anyone who can edit the app, including changing its image or opening a shell in it, can read and change every other app, database and secret on that node. Turn this on only for apps whose editors you would give root on the machine.
:::

Privileged mode is off by default. It takes two steps: you allow it on the instance, then a superadmin turns it on for one app.

## Allow privileged apps

Set `tenant.allowPrivileged` in your Helm values, then run `helm upgrade`:

```yaml
tenant:
  allowPrivileged: true
```

Without Helm, set `TENANT_ALLOW_PRIVILEGED=true` on the server. If you run [more clusters](/operate/multiple-clusters/), set `tenant.allowPrivileged` in the values of each member chart too.

## Turn it on for an app

1. Open the app as a superadmin.
2. Go to **Settings** > **Resources**.
3. In **Privileged mode**, turn on **Run privileged**, and confirm.

The app restarts. It stays privileged across redeploys until a superadmin turns it off. Apps from a compose file cannot run privileged, and neither can jobs.

To run Docker, deploy the `docker:dind` image and [attach a volume](/deploy/storage/) at `/var/lib/docker`. Docker's default storage driver does not work on the container's own filesystem, and images would be lost on every restart.

## What changes in the cluster

Kubernetes sets Pod Security per namespace, so while an environment has a privileged app, Orchard labels its namespace `orchard.my/privileged=true` and lowers its Pod Security level from `baseline` to `privileged`. The [admission guard](/operate/security/#admission-guard-for-tenant-namespaces) still refuses host volumes, host networking, and added capabilities there. Orchard puts `baseline` back when the last privileged app in the namespace is turned off or deleted.

A privileged app cannot move to another project, and its project cannot move to another organization, because other people would then get root on the node. Turn off privileged mode first.

If you use [node pools](/operate/nodes/), put privileged apps on a pool of their own, so that they do not share a node with apps they must not reach.

With `tenantSandbox` on, the app still runs under the tenant RuntimeClass, so whether Docker works depends on that runtime.

## Stop allowing privileged apps

Turn off privileged mode on each app before you set `tenant.allowPrivileged` back to `false`. An app that still has it keeps its running pods, but Kubernetes refuses new ones until you redeploy the app, which then runs without privileges.
