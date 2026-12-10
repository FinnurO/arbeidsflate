import type { RequestHandler } from 'msw';

// Mockene for de private demoappenes egne API-er (f.eks. /api/familietavla/v1). Hver app kan legge en fil
// <id>.ts her som eksporterer handlers, og den plukkes opp automatisk.
const moduler = import.meta.glob<{ handlers: RequestHandler[] }>('./*.ts', { eager: true });

export const flateHandlers: RequestHandler[] = Object.entries(moduler)
  .filter(([sti]) => !sti.endsWith('/handlers.ts') && !sti.endsWith('/deling.ts'))
  .flatMap(([, modul]) => modul.handlers ?? []);
