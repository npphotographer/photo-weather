import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { Pressable, Switch, View } from 'react-native';

import { Card, Page } from '@/ui/coming-soon';
import { T } from '@/ui/text';
import { useTheme, useThemeToggle } from '@/ui/theme';

export default function SettingsScreen() {
  const t = useTheme();
  const toggle = useThemeToggle();
  return (
    <Page title="Settings">
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T w="semibold" style={{ fontSize: 15 }}>
          Night mode
        </T>
        <Switch value={t.dark} onValueChange={toggle} trackColor={{ true: t.accent }} accessibilityLabel="Night mode" />
      </Card>
      <T muted w="semibold" style={{ fontSize: 13, marginTop: 12, paddingHorizontal: 4 }}>
        About
      </T>
      <Card style={{ gap: 14 }}>
        <Link href="/credits" asChild>
          <Pressable accessibilityRole="link">
            <T w="semibold" style={{ fontSize: 15, color: t.accent }}>
              Data sources and credits
            </T>
          </Pressable>
        </Link>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T style={{ fontSize: 15 }}>Version</T>
          <T muted style={{ fontSize: 15 }}>
            {Constants.expoConfig?.version ?? '1.0.0'}
          </T>
        </View>
      </Card>
      <T muted style={{ fontSize: 13, paddingHorizontal: 4, marginTop: 8 }}>
        Units, calendars and weather alerts arrive in later updates.
      </T>
    </Page>
  );
}
