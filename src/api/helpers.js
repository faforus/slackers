// Turn a supabase `{ data, error }` result into a value-or-throw, so it plays
// nicely with react-query.
export const unwrap = ({ data, error }) => {
  if (error) {
    throw error
  }

  return data
}

// Postgres unique_violation — e.g. adding a member who is already in the group.
export const isUniqueViolation = error => error?.code === '23505'

export const cleanEmail = value => String(value ?? '').trim().toLowerCase()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmail = value => EMAIL_RE.test(cleanEmail(value))
