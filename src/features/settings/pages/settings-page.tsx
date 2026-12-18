import { Box, Divider, Group, Stack, Text, Title } from '@mantine/core';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { Bell, Palette, Settings2, UserCog, Monitor, Gauge, Stethoscope } from 'lucide-react';
import { useMemo } from 'react';
import { Main } from '@/layout/main';
import { useAuthStore } from '@/stores/auth-store';
import { SidebarNavItem } from '../components/sidebar-nav';

export function Settings() {
  // Settings are global (not module-scoped) and live at /settings/*. Keeping the
  // links static avoids falling through to the generic /$page/$id detail route,
  // which renders "record not found" for an unknown record.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const canManageRateLimits = useAuthStore((state) =>
    (state.user?.roles ?? []).some((role) => ['admin', 'super_admin'].includes(role))
  );

  const sidebarNavItems = useMemo(() => {
    const items = [
      { title: 'Profile', url: '/settings', icon: UserCog },
      { title: 'Account', url: '/settings/account', icon: Settings2 },
      { title: 'Appearance', url: '/settings/appearance', icon: Palette },
      { title: 'Clinician', url: '/settings/clinician', icon: Stethoscope },
      { title: 'Notifications', url: '/settings/notifications', icon: Bell },
      { title: 'Display', url: '/settings/display', icon: Monitor },
    ];
    if (canManageRateLimits) {
      items.push({ title: 'Rate limits', url: '/settings/rate-limits', icon: Gauge });
    }
    return items;
  }, [canManageRateLimits]);

  return (
    <Main>
      {/* ===== Top Heading ===== */}
      <Stack gap="xs">
        <Title order={1}>Settings</Title>

        <Text c="dimmed">Manage your account settings and set e-mail preferences.</Text>
      </Stack>

      <Divider my="md" />

      <Box
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
          gap: '2rem',
          flexDirection: 'column',
        }}
      >
        {/* Mobile / Tablet */}
        <Box hiddenFrom="lg">
          {/* {sidebarNavItems.map((item) => (<SidebarNavItem key={item.title} item={sidebarNavItems} />)} */}
        </Box>

        {/* Desktop */}
        <Group
          align="flex-start"
          gap="xl"
          wrap="nowrap"
          visibleFrom="lg"
          style={{
            flex: 1,
            overflow: 'hidden',
          }}
        >
          <Box
            style={{
              width: '20%',
              position: 'sticky',
              top: 0,
            }}
          >
            {sidebarNavItems.map((item, i) => (
              <SidebarNavItem
                key={item.title}
                pathname={pathname}
                expanded={false}
                index={i}
                item={item}
                resetExpandState={() => 2}
              />
            ))}
            {/* <SidebarNav items={sidebarNavItems} />} */}
          </Box>

          <Box
            style={{
              flex: 1,
              overflow: 'hidden',
              padding: '0.25rem',
            }}
          >
            <Outlet />
          </Box>
        </Group>

        {/* Mobile Outlet */}
        <Box hiddenFrom="lg">
          <Outlet />
        </Box>
      </Box>
    </Main>
  );
}
