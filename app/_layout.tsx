import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/constants/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(useAppStore.persist.hasHydrated());
  useEffect(() => {
    if (ready) return;
    const unsubscribe = useAppStore.persist.onFinishHydration(() => setReady(true));
    if (useAppStore.persist.hasHydrated()) setReady(true);
    else void Promise.resolve(useAppStore.persist.rehydrate()).finally(() => setReady(true));
    return unsubscribe;
  }, [ready]);

  if (!ready) {
    return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}><ActivityIndicator color={colors.primary} /></View>;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="onboarding/user-type" />
        <Stack.Screen name="onboarding/guide" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="clothing/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile/cloud-storage" />
        <Stack.Screen name="profile/membership" />
        <Stack.Screen name="profile/orders" />
        <Stack.Screen name="profile/feedback" />
        <Stack.Screen name="profile/settings" />
      </Stack>
    </>
  );
}
