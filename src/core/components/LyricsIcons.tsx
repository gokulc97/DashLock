import React from 'react';
import Svg, {Circle, Path} from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

/**
 * Clean vector Eye / Visibility icon used consistently on FullScreenLyrics
 * and Converted Lyrics preview actions.
 */
export const EyeIcon: React.FC<IconProps> = ({size = 18, color = '#FFFFFF'}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 12C3.8 8.2 7.6 5.5 12 5.5C16.4 5.5 20.2 8.2 22 12C20.2 15.8 16.4 18.5 12 18.5C7.6 18.5 3.8 15.8 2 12Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} />
    </Svg>
  );
};
