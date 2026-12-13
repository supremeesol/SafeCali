/* "What to do now": the first minutes matter most. Short, plain, in the order a person should act.
   Shown on the alert card for flood, landslide and fire, and in the heavy-rain warning. */
import { el, html } from './dom.js';
import { svg } from './icons.js';

export const GUIDE = {
  flood: {
    title: 'Flood: what to do now',
    steps: [
      'Move to higher ground now. Do not wait for the water to rise.',
      'Never walk, swim or drive through floodwater. Even ankle-deep moving water can knock you off your feet.',
      'Stay away from fallen power lines and anything electrical that is wet. If it is safe, switch off the power at the main before water reaches it.',
      'Keep children, older people and anyone who cannot move easily together, and move them first.',
      'Do not drink or cook with floodwater. Call 112 if someone is trapped, and tell your circle where you are.'
    ]
  },
  landslide: {
    title: 'Landslide: what to do now',
    steps: [
      'Move away from the slope straight away. Go sideways, out of the path of the slide, then to firm high ground.',
      'Warning signs: new cracks in the ground or walls, leaning trees or poles, muddy water in streams, a rumbling sound. Leave if you notice any.',
      'Do not go near or across the debris to look or to film. More ground can move without warning.',
      'Tell people living below the slope. Call 112 if anyone is buried or trapped, and point rescuers to the spot.',
      'Stay away until the authorities say it is safe, even after the rain stops.'
    ]
  },
  fire: {
    title: 'Fire: what to do now',
    steps: [
      'Get out and stay out. Do not stop for belongings.',
      'Stay low under smoke. Cover your nose and mouth with a wet cloth if you can.',
      'Before opening a door, feel it with the back of your hand. If it is hot, use another way out.',
      'Call 112 or the Cross River State Fire Service from outside. Do not go back in for people or pets.',
      'Never pour water on an electrical or cooking-oil fire. Switch off the gas and power only if you can do it safely.'
    ]
  },
  rain: {
    title: 'Before and during heavy rain',
    steps: [
      'Stay away from rivers, streams, drains and low roads while it rains.',
      'Do not shelter or park at the foot of a steep slope. Watch for cracks, leaning trees and muddy water.',
      'Charge your phone. Move documents and valuables up off the floor.',
      'Agree on higher ground and a meeting place with your family now.',
      'If you see flooding or a slope moving, raise a Flood or Landslide alert so people nearby can act.'
    ]
  }
};

/* Alert kinds that have steps. */
export const hasGuide = k => k === 'flood' || k === 'landslide' || k === 'fire';

export function guideNode(key, open = true) {
  const g = GUIDE[key];
  if (!g) return null;
  const d = el('details', { class: 'wd-todo' });
  d.open = open;
  d.append(
    html('summary', 'wd-todo-s', `<span class="wd-ic">${svg('alert', 16, 2)}</span><span>${g.title}</span><i class="chev" aria-hidden="true"></i>`),
    el('ol', { class: 'wd-todo-l' }, ...g.steps.map(t => el('li', {}, t)))
  );
  return d;
}
