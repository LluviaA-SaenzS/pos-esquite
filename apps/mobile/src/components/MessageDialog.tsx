import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../ui/theme';

type MessageDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel?: () => void;
};

export function MessageDialog({
  visible, title, message, confirmLabel = 'Entendido', cancelLabel, onConfirm, onCancel,
}: MessageDialogProps) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onCancel ?? onConfirm}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            {cancelLabel && onCancel ? (
              <Pressable style={styles.cancel} onPress={onCancel} accessibilityRole="button">
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.confirm} onPress={onConfirm} accessibilityRole="button">
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: 'rgba(48,43,37,0.5)' },
  panel: { width: '100%', maxWidth: 420, padding: spacing.lg, backgroundColor: colors.cream, borderTopWidth: 4, borderTopColor: colors.terracotta },
  title: { color: colors.brown, fontSize: 20, fontWeight: '900' },
  message: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  cancel: { minHeight: 46, minWidth: 96, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  cancelText: { color: colors.brown, fontSize: 14, fontWeight: '700' },
  confirm: { minHeight: 46, minWidth: 110, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, backgroundColor: colors.green },
  confirmText: { color: colors.white, fontSize: 14, fontWeight: '800' },
});
