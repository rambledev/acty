import { randomInt } from 'node:crypto';

// No look-alike characters (0/O, 1/l/I) so passwords can be read off paper
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const genPassword = (length = 6) =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
