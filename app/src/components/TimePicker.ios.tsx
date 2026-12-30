import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, accessibilityValue, foregroundStyle, pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { TIMES } from '../data/alerts';
import { useStore } from '../data/store';
import { dur, spoken } from '../shared';
import { color } from '../theme';

// Any time from 5 minutes to 3 hours, on the iPhone's own wheel.
export function TimePicker({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const { t, lang } = useStore();
  return (
    <Host matchContents={{ vertical: true }} ignoreSafeArea="all" colorScheme="dark" style={{ width: '100%' }}>
      <Picker label="" selection={String(value)} onSelectionChange={(v) => onChange(Number(v))}
        modifiers={[pickerStyle('wheel'), accessibilityLabel(t.alertOther), accessibilityValue(spoken(value, lang))]}>
        {TIMES.map((m) => <Text key={m} modifiers={[tag(String(m)), foregroundStyle(color.white)]}>{dur(m, lang)}</Text>)}
      </Picker>
    </Host>
  );
}
