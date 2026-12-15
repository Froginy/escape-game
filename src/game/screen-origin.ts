/*
 * Where the clicked screen sits in the panorama, at the moment of the click:
 * its 4 corners in window pixels (top left, top right, bottom right, bottom
 * left) and the viewer's camera. The laptop window starts its 3D laptop
 * exactly there, so it lifts off the table of the photo.
 */
export type Point = { x: number; y: number };
export type ScreenOrigin = {
  corners: [Point, Point, Point, Point];
  /** Viewer camera: vertical field of view and pitch, in degrees. */
  vFov: number;
  pitch: number;
};

let origin: ScreenOrigin | null = null;

export function setScreenOrigin(value: ScreenOrigin | null) {
  origin = value;
}

export function getScreenOrigin() {
  return origin;
}
