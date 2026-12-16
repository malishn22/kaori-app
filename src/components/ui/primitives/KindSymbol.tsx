import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { KIND_COLORS, type EntryKind } from '@/constants';

type Props = {
  kind: EntryKind;
  size?: number;
};

/** An entry's bullet: • action, ○ experience, – note, = mood. Drawn, not typed, so the
 *  shapes don't depend on the font. */
export function KindSymbol({ kind, size = 14 }: Props) {
  const color = KIND_COLORS[kind];
  const line = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const };

  return (
    <Svg width={size} height={size} viewBox="0 0 14 14" accessibilityLabel={kind}>
      {kind === 'action' && <Circle cx={7} cy={7} r={3.2} fill={color} />}
      {kind === 'experience' && (
        <Circle cx={7} cy={7} r={4} fill="none" stroke={color} strokeWidth={1.8} />
      )}
      {kind === 'note' && <Path d="M2.5 7h9" {...line} />}
      {kind === 'mood' && <Path d="M2.5 4.8h9M2.5 9.2h9" {...line} />}
    </Svg>
  );
}
