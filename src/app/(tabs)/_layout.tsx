import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, type IconName } from '@/components/app-icon';
import { withPageTitle } from '@/components/page-title';
import { useTheme } from '@/hooks/use-theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'tabs.calculator', icon: 'calculator' },
  { name: 'history', title: 'tabs.history', icon: 'history' },
  { name: 'settings', title: 'tabs.settings', icon: 'settings' },
  { name: 'about', title: 'tabs.about', icon: 'about' },
];

export default function TabsLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();

  return (
    <Tabs
      screenLayout={withPageTitle}
      screenOptions={{
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarLabelStyle: { fontSize: 14 },
        // The default height only has room for tiny labels.
        tabBarStyle: { height: 40 + 20 * fontScale + bottom },
        // Icon and label always stacked, also on wide screens.
        tabBarLabelPosition: 'below-icon',
        headerShadowVisible: false,
      }}>
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(title),
            tabBarIcon: ({ color }) => <AppIcon name={icon} color={color} size={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
