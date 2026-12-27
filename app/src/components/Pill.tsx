import { color } from '../theme';
import { Tap } from './Tap';
import { Words } from './Words';

// The app's one kind of button: white for the main action, outlined for the rest.
export function Pill({ text, main, onPress, disabled }: { text: string; main?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Tap onPress={onPress} disabled={disabled} style={[{ alignSelf: 'flex-start', borderRadius: 24, paddingHorizontal: 26, paddingVertical: 10, opacity: disabled ? 0.6 : 1 }, main ? { backgroundColor: color.white } : { borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' }]}>
      <Words size={15} weight={main ? 600 : 500} style={main ? { color: color.onWhite } : undefined}>{text}</Words>
    </Tap>
  );
}
