import clearDay from '@meteocons/svg/fill/clear-day.svg'
import partlyCloudyDay from '@meteocons/svg/fill/partly-cloudy-day.svg'
import overcast from '@meteocons/svg/fill/overcast.svg'
import fog from '@meteocons/svg/fill/fog.svg'

import drizzle from '@meteocons/svg/fill/drizzle.svg'
import extremeDrizzle from '@meteocons/svg/fill/extreme-drizzle.svg'

import rain from '@meteocons/svg/fill/rain.svg'
import overcastRain from '@meteocons/svg/fill/overcast-rain.svg'
import extremeRain from '@meteocons/svg/fill/extreme-rain.svg'

import sleet from '@meteocons/svg/fill/sleet.svg'

import snow from '@meteocons/svg/fill/snow.svg'
import extremeSnow from '@meteocons/svg/fill/extreme-snow.svg'

import thunderstorms from '@meteocons/svg/fill/thunderstorms.svg'
import thunderstormsExtreme from '@meteocons/svg/fill/thunderstorms-extreme.svg'

import notAvailable from '@meteocons/svg/fill/not-available.svg'

export function getWeatherImage(code) {
    const images = {
        // Ciel
        0: clearDay,
        1: clearDay,
        2: partlyCloudyDay,
        3: overcast,

        // Brouillard
        45: fog,
        48: fog,

        // Bruine
        51: drizzle,
        53: drizzle,
        55: extremeDrizzle,

        // Bruine verglaçante
        56: sleet,
        57: sleet,

        // Pluie
        61: rain,
        63: overcastRain,
        65: extremeRain,

        // Pluie verglaçante
        66: sleet,
        67: sleet,

        // Neige
        71: snow,
        73: snow,
        75: extremeSnow,
        77: snow,

        // Averses
        80: rain,
        81: overcastRain,
        82: extremeRain,

        // Averses de neige
        85: snow,
        86: extremeSnow,

        // Orages
        95: thunderstorms,
        96: thunderstormsExtreme,
        99: thunderstormsExtreme
    }

    return images[code] || notAvailable
}