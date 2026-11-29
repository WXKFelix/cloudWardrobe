import { createThemedStyles } from '@/constants/useTheme';
import { ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { EcoBackground } from '@/components/EcoBackground';
import { spacing } from '@/constants/theme';

interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
  padded?: boolean;
  keyboardShouldPersistTaps?: 'handled';
}

export function ScreenContainer({
  children,
  scroll = true,
  style,
  padded = true,
  keyboardShouldPersistTaps,
}: ScreenContainerProps) {
  const { styles } = useStyles();
  const insets = useSafeAreaInsets();
  const bottomPad = spacing.xxl + insets.bottom;

  const content = (
    <View style={[padded && styles.padded, { paddingBottom: bottomPad }, style]}>
      {children}
    </View>
  );

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[
        styles.scroll,
        padded && styles.padded,
        { paddingBottom: bottomPad },
        style,
      ]}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      showsVerticalScrollIndicator={false}
      bounces
    >
      {children}
    </ScrollView>
  ) : (
    content
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <EcoBackground />
      {body}
    </SafeAreaView>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  padded: { paddingHorizontal: spacing.md },
}));
