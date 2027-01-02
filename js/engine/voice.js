// Gives a person a voice: where their accent is from, how they sound, and how each feeling changes it.
// `description` says it in plain words, for a speech model that makes a voice from a description.
import { capital } from './text.js';

const STRENGTH = [['', 5], ['strong ', 3], ['slight ', 2]];
export const FEELINGS = { angry: 'When angry', afraid: 'When afraid', sad: 'When sad', tender: 'When tender', happy: 'When happy', hiding: 'When hiding something' };

const textOf = entry => entry.text ?? entry;
const suits = ({ from = 0, to = Infinity, for: only }, { age, pronouns }) => age >= from && age <= to && (!only || only === pronouns.subject);

// stream: gives each part of the voice its own random numbers, so that a clash over one part leaves the rest alone.
// taken: what other people in the cast already have, so that each voice stands out. It is added to.
export function makeVoice(bank, person, stream, taken) {
  const { subject, possessive } = person.pronouns;
  // Draws again after a clash, so that rerolling one voice seldom changes another.
  const pick = (name, list = bank[name]) => {
    const rng = stream(name);
    for (let tries = 0; ; tries++) {
      const text = textOf(rng.pick(list));
      if (taken.has(`${name}:${text}`) && tries < 30) continue;
      taken.add(`${name}:${text}`);
      return text;
    }
  };
  const from = stream('accent');
  const accent = from.pick(bank.accents[person.origin]).replace(/^an? /, article => {
    const strength = from.weighted(STRENGTH, s => s[1])[0];
    return strength ? `a ${strength}` : article;
  });
  const pitch = stream('pitch').weighted(bank.pitch, p => p[subject]);
  const voice = {
    accent,
    pitch: pitch.text,
    texture: pick('texture', bank.texture.filter(t => suits(t, person) && !(t.not && t.not === pitch.level))),
    pace: pick('pace'), rhythm: pick('rhythm'), manner: pick('manner'), sound: pick('sound'),
    when: Object.fromEntries(Object.keys(FEELINGS).map(f => [f, pick(f, bank.when[f])])),
  };
  const who = { she: 'woman', he: 'man' }[subject] ?? 'person';
  const description = `${capital(who)} in ${possessive} ${decade(person.age)}, speaking English with ${accent}. The voice is ${voice.pitch} and ${voice.texture}. Speaks ${voice.pace}. Sounds ${voice.manner}. ${capital(voice.rhythm)}.`;
  return { description, ...voice };
}

const TENS = ['teens', 'twenties', 'thirties', 'forties', 'fifties', 'sixties', 'seventies', 'eighties', 'nineties'];
const decade = age => (age < 20 ? 'late teens' : TENS[Math.floor(age / 10) - 1]);
