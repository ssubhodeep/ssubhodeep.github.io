import type { Zone } from '../domain/zone';

/**
 * Physical layout of the phone's interior, in world units. Portrait, like a
 * real teardown: logic board on top, battery in the middle, the USB-C
 * sub-board, speaker and haptics at the bottom. +z is the bottom of the phone.
 */
export const LAYOUT = {
  width: 66,
  depth: 132,
  cornerRadius: 9,
  /** The main PCB covers everything above this z. */
  logicBoardZMax: -9,
  battery: { x: 0, z: 14, w: 50, d: 32, h: 1.2 },
  subBoard: { x0: -14, x1: 14, z0: 50, z1: 66 },
} as const;

/** Board size used by the HUD minimap and the camera bounds. */
export const BOARD = { width: LAYOUT.width, depth: LAYOUT.depth } as const;

/** Where the player spawns after diving into the screen. */
export const SPAWN = { x: 0, z: -29 } as const;

export const zones: readonly Zone[] = [
  {
    id: 'intro',
    ref: 'U1',
    component: 'SoC',
    title: 'Subhodeep Sarkar',
    kicker: 'System on a chip · who I am',
    landmark: 'soc',
    position: { x: 7, z: -46 },
    radius: 9,
    accent: '#3ddc97',
  },
  {
    id: 'about',
    ref: 'CAM1',
    component: 'Camera module',
    title: 'About me',
    kicker: 'Camera · life outside the terminal',
    landmark: 'camera',
    position: { x: -19, z: -50 },
    radius: 8.5,
    accent: '#b388ff',
  },
  {
    id: 'work',
    ref: 'U4–U7',
    component: 'Memory',
    title: 'Work history',
    kicker: 'Memory banks · 6.5 years, four teams',
    landmark: 'ram',
    position: { x: -17, z: -25 },
    radius: 8,
    accent: '#7aa2ff',
  },
  {
    id: 'apps',
    ref: 'U9',
    component: 'Storage',
    title: 'More shipped apps',
    kicker: 'Installed packages · fintech, enterprise, social, freelance',
    landmark: 'apps',
    position: { x: 18, z: -24 },
    radius: 8.5,
    accent: '#ff7ac6',
  },
  {
    id: 'impact',
    ref: 'BT1',
    component: 'Battery',
    title: 'Impact',
    kicker: 'Fully charged · the numbers',
    landmark: 'battery',
    position: { x: 0, z: 14 },
    radius: 10,
    accent: '#ffd166',
  },
  {
    id: 'toolkit',
    ref: 'C1–C36',
    component: 'Passives',
    title: 'Toolkit',
    kicker: 'Components · push them around',
    landmark: 'components',
    position: { x: -17, z: 43 },
    radius: 9,
    accent: '#c3f73a',
  },
  {
    id: 'fleet',
    ref: 'ANT1',
    component: 'BLE coil',
    title: 'Fleet systems',
    kicker: 'Bluetooth LE · real-time apps for US trucking',
    landmark: 'antenna',
    position: { x: 17, z: 43 },
    radius: 9,
    accent: '#4cc9f0',
  },
  {
    id: 'contact',
    ref: 'J1',
    component: 'USB-C',
    title: 'Get in touch',
    kicker: 'Port · plug in and talk',
    landmark: 'usb',
    position: { x: 0, z: 59 },
    radius: 6.5,
    accent: '#ff9f43',
  },
];

export function zoneById(id: string): Zone | undefined {
  return zones.find((z) => z.id === id);
}
