
import { getDateTime } from './system-agent.js'

// --------------------------------------------------
// OUTILS INTERNES
// --------------------------------------------------

// Récupère la date locale actuelle
function getCurrentDate() {
  const { dateISO } = getDateTime()
  return new Date(`${dateISO.slice(0, 10)}T12:00:00`)
}

// Formate une date en YYYY-MM-DD
function formatISO(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// Formate une date en français
function formatFrench(date) {
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

// Ajoute des jours à une date
function addDays(date, amount) {
  const result = new Date(date)
  result.setDate(result.getDate() + amount)
  return result
}

// --------------------------------------------------
// DATE ET HEURE ACTUELLES
// --------------------------------------------------

export function getTimeInfo() {
  return getDateTime()
}

// --------------------------------------------------
// CALCUL DE DATE
// --------------------------------------------------

export function calculateDate(days = 0) {
  const current = getCurrentDate()
  const result = addDays(current, days)

  return {
    dateISO: formatISO(result),
    date: formatFrench(result),
    offsetDays: days
  }
}

// --------------------------------------------------
// JOUR DE LA SEMAINE
// --------------------------------------------------

export function getWeekday(dateString) {
  const date = parseDate(dateString)

  if (!date) return null

  return {
    dateISO: formatISO(date),
    weekday: date.toLocaleDateString('fr-FR', {
      weekday: 'long'
    }),
    date: formatFrench(date)
  }
}

// --------------------------------------------------
// CONVERSION DES EXPRESSIONS TEMPORELLES
// --------------------------------------------------

export function resolveDate(expression) {
  if (typeof expression !== 'string' || !expression.trim()) {
    return null
  }

  const text = expression
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  const current = getCurrentDate()

  const relativeDays = {
    "aujourd'hui": 0,
    "aujourd hui": 0,
    "aujourd": 0,
    "demain": 1,
    "apres-demain": 2,
    "apres demain": 2,
    "hier": -1,
    "avant-hier": -2,
    "avant hier": -2
  }

  if (relativeDays[text] !== undefined) {
    return calculateDate(relativeDays[text])
  }

  // Dans X jours / il y a X jours
  let match = text.match(/dans\s+(\d+)\s+jours?/)

  if (match) return calculateDate(Number(match[1]))

  match = text.match(/il y a\s+(\d+)\s+jours?/)

  if (match) return calculateDate(-Number(match[1]))

  // Date précise au format JJ/MM/AAAA
  const numericDate = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)

  if (numericDate) {
    return getWeekday(
      `${numericDate[3]}-${numericDate[2].padStart(2, '0')}-${numericDate[1].padStart(2, '0')}`
    )
  }

  // Date ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return getWeekday(text)
  }

  return null
}

// --------------------------------------------------
// ANALYSE D'UNE PERIODE
// --------------------------------------------------

export function getDateRange(period) {
  const text = period
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  const current = getCurrentDate()

  let start
  let end

  if (text === 'cette semaine' || text === 'cette semaine-ci') {
    start = addDays(current, -((current.getDay() + 6) % 7))
    end = addDays(start, 6)
  }

  else if (text === 'semaine derniere' || text === 'la semaine derniere') {
    end = addDays(current, -((current.getDay() + 6) % 7) - 1)
    start = addDays(end, -6)
  }

  else if (text === 'semaine prochaine' || text === 'la semaine prochaine') {
    start = addDays(current, 7 - ((current.getDay() + 6) % 7))
    end = addDays(start, 6)
  }

  else if (text === 'ce mois-ci' || text === 'ce mois') {
    start = new Date(current.getFullYear(), current.getMonth(), 1, 12)
    end = new Date(current.getFullYear(), current.getMonth() + 1, 0, 12)
  }

  else if (text === 'mois dernier' || text === 'le mois dernier') {
    start = new Date(current.getFullYear(), current.getMonth() - 1, 1, 12)
    end = new Date(current.getFullYear(), current.getMonth(), 0, 12)
  }

  else if (text === 'mois prochain' || text === 'le mois prochain') {
    start = new Date(current.getFullYear(), current.getMonth() + 1, 1, 12)
    end = new Date(current.getFullYear(), current.getMonth() + 2, 0, 12)
  }

  else if (text === 'cette annee') {
    start = new Date(current.getFullYear(), 0, 1, 12)
    end = new Date(current.getFullYear(), 11, 31, 12)
  }

  else if (text === 'annee derniere' || text === "l'annee derniere") {
    start = new Date(current.getFullYear() - 1, 0, 1, 12)
    end = new Date(current.getFullYear() - 1, 11, 31, 12)
  }

  else {
    return null
  }

  return {
    type: 'range',
    startDate: formatISO(start),
    endDate: formatISO(end),
    startLabel: formatFrench(start),
    endLabel: formatFrench(end),
    reference: period
  }
}

// --------------------------------------------------
// DUREE ENTRE DEUX DATES
// --------------------------------------------------

export function getDateDifference(startDate, endDate) {
  const start = parseDate(startDate)
  const end = parseDate(endDate)

  if (!start || !end) return null

  const difference = Math.round(
    (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()))
    / 86400000
  )

  return {
    days: difference,
    weeks: Math.floor(Math.abs(difference) / 7),
    remainingDays: Math.abs(difference) % 7
  }
}

// --------------------------------------------------
// VALIDATION ET CONVERSION DES DATES
// --------------------------------------------------

function parseDate(value) {
  if (typeof value !== 'string') return null

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)

  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const date = new Date(year, month - 1, day, 12)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return date
}
