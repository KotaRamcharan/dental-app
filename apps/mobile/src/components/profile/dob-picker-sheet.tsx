import { BottomSheet, DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle } from '@expo/ui/swift-ui/modifiers';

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
  return (
    <Host style={{ position: 'absolute' }}>
      <BottomSheet isPresented={open} onIsPresentedChange={onOpenChange} fitToContents>
        <DatePicker
          selection={value ?? new Date(1990, 0, 1)}
          range={{ end: new Date() }}
          displayedComponents={['date']}
          modifiers={[datePickerStyle('wheel')]}
          onDateChange={onChange}
        />
      </BottomSheet>
    </Host>
  );
}
