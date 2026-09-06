// Option lists shared by the task screens. Labels are resolved via i18n keys
// like `task.priority.<key>`, `task.repeat.<key>`, `task.remind.<key>`.

export const PRIORITIES = [
  { value: 1, key: 'low' },
  { value: 2, key: 'med' },
  { value: 3, key: 'high' },
]

export const DEADLINE_TYPES = ['none', 'single', 'repeating']

export const REPEAT_RULES = [
  { value: 'daily', key: 'daily' },
  { value: 'weekly', key: 'weekly' },
  { value: 'monthly', key: 'monthly' },
]

export const REMINDER_OPTIONS = [
  { value: null, key: 'off' },
  { value: 60, key: 'h1' },
  { value: 180, key: 'h3' },
  { value: 1440, key: 'd1' },
  { value: 2880, key: 'd2' },
]

export const priorityKey = value =>
  PRIORITIES.find(p => p.value === value)?.key ?? 'med'
