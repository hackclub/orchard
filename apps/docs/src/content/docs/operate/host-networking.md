---
title: Let apps use the host network
description: Put an app on the network of its node, so it can reach devices on your LAN.
sidebar:
  order: 5
---

Some apps need to be on the same network as your devices. Wake-on-LAN tools such as UpSnap send broadcast packets, and discovery protocols such as mDNS use multicast. Neither leaves the pod network. With host networking, the app shares the network of the node it runs on, like `network_mode: host` in Docker.

:::danger
Network policies do not apply to an app on the host network. It can reach your LAN, services that listen only on the node's `localhost`, and other apps and databases on that node. Its ports open on the node's own addresses, without a login page or HTTPS in front. Turn this on only for apps whose editors you trust with that.
:::

Host networking is off by default. It takes two steps: you allow it on the instance, then a superadmin turns it on for one app.

## Allow host networking

Set `tenant.allowHostNetwork` in your Helm values, then run `helm upgrade`:

```yaml
tenant:
  allowHostNetwork: true
```

Without Helm, set `TENANT_ALLOW_HOST_NETWORK=true` on the server. If you run [more clusters](/operate/multiple-clusters/), set `tenant.allowHostNetwork` in the values of each member chart too.

## Turn it on for an app

1. Open the app as a superadmin.
2. Go to **Settings** > **Resources**.
3. In **Host networking**, turn on **Use the host network**, and confirm.

The app restarts. It stays on the host network across redeploys until a superadmin turns it off. Apps from a compose file cannot use the host network, and neither can jobs.

## Ports

- The app listens on the node directly, so its ports must be free there. A port that the node or another host network app already uses keeps the new pod from starting. Change the port in the app's own settings.
- Two copies cannot share a node, so the app always uses the **Recreate** strategy, with brief downtime on each deploy. More replicas than nodes stay pending.
- Domains and the app's internal address keep working. If the node has a firewall, it must let the ingress controller reach the app's port.
- To keep other machines away from the app's ports, use the node's firewall.

## What changes in the cluster

Kubernetes sets Pod Security per namespace, so while an environment has an app on the host network, Orchard labels its namespace `orchard.my/host-network=true` and lowers its Pod Security level from `baseline` to `privileged`. The [admission guard](/operate/security/#admission-guard-for-tenant-namespaces) still refuses host volumes, privileged containers and added capabilities there. Orchard puts `baseline` back when the last such app in the namespace is moved off the host network or deleted.

The app's traffic comes from the node's address, not from a pod. Policies that let the app reach a database by its label no longer match, so a database on another node may refuse it.

An app on the host network cannot move to another project, and its project cannot move to another organization. Turn off host networking first.

With `tenantSandbox` on, the app still runs under the tenant RuntimeClass, so whether host networking works depends on that runtime.

## Stop allowing host networking

Turn off host networking on each app before you set `tenant.allowHostNetwork` back to `false`. An app that still has it keeps its running pods, but Kubernetes refuses new ones until you redeploy the app, which then runs on the pod network.
