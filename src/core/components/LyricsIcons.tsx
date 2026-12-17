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

/**
 * Clean monochrome brand mark used next to "Maps" on Chat Map Cards.
 */
export const AppleMapsBrandIcon: React.FC<IconProps> = ({size = 12, color = '#FFFFFF'}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M16.52 12.71C16.5 10.17 18.61 8.93 18.7 8.87C17.5 7.13 15.65 6.89 15 6.84C13.43 6.68 11.91 7.77 11.11 7.77C10.3 7.77 9.07 6.86 7.76 6.89C6.06 6.92 4.48 7.89 3.62 9.4C1.83 12.5 3.17 17.07 4.88 19.56C5.73 20.78 6.72 22.14 8.02 22.09C9.3 22.04 9.79 21.27 11.33 21.27C12.87 21.27 13.32 22.09 14.66 22.06C16.03 22.04 16.89 20.84 17.71 19.61C18.69 18.2 19.08 16.82 19.1 16.75C19.07 16.74 16.54 15.77 16.52 12.71ZM13.97 5.21C14.66 4.37 15.13 3.21 15 2.04C14 2.08 12.78 2.71 12.06 3.55C11.43 4.28 10.87 5.47 11.02 6.61C12.14 6.7 13.28 6.04 13.97 5.21Z"
        fill={color}
      />
    </Svg>
  );
};

/**
 * Navigation diamond turn-sign or directional pointer icon replacing the blue dot in Map Card footers.
 */
export const MapNavigationFooterIcon: React.FC<{
  size?: number;
  variant?: 'turn' | 'arrow';
  color?: string;
}> = ({size = 13, variant = 'turn', color = '#9CA3AF'}) => {
  if (variant === 'arrow') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M3 11.2L20.5 3.5L12.8 21L10.6 13.4L3 11.2Z"
          fill={color}
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2.2L21.8 12L12 21.8L2.2 12L12 2.2Z"
        fill={color}
      />
      <Path
        d="M9.5 15.5V11.2C9.5 10.3 10.2 9.6 11.1 9.6H14.8M14.8 9.6L12.7 7.5M14.8 9.6L12.7 11.7"
        stroke="#1B1C20"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

/**
 * Crisp filled play icon used inside Chat music share card circular controls.
 */
export const PlayTriangleIcon: React.FC<IconProps> = ({size = 13, color = '#FFFFFF'}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7.5 5.2C7.5 4.4 8.4 3.9 9.1 4.3L19.4 11.1C20.0 11.5 20.0 12.5 19.4 12.9L9.1 19.7C8.4 20.1 7.5 19.6 7.5 18.8V5.2Z"
        fill={color}
      />
    </Svg>
  );
};
