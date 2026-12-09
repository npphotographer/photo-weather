import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavMenuButton } from './nav-menu';
import { T } from './text';
import { PAGE_MAX_WIDTH, useTheme } from './theme';
import { PageBg } from './page';

export function Page({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <PageBg>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: insets.top + 20,
          paddingHorizontal: 16,
          paddingBottom: 32,
          maxWidth: PAGE_MAX_WIDTH,
          width: '100%',
          alignSelf: 'center',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, minHeight: 44 }}>
          <T w="bold" style={{ fontSize: 24, paddingHorizontal: 4 }} accessibilityRole="header">
            {title}
          </T>
          <NavMenuButton />
        </View>
        {children}
      </ScrollView>
    </PageBg>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 14, padding: 14 }, style]}>{children}</View>;
}

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <Page title={title}>
      <Card>
        <T style={{ fontSize: 15, lineHeight: 21 }}>{text}</T>
      </Card>
    </Page>
  );
}
