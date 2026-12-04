export const DARK_MODE_HEAD = `
<mj-raw>
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
</mj-raw>
<mj-style>
  :root {
    color-scheme: light dark;
    supported-color-schemes: light dark;
  }
  @media (prefers-color-scheme: dark) {
    body.email-page,
    .email-page > div {
      background-color: #18181b !important;
    }
    .email-card,
    .email-card > table {
      background: #232326 !important;
      background-color: #232326 !important;
    }
    .email-card > table > tbody > tr > td {
      border-color: #3f3f46 !important;
    }
    .email-title div,
    .email-muted strong,
    .email-body strong,
    .email-table td + td {
      color: #fafafa !important;
    }
    .email-body div,
    .email-table table {
      color: #d4d4d8 !important;
    }
    .email-muted div,
    .email-table td {
      color: #a1a1aa !important;
    }
    .email-faint div {
      color: #8b8b94 !important;
    }
    .email-divider p {
      border-top-color: #3f3f46 !important;
    }
    .otp-code {
      color: #f4a3ae !important;
      background-color: #3b1b20 !important;
      border-color: #5c2730 !important;
    }
  }
</mj-style>
`;
