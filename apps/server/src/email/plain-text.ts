function paragraphs(...parts: Array<string | false | null | undefined>): string {
  return (
    parts
      .map((part) => (part || '').trim())
      .filter(Boolean)
      .join('\n\n') + '\n'
  );
}

function table(rows: Array<[string, string]>): string {
  const width = Math.max(...rows.map(([label]) => label.length));
  return rows.map(([label, value]) => `${`${label}:`.padEnd(width + 2)}${value}`).join('\n');
}

export function notificationText(data: {
  title: string;
  body: string;
  contextLine: string;
  ctaUrl: string;
}): string {
  return paragraphs(
    data.title,
    data.body,
    data.contextLine,
    `View in Orchard: ${data.ctaUrl}`,
    "You're receiving this because of a notification you or your organization turned on in Orchard."
  );
}

export function organizationAddedText(data: {
  recipientEmail: string;
  organizationName: string;
  frontendUrl: string;
}): string {
  return paragraphs(
    'You were added to an organization',
    `${data.organizationName} added this email address to its organization on Orchard. Your account and your other organizations don't change.`,
    `Open Orchard: ${data.frontendUrl}`,
    "If you don't expect this, sign in and select Leave organization.",
    `Sent to ${data.recipientEmail}.`
  );
}

export function organizationInviteText(data: {
  recipientEmail: string;
  organizationName: string;
  inviterName: string;
  role: string;
  loginUrl: string;
}): string {
  return paragraphs(
    "You've been invited",
    `${data.inviterName} invited you to join ${data.organizationName} on Orchard.`,
    `Sign in: ${data.loginUrl}`,
    table([
      ['Organization', data.organizationName],
      ['Your role', data.role],
      ['Invited by', data.inviterName]
    ]),
    `Sent to ${data.recipientEmail}. This invitation expires in 7 days.`
  );
}

export function projectInviteText(data: {
  recipientEmail: string;
  organizationName: string;
  projectName: string;
  inviterName: string;
  role: string;
  loginUrl: string;
}): string {
  return paragraphs(
    "You've been invited",
    `${data.inviterName} invited you to collaborate on ${data.projectName} in ${data.organizationName} on Orchard.`,
    `Sign in: ${data.loginUrl}`,
    table([
      ['Project', data.projectName],
      ['Organization', data.organizationName],
      ['Your role', data.role],
      ['Invited by', data.inviterName]
    ]),
    `Sent to ${data.recipientEmail}. This invitation expires in 7 days.`
  );
}

export function workspaceInviteText(data: {
  recipientEmail: string;
  workspaceName: string;
  organizationName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}): string {
  return paragraphs(
    'Workspace invitation',
    `${data.inviterName} invited you to join ${data.workspaceName} in ${data.organizationName}.`,
    `Accept the invitation: ${data.inviteUrl}`,
    table([
      ['Workspace', data.workspaceName],
      ['Organization', data.organizationName],
      ['Your role', data.role],
      ['Invited by', data.inviterName]
    ]),
    `Sent to ${data.recipientEmail}.`
  );
}

export function otpText(data: {
  recipientEmail: string;
  otpCode: string;
  expiryMinutes: number;
}): string {
  return paragraphs(
    'Your verification code',
    'Enter this code to sign in to your Orchard account.',
    data.otpCode,
    `This code expires in ${data.expiryMinutes} minutes.`,
    'Security tip: never share this code with anyone. Orchard will never ask for this code via phone, text, or another email.',
    `Sent to ${data.recipientEmail}. If you didn't request this code, you can safely ignore this email.`
  );
}
