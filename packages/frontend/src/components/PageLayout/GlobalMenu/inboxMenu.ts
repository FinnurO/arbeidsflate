import type { MenuItemProps, MenuItemSize, MenuProps, Theme } from '@altinn/altinn-components';
import {
  ArchiveIcon,
  BellIcon,
  Buildings2Icon,
  CalendarIcon,
  ChatExclamationmarkIcon,
  DocPencilIcon,
  ExternalLinkIcon,
  FileCheckmarkIcon,
  HandshakeIcon,
  HeartIcon,
  HouseIcon,
  InboxFillIcon,
  MagnifyingGlassIcon,
  MenuGridIcon,
  PadlockLockedFillIcon,
  PersonCircleIcon,
  PlusIcon,
  TrashIcon,
} from '@navikt/aksel-icons';
import {
  getAccessAMUILink,
  getFrontPageLink,
  getInboxHelpLink,
  getNeedHelpLink,
  getNewFormLink,
  getStartNewBusinessLink,
} from '../../../auth';
import { i18n } from '../../../i18n/config.ts';
import { pruneSearchQueryParams } from '../../../pages/Inbox/queryParams.ts';
import { PageRoutes } from '../../../pages/routes.ts';
import { createMenuItemComponent, isRouteSelected } from './shared.tsx';
import type { UseGlobalMenuProps } from './useGlobalMenu.ts';

export function buildInboxMenu({
  t,
  currentEndUserName,
  pathname,
  currentSearchQuery,
  fromView,
  hasOnlySelfParty,
}: {
  t: (key: string, vars?: Record<string, string>) => string;
  currentEndUserName?: string;
  pathname: string;
  currentSearchQuery: string;
  fromView?: string;
  hasOnlySelfParty: boolean;
}): UseGlobalMenuProps {
  const menuGroups = {
    shortcuts: {
      divider: true,
      defaultIconTheme: 'transparent' as Theme,
      defaultItemSize: 'sm' as MenuItemSize,
      title: t('word.shortcuts'),
    },
    global: {
      divider: false,
    },
    help: {
      divider: true,
      defaultIconTheme: 'transparent' as Theme,
      defaultItemSize: 'sm' as MenuItemSize,
    },
    'profile-shortcut': {
      divider: true,
      title: t('parties.current_end_user', { name: currentEndUserName ?? 'n/a' }),
    },
  };

  const shortcuts: MenuItemProps[] = [
    {
      id: 'new-schema',
      'data-testid': 'sidebar-new-schema',
      groupId: 'shortcuts',
      icon: PlusIcon,
      title: t('altinn.new_schema'),
      as: createMenuItemComponent({
        to: getNewFormLink(i18n.language),
      }),
    },
    {
      id: 'profile',
      'data-testid': 'sidebar-profile',
      groupId: 'shortcuts-profile',
      icon: PersonCircleIcon,
      title: t('sidebar.profile'),
      selected: isRouteSelected(pathname, PageRoutes.profile, fromView),
      as: createMenuItemComponent({
        to: PageRoutes.profile + pruneSearchQueryParams(currentSearchQuery),
      }),
    },
    {
      id: 'saved-searches',
      'data-testid': 'sidebar-saved-searches',
      groupId: 'shortcuts-profile',
      icon: MagnifyingGlassIcon,
      title: t('sidebar.saved_searches'),
      selected: isRouteSelected(pathname, PageRoutes.savedSearches, fromView),
      as: createMenuItemComponent({
        to: PageRoutes.savedSearches + pruneSearchQueryParams(currentSearchQuery),
      }),
    },
  ];

  const helpItems: MenuItemProps[] = [
    {
      id: 'start-business',
      'data-testid': 'start-business',
      groupId: 'help',
      icon: Buildings2Icon,
      title: t('global_menu.start_business'),
      as: createMenuItemComponent({
        to: getStartNewBusinessLink(i18n.language),
      }),
    },
    {
      id: 'need-help',
      'data-testid': 'need-help',
      groupId: 'help',
      icon: ChatExclamationmarkIcon,
      title: t('global_menu.need_help'),
      as: createMenuItemComponent({
        to: getNeedHelpLink(i18n.language),
      }),
    },
  ];

  const inboxItems: MenuItemProps[] = [
    {
      id: 'oversikt',
      'data-testid': 'sidebar-oversikt',
      groupId: 'global',
      size: 'lg',
      icon: HouseIcon,
      title: t('sidebar.oversikt'),
      selected:
        isRouteSelected(pathname, PageRoutes.oversikt) &&
        ![
          PageRoutes.oversiktKalender,
          PageRoutes.oversiktKommune,
          PageRoutes.oversiktDeling,
          PageRoutes.oversiktSamtykke,
        ].includes(pathname as PageRoutes),
      expanded: true,
      as: createMenuItemComponent({
        to: PageRoutes.oversikt + pruneSearchQueryParams(currentSearchQuery),
      }),
      items: [
        {
          id: 'oversikt-kalender',
          size: 'md',
          'data-testid': 'sidebar-oversikt-kalender',
          groupId: 'oversikt',
          icon: CalendarIcon,
          title: t('sidebar.kalender'),
          selected: pathname === PageRoutes.oversiktKalender,
          as: createMenuItemComponent({
            to: PageRoutes.oversiktKalender + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
        {
          id: 'oversikt-kommune',
          size: 'md',
          'data-testid': 'sidebar-oversikt-kommune',
          groupId: 'oversikt',
          icon: Buildings2Icon,
          title: t('sidebar.kommune'),
          selected: pathname === PageRoutes.oversiktKommune,
          as: createMenuItemComponent({
            to: PageRoutes.oversiktKommune + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
        {
          id: 'oversikt-deling',
          size: 'md',
          'data-testid': 'sidebar-oversikt-deling',
          groupId: 'oversikt',
          icon: HandshakeIcon,
          title: t('sidebar.deling'),
          selected: pathname === PageRoutes.oversiktDeling || pathname === PageRoutes.oversiktSamtykke,
          as: createMenuItemComponent({
            to: PageRoutes.oversiktDeling + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
      ],
    },
    {
      id: '1',
      'data-testid': 'sidebar-inbox',
      groupId: 'global',
      size: 'lg',
      icon: InboxFillIcon,
      title: t('sidebar.inbox'),
      selected: isRouteSelected(pathname, PageRoutes.inbox, fromView),
      expanded: true,
      as: createMenuItemComponent({
        to: PageRoutes.inbox + pruneSearchQueryParams(currentSearchQuery),
      }),
      items: [
        {
          id: '2',
          size: 'md',
          'data-testid': 'sidebar-drafts',
          groupId: '2',
          icon: DocPencilIcon,
          title: t('sidebar.drafts'),
          selected: isRouteSelected(pathname, PageRoutes.drafts, fromView),
          as: createMenuItemComponent({
            to: PageRoutes.drafts + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
        {
          id: '3',
          size: 'md',
          'data-testid': 'sidebar-sent',
          groupId: '2',
          icon: FileCheckmarkIcon,
          title: t('sidebar.sent'),
          selected: isRouteSelected(pathname, PageRoutes.sent, fromView),
          as: createMenuItemComponent({
            to: PageRoutes.sent + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
        {
          id: '5',
          size: 'md',
          'data-testid': 'sidebar-archive',
          groupId: '4',
          icon: ArchiveIcon,
          title: t('sidebar.archived'),
          selected: isRouteSelected(pathname, PageRoutes.archive, fromView),
          as: createMenuItemComponent({
            to: PageRoutes.archive + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
        {
          id: '6',
          size: 'md',
          'data-testid': 'sidebar-bin',
          groupId: '4',
          icon: TrashIcon,
          title: t('sidebar.deleted'),
          selected: isRouteSelected(pathname, PageRoutes.bin, fromView),
          as: createMenuItemComponent({
            to: PageRoutes.bin + pruneSearchQueryParams(currentSearchQuery),
          }),
        },
      ],
    },
  ];

  const sidebarMenu: MenuProps = {
    variant: 'tinted',
    groups: {
      ...menuGroups,
      shortcuts: menuGroups.shortcuts,
    },
    items: [
      ...inboxItems,
      ...shortcuts,
      {
        id: 'help-pages',
        'data-testid': 'help-pages',
        groupId: 'help',
        icon: ExternalLinkIcon,
        title: t('floating_dropdown.help_pages'),
        as: createMenuItemComponent({
          to: getInboxHelpLink(i18n.language),
          isExternal: true,
        }),
      },
    ],
  };

  const profileShortcutItems: MenuItemProps[] = [
    ...(hasOnlySelfParty
      ? []
      : [
          {
            id: '1',
            groupId: '2',
            icon: HeartIcon,
            size: 'sm' as MenuItemSize,
            title: t('sidebar.profile.parties'),
            selected: isRouteSelected(pathname, PageRoutes.partiesOverview, fromView),
            as: createMenuItemComponent({
              to: PageRoutes.partiesOverview + pruneSearchQueryParams(currentSearchQuery),
            }),
          },
          {
            id: '2',
            groupId: '2',
            icon: BellIcon,
            size: 'sm' as MenuItemSize,
            title: t('sidebar.profile.notifications'),
            selected: isRouteSelected(pathname, PageRoutes.notifications, fromView),
            as: createMenuItemComponent({
              to: PageRoutes.notifications + pruneSearchQueryParams(currentSearchQuery),
            }),
          },
        ]),
    {
      id: '3',
      groupId: 'saved-searches',
      icon: MagnifyingGlassIcon,
      size: 'sm',
      title: t('sidebar.saved_searches'),
      selected: isRouteSelected(pathname, PageRoutes.savedSearches, fromView),
      as: createMenuItemComponent({
        to: PageRoutes.savedSearches + pruneSearchQueryParams(currentSearchQuery),
      }),
    },
  ];

  const mobileMenu: MenuProps = {
    groups: menuGroups,
    items: [
      ...inboxItems.map((item, idx) => ({
        ...item,
        items: (item.items ?? []).map((it) => ({
          ...it,
          dataTestId: (it['data-testid'] ?? '') + '-mobile-menu' + (it['data-testid'] ? '' : '-' + idx),
        })),
        dataTestId: (item['data-testid'] ?? '') + '-mobile-menu' + (item['data-testid'] ? '' : '-' + idx),
      })),
      {
        id: 'am',
        groupId: 'global',
        size: 'lg',
        icon: PadlockLockedFillIcon,
        as: 'a',
        href: getAccessAMUILink(),
        title: t('altinn.access_management'),
        selected: false,
      },
      {
        id: 'all-forms',
        groupId: 'global',
        size: 'lg',
        icon: MenuGridIcon,
        title: t('global_menu.all_forms_services'),
        as: createMenuItemComponent({
          to: getNewFormLink(i18n.language),
        }),
        selected: false,
      },
      {
        id: 'altinn-search',
        groupId: 'global',
        size: 'lg',
        icon: MagnifyingGlassIcon,
        title: t('global_menu.altinn_search'),
        as: createMenuItemComponent({
          to: `${getFrontPageLink()}/sok?`,
        }),
        selected: false,
      },
      ...helpItems,
      {
        id: 'help-pages',
        'data-testid': 'help-pages',
        groupId: 'help',
        icon: ExternalLinkIcon,
        title: t('floating_dropdown.help_pages'),
        as: createMenuItemComponent({
          to: getInboxHelpLink(i18n.language),
          isExternal: true,
        }),
      },
      {
        groupId: 'profile-shortcut',
        id: 'profile',
        size: 'sm',
        as: createMenuItemComponent({
          to: PageRoutes.profile + pruneSearchQueryParams(currentSearchQuery),
        }),
        icon: PersonCircleIcon,
        title: t('sidebar.profile'),
        selected: false,
        expanded: true,
        items: profileShortcutItems,
      },
    ],
  };
  const desktopMenu: MenuProps = {
    ...mobileMenu,
    items: [{ ...mobileMenu.items[0], expanded: false, items: [], selected: true }, ...mobileMenu.items.slice(1)],
    groups: {
      ...mobileMenu.groups,
    },
  };

  return { sidebarMenu, mobileMenu, desktopMenu };
}
