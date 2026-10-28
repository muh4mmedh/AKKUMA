// Target state written by the scroll choreography (motion.js); the scene eases toward it.
export const gemState = {
  x: 1.7,
  y: 0,
  scale: 0, // grows in with the intro animation
  spin: 0.35, // base rotation speed (rad/s)
  spinBoost: 0, // extra spin from scroll velocity
  tilt: 0.45, // rotation around X so the crown faces the viewer
  colorMix: 0, // 0 = unheated tone, 1 = heated tone
  glow: 1,
};
