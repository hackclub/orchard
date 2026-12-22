import { randomBytes } from 'crypto';
import type * as k8s from '@kubernetes/client-node';
import { probeImage } from './probe-image';
import { hardenedSecurityContext } from './trusted-images';

export const REQUEST_CONTAINER = 'request';
export const REQUEST_POD_LABEL = 'orchard.my/app-request';
export const REQUEST_POD_SELECTOR = `${REQUEST_POD_LABEL}=true`;
export const REQUEST_POD_TTL_SECONDS = 90;

const NOBODY = 65534;

const RELAY_SCRIPT = `
IFS= read -r request
exec 3<>"/dev/tcp/$1/$2" || exit 1
printf %s "$request" | base64 -d >&3
exec timeout "$3" cat <&3
`;

export function requestCommand(host: string, port: number, seconds: number): string[] {
  return ['bash', '-c', RELAY_SCRIPT, 'orchard-request', host, String(port), String(seconds)];
}

export function requestPodName(): string {
  return `request-${randomBytes(5).toString('hex')}`;
}

export function requestPod(input: {
  name: string;
  namespace: string;
  runtimeClassName?: string;
}): k8s.V1Pod {
  const security = hardenedSecurityContext();
  return {
    apiVersion: 'v1',
    kind: 'Pod',
    metadata: {
      name: input.name,
      namespace: input.namespace,
      labels: { 'app.kubernetes.io/managed-by': 'orchard', [REQUEST_POD_LABEL]: 'true' }
    },
    spec: {
      ...(input.runtimeClassName ? { runtimeClassName: input.runtimeClassName } : {}),
      restartPolicy: 'Never',
      automountServiceAccountToken: false,
      enableServiceLinks: false,
      activeDeadlineSeconds: REQUEST_POD_TTL_SECONDS,
      terminationGracePeriodSeconds: 0,
      securityContext: {
        runAsNonRoot: true,
        runAsUser: NOBODY,
        runAsGroup: NOBODY,
        seccompProfile: security.seccompProfile
      },
      containers: [
        {
          name: REQUEST_CONTAINER,
          image: probeImage(),
          imagePullPolicy: 'IfNotPresent',
          command: ['sleep', String(REQUEST_POD_TTL_SECONDS)],
          securityContext: {
            ...security,
            capabilities: { drop: ['ALL'] },
            readOnlyRootFilesystem: true,
            runAsNonRoot: true
          },
          resources: {
            requests: { cpu: '10m', memory: '32Mi', 'ephemeral-storage': '16Mi' },
            limits: { cpu: '250m', memory: '64Mi', 'ephemeral-storage': '16Mi' }
          }
        }
      ]
    }
  };
}

export function isStaleRequestPod(pod: k8s.V1Pod, now: number): boolean {
  if (pod.status?.phase === 'Failed' || pod.status?.phase === 'Succeeded') return true;
  const created = pod.metadata?.creationTimestamp;
  if (!created) return false;
  return now - new Date(created).getTime() > (REQUEST_POD_TTL_SECONDS + 30) * 1000;
}
