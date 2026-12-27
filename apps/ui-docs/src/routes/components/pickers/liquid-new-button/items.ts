import type { NewMenuItem } from '@orchardlabs/ui';
import { CalendarClock, FileText, Folder, Users } from 'lucide-svelte';

export const items: NewMenuItem[] = [
  { id: 'project', label: 'Project', description: 'A place for one site', icon: Folder },
  { id: 'page', label: 'Page', description: 'Starts blank', icon: FileText },
  { id: 'job', label: 'Job', description: 'Runs on a schedule', icon: CalendarClock },
  { id: 'team', label: 'Team', description: 'People who share access', icon: Users }
];
