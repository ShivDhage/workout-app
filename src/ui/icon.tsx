import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// One family: a 24 unit grid with 2 unit round strokes.
const PATHS = {
  dumbbell: 'M6 7v10M3 10v4M18 7v10M21 10v4M6 12h12',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 0-4 1-6 2-9z',
  down: 'M6 9l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  close: 'M6 6l12 12M18 6L6 18',
  grip: 'M8 7h8M8 12h8M8 17h8',
  calendar: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M7 11H6a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2h-1',
  edit: 'M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16v4zM13.500 6.500l4 4',
  swap: 'M5 8h13M15 4.500L18.500 8 15 11.500M19 16H6M9 12.500L5.500 16 9 19.500',
  skip: 'M5 6l8 6-8 6V6zM18 6v12',
  play: 'M8 5l11 7-11 7V5z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.500h.01',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3.500 4M16 6h3a3 3 0 0 1-3.500 4M12 13v4M8.500 20h7M10 17h4v3',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2',
  chart: 'M4 4v16h16M8 14l3-4 3 2 5-6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  download: 'M12 4v11M7.500 10.500L12 15l4.500-4.500M5 20h14',
  upload: 'M12 15V4M7.500 8.500L12 4l4.500 4.500M5 20h14',
  box: 'M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8zM3 4h18v4H3V4zM10 12h4',
  image:
    'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 16l5-5 4 4 3-3 4 4M15.500 8.500h.01',
  lock: 'M7 11h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6l1-7z',
  body: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 9.500l6 .5 6-.5M12 10v5M12 15l-3 6M12 15l3 6',
  food: 'M7 3v7M4 3v4a3 3 0 0 0 6 0V3M7 10v11M17 21V3c-2 1-3 3.500-3 7v3h3',
  water: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z',
  heart: 'M12 20C5 15 3.500 12 3.500 9a4.300 4.300 0 0 1 8.500-1.500A4.300 4.300 0 0 1 20.500 9c0 3-1.500 6-8.500 11z',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4V8zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h2',
  run: 'M14 4h.01M7 9l4-2 3 3 3 1M11 7l-1 6 4 3 1 5M10 13l-2 4-4 1',
  plate: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  layers: 'M12 4l9 5-9 5-9-5 9-5zM4 14l8 4.500 8-4.500',
  star: 'M12 4l2.500 5 5.500.8-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.8L12 4z',
  sliders: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5',
} as const;

export type IconName = keyof typeof PATHS;

const FILLED: IconName[] = ['flame', 'play', 'bolt'];

export function Icon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  return (
    // Hidden on a View, because Svg passes accessibility props straight to the DOM on the web.
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d={PATHS[name]}
          stroke={color}
          strokeWidth={name === 'more' ? 3 : name === 'check' || name === 'plus' || name === 'minus' ? 2.4 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={FILLED.includes(name) ? color : 'none'}
        />
      </Svg>
    </View>
  );
}
