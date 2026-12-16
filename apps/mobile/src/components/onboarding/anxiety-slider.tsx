import { Host, Slider } from '@expo/ui/swift-ui';
import { glassEffect, padding, tint } from '@expo/ui/swift-ui/modifiers';

import { T } from './onboarding-layout';

export function AnxietySlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <Host style={{ height: 54, marginTop: 8, marginHorizontal: -14 }}>
      <Slider
        value={value}
        min={0}
        max={10}
        step={1}
        onValueChange={onChange}
        modifiers={[
          tint(T.aquaFlat),
          padding({ horizontal: 18, vertical: 12 }),
          glassEffect({
            glass: { variant: 'regular', interactive: true },
            shape: 'capsule',
          }),
        ]}
      />
    </Host>
  );
}
