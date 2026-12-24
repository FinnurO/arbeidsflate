import { t } from 'i18next';
import { PageRoutes } from '../../pages/routes.ts';

export const getPageRouteTitle = (route: PageRoutes): string => {
  const routeMap: Record<PageRoutes, string> = {
    [PageRoutes.inbox]: 'inbox',
    [PageRoutes.drafts]: 'drafts',
    [PageRoutes.sent]: 'sent',
    [PageRoutes.bin]: 'deleted',
    [PageRoutes.archive]: 'archived',
    [PageRoutes.savedSearches]: 'saved_searches',
    [PageRoutes.inboxItem]: '',
    [PageRoutes.profile]: 'profile',
    [PageRoutes.partiesOverview]: 'parties',
    [PageRoutes.notifications]: 'notifications',
    [PageRoutes.error]: 'error',
    [PageRoutes.redirect]: 'redirect',
    [PageRoutes.oversikt]: '',
    [PageRoutes.oversiktAktor]: '',
    [PageRoutes.oversiktTjeneste]: '',
    [PageRoutes.oversiktKalender]: '',
    [PageRoutes.oversiktKommune]: '',
    [PageRoutes.oversiktSamtykke]: '',
    [PageRoutes.oversiktDeling]: '',
    [PageRoutes.flater]: '',
    [PageRoutes.oversiktAktorTjeneste]: '',
  };
  if (routeMap[route]) {
    return t('route.titles.' + routeMap[route]);
  }
  return '';
};
