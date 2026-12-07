import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { TabBar } from '@/components/navigation/TabBar';

/**
 * Headless expo-router tabs: the hidden TabList declares the routes, the visible TabBar draws Glossa's bar
 * (with the raised microphone, which opens the voice screen rather than a tab).
 */
export default function TabsLayout() {
  return (
    <Tabs style={styles.tabs}>
      <TabSlot />
      <TabBar />
      <TabList style={styles.hidden}>
        <TabTrigger name="index" href="/" />
        <TabTrigger name="saved" href="/saved" />
        <TabTrigger name="history" href="/history" />
        <TabTrigger name="you" href="/you" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
  hidden: { display: 'none' },
});
