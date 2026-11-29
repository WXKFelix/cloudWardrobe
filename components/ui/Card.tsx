import { createThemedStyles } from '@/constants/useTheme';
import { StyleSheet, View, ViewProps } from 'react-native';
import { radius, shadows, spacing } from '@/constants/theme';

interface CardProps extends ViewProps {
  glow?: boolean;
}

export function Card({ style, children, glow, ...props }: CardProps) {
  const { styles } = useStyles();
  return (
    <View style={[styles.card, glow && styles.cardGlow, style]} {...props}>
      {children}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceGlass,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  cardGlow: {
    borderColor: colors.techBorder,
    ...shadows.glow,
  },
}));
