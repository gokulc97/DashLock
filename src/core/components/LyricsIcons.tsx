import React from 'react';
import Svg, {Circle, Path} from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

/**
 * Clean vector Eye / Visibility icon used consistently on FullScreenLyrics menu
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

/**
 * Minimal vector left arrow icon replacing text Back button on FullScreenLyrics.
 */
export const BackArrowIcon: React.FC<IconProps> = ({size = 20, color = '#FFFFFF'}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18L9 12L15 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

/**
 * Minimal vector magnifying-glass search icon replacing text Search button.
 */
export const SearchIcon: React.FC<IconProps> = ({size = 19, color = '#FFFFFF'}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle
        cx={11}
        cy={11}
        r={7}
        stroke={color}
        strokeWidth={2.1}
      />
      <Path
        d="M20 20L16.2 16.2"
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
      />
    </Svg>
  );
};

/**
 * Minimal three-bar hamburger menu icon positioned beside Search on FullScreenLyrics.
 */
export const HamburgerMenuIcon: React.FC<IconProps> = ({size = 20, color = '#FFFFFF'}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7H20M4 12H20M4 17H20"
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
      />
    </Svg>
  );
};
