export type Edition = {
  id: string;
  name: string;
  /** Normalised art texture (body width × can height crop of the supplied pack shot). */
  texture: string;
  /** Front pack shot used for the no-WebGL fallback. */
  still: string;
  /** Restrained accent sampled from the can's own dominant ink. */
  accent: string;
};

export const editions: Edition[] = [
  { id: "classic", name: "Classic Xtreme", texture: "/textures/xtreme/classic_basecolor.webp", still: "/posters/classic.webp", accent: "#5a63ff" },
  { id: "green", name: "Green Maniac", texture: "/textures/xtreme/green-maniac_basecolor.webp", still: "/posters/green-maniac.webp", accent: "#3fe06b" },
  { id: "tropical", name: "Tropical Punch", texture: "/textures/xtreme/tropical-punch_basecolor.webp", still: "/posters/tropical-punch.webp", accent: "#ff7a2e" },
  { id: "rasp", name: "Rasp & Furious", texture: "/textures/xtreme/rasp-and-furious_basecolor.webp", still: "/posters/rasp-furious.webp", accent: "#1fd8e6" },
  { id: "light", name: "Xtremely Light", texture: "/textures/xtreme/xtremely-light_basecolor.webp", still: "/posters/xtremely-light.webp", accent: "#3d97ff" },
  { id: "shrek", name: "Shrek Attack", texture: "/textures/xtreme/shrek-attack_basecolor.webp", still: "/posters/shrek-attack.webp", accent: "#27d3c4" },
];
