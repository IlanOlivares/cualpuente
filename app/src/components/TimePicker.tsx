import { Picker } from '@expo/ui/community/picker';
import { TIMES } from '../data/alerts';
import { useStore } from '../data/store';
import { dur } from '../shared';

// Any time from 5 minutes to 3 hours, in Android's own list. iPhone has its
// wheel, in TimePicker.ios.tsx.
export function TimePicker({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const { lang } = useStore();
  return (
    <Picker selectedValue={String(value)} onValueChange={(v) => onChange(Number(v))}>
      {TIMES.map((m) => <Picker.Item key={m} value={String(m)} label={dur(m, lang)} />)}
    </Picker>
  );
}
