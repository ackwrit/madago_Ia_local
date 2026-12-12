
import os from 'node:os'
import fs from 'node:fs'
import { AI_CONFIG } from '../../global/constante.js'

export function getSystemInfo() {
   const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  return {
    os: os.platform(),
    osVersion: os.release(),
    architecture: os.arch(),
    processor: os.cpus()[0].model,
    ramTotal: Math.round(total / (1024 ** 3) * 100) / 100,
    ramUsed: Math.round(used / (1024 ** 3) * 100) / 100,
    ramFree: Math.round(free / (1024 ** 3) * 100) / 100,

    ramUsagePercent: Math.round((used / total) * 100)
  }
}

export function getAIInfo(){
  return AI_CONFIG
}

// Informations sur le disque
export function getDiskInfo() {
  const stats = fs.statfsSync('/')

  const total = stats.blocks * stats.bsize
  const free = stats.bavail * stats.bsize
  const used = total - free

  const toGB = value =>
    Math.round(value / (1024 ** 3) * 100) / 100

  return {
    total: toGB(total),
    used: toGB(used),
    free: toGB(free)
  }
}

// Date et heure locales
export function getDateTime() {
  const now = new Date()

  const weekday = now.toLocaleDateString('fr-FR', {
    weekday: 'long'
  })

  const date = now.toLocaleDateString('fr-FR')

  return {
    weekday: weekday,
    dayOfWeek: now.getDay(),
    date: date,
    fullDate: `${weekday} ${date}`,
    dateISO: now.toISOString(),
    time: now.toLocaleTimeString('fr-FR'),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
  }
}


