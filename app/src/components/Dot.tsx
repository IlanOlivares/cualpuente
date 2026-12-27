import { View } from 'react-native';
import type { Status } from '../shared';
import { statusColor } from '../theme';

export function Dot({ status, size = 12, halo }: { status: Status; size?: number; halo?: boolean }) {
  const dot = <View style={{ width: size, height: size, borderRadius: size, backgroundColor: statusColor[status] }} />;
  return halo ? <View style={{ padding: 5, margin: -5, borderRadius: size, backgroundColor: 'rgba(255,255,255,0.14)' }}>{dot}</View> : dot;
}
