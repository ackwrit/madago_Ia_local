
import {
    getCoordinates,
    getCity
} from "../../electron/agents/location-agent.js";

import {
    resolveDate
} from "../../electron/agents/time-agent.js";

function getWeatherDescription(code) {
    const descriptions = {
        0: "Ciel dégagé",
        1: "Principalement dégagé",
        2: "Partiellement nuageux",
        3: "Couvert",
        45: "Brouillard",
        48: "Brouillard givrant",
        51: "Bruine légère",
        53: "Bruine modérée",
        55: "Bruine dense",
        56: "Bruine verglaçante légère",
        57: "Bruine verglaçante dense",
        61: "Pluie faible",
        63: "Pluie modérée",
        65: "Pluie forte",
        66: "Pluie verglaçante légère",
        67: "Pluie verglaçante forte",
        71: "Chute de neige faible",
        73: "Chute de neige modérée",
        75: "Chute de neige forte",
        77: "Grains de neige",
        80: "Averses faibles",
        81: "Averses modérées",
        82: "Averses violentes",
        85: "Averses de neige faibles",
        86: "Averses de neige fortes",
        95: "Orage",
        96: "Orage avec grêle légère",
        99: "Orage avec grêle forte"
    };

    return descriptions[code] || "Conditions météorologiques inconnues";
}

export async function getMeteo(dateExpression = "aujourd'hui") {
    try {
        // Résolution de la date demandée
        const target = resolveDate(dateExpression);

        if (!target || !target.dateISO) {
            throw new Error(
                `Date non comprise : ${dateExpression}`
            );
        }

        // Récupération de la localisation
        const coordinates = await getCoordinates();
        const city = await getCity();

        if (
            coordinates.latitude == null ||
            coordinates.longitude == null
        ) {
            throw new Error("Coordonnées GPS introuvables");
        }

        // Préparation des paramètres Open-Meteo
        const params = new URLSearchParams({
            latitude: coordinates.latitude,
            longitude: coordinates.longitude,
            current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
            daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
            timezone: "auto",
            forecast_days: "16"
        });

        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?${params}`
        );

        if (!response.ok) {
            throw new Error("Erreur API Open-Meteo");
        }

        const result = await response.json();

        // Recherche de la journée demandée
        const index = result.daily.time.indexOf(target.dateISO);

        if (index === -1) {
            throw new Error(
                `Prévisions indisponibles pour le ${target.dateISO}`
            );
        }

        const current = result.current;
        const daily = result.daily;
        console.log("Date demandée :", target.dateISO);
        console.log("Date récupérée :", result.daily.time[index]);

        return {
            location: city,

            coordinates: {
                latitude: coordinates.latitude,
                longitude: coordinates.longitude
            },

            requestedDate: {
                expression: dateExpression,
                date: target.date,
                dateISO: target.dateISO
            },

            // Météo actuelle
            current: {
                temperature: current.temperature_2m,
                apparentTemperature: current.apparent_temperature,
                humidity: current.relative_humidity_2m,
                precipitation: current.precipitation,
                windSpeed: current.wind_speed_10m,
                weatherCode: current.weather_code,
                description: getWeatherDescription(current.weather_code)
            },

            // Prévisions du jour demandé
            forecast: {
                date: daily.time[index],
                temperatureMax: daily.temperature_2m_max[index],
                temperatureMin: daily.temperature_2m_min[index],
                precipitationProbability:
                    daily.precipitation_probability_max[index],
                weatherCode: daily.weather_code[index],
                description: getWeatherDescription(
                    daily.weather_code[index]
                )
            },

            // Conservation des données quotidiennes
            daily: {
                dates: daily.time,
                temperatureMax: daily.temperature_2m_max,
                temperatureMin: daily.temperature_2m_min,
                precipitationProbability:
                    daily.precipitation_probability_max
            },

            timezone: result.timezone
        };

    } catch (error) {
        console.error("Erreur météo :", error);
        return null;
    }
}
