import { Modal, Pressable, Text, View } from 'react-native';

export function DobPickerSheet({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Date | null;
  onChange: (date: Date) => void;
}) {
  const iso = value
    ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
    : '1990-01-01';

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => onOpenChange(false)}>
      <View className="flex-1 items-center justify-center bg-black/40 px-[24px]">
        <View className="w-full max-w-[340px] rounded-[20px] bg-white p-[20px]">
          <Text className="text-[16px] font-bold" style={{ color: '#0B2E4E' }}>
            Date of Birth
          </Text>
          <input
            type="date"
            value={iso}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => {
              const [y, m, d] = e.target.value.split('-').map(Number);
              if (y && m && d) onChange(new Date(y, m - 1, d));
            }}
            style={{
              marginTop: 14,
              padding: 10,
              borderRadius: 12,
              border: '1px solid #E4EFF8',
              fontSize: 15,
              width: '100%',
            }}
          />
          <Pressable
            onPress={() => onOpenChange(false)}
            className="mt-[16px] items-center rounded-full py-[10px]"
            style={{ backgroundColor: '#159FC6' }}
          >
            <Text className="text-[14px] font-semibold text-white">Done</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
