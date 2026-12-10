
const GEO_URL = 'https://ipwho.is/'

async function getLocationData() {
  const response = await fetch(GEO_URL)

  if (!response.ok) {
    throw new Error('Service de localisation indisponible')
  }

  const data = await response.json()

  if (!data.success) {
    throw new Error('Localisation impossible')
  }

  return data
}

export async function getCountry() {
  const data = await getLocationData()

  return {
    country: data.country,
    countryCode: data.country_code
  }
}

export async function getCity() {
  const data = await getLocationData()

  return {
    city: data.city,
    region: data.region
  }
}



export async function getCoordinates() {
  const data = await getLocationData()

  return {
    latitude: data.latitude,
    longitude: data.longitude,
    accuracyRadius: data.accuracy_radius
  }
}

