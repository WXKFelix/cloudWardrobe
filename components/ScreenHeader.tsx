import { createThemedStyles } from '@/constants/useTheme';
import { StyleSheet, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { spacing, typography } from '@/constants/theme';

interface ScreenHeaderProps {
  title: string;
  onBack?: () => void;
  showBack?: boolean;
}

export function ScreenHeader({ title, onBack, showBack = true }: ScreenHeaderProps) {
  const { styles } = useStyles();
  return (
    <View style={styles.header}>
      {showBack ? <BackButton onPress={onBack} style={styles.backBtnSpacing} /> : null}
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  header: { marginBottom: spacing.lg, marginTop: spacing.sm },
  backBtnSpacing: { marginBottom: spacing.md },
  title: { ...typography.title, color: colors.text },
}));
