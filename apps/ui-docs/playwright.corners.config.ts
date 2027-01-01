import { devices } from '@playwright/test';
import base from './playwright.config';

const at = (executablePath?: string) =>
  executablePath ? { launchOptions: { executablePath } } : {};

export default {
  ...base,
  testMatch: /tests\/corners\.spec\.ts/,
  testIgnore: [],
  projects: [
    { name: 'webkit', use: { ...devices['Desktop Safari'], ...at(process.env.PW_WEBKIT_PATH) } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], ...at(process.env.PW_FIREFOX_PATH) } }
  ]
};
