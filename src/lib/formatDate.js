import { format, isToday, isTomorrow } from 'date-fns'

// Short, human deadline label. Returns '' for nullish input.
export const formatDeadline = value => {
  if (!value) {
    return ''
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const time = format(date, 'HH:mm')
  if (isToday(date)) {
    return `Today ${time}`
  }
  if (isTomorrow(date)) {
    return `Tomorrow ${time}`
  }
  return format(date, 'EEE d MMM, HH:mm')
}
