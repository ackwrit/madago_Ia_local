
import os from 'node:os'
import fs from 'node:fs'

export function getSystemInfo() {
  return {
    os: os.platform(),
    osVersion: os.release(),
    architecture: os.arch(),
    processor: os.cpus()[0].model,
    ramTotal: Math.round(
      os.totalmem() / (1024 ** 3) * 100
    ) / 100
  }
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

  return {
    date: now.toLocaleDateString('fr-FR'),
    time: now.toLocaleTimeString('fr-FR'),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
  }
}


