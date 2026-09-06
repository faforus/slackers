const COMBINING_MARKS = /[̀-ͯ]/g

// Accent-insensitive, lowercase form for local search / filtering. Matches the
// `latinized_name` column produced by the DB (which lowercases when the client
// doesn't provide one).
export const latinize = value =>
  String(value ?? '')
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/ł/g, 'l') // l with stroke
    .replace(/Ł/g, 'L')
    .toLowerCase()
    .trim()
