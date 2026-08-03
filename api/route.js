export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  console.log('ORS_API_KEY present:', !!process.env.ORS_API_KEY)
console.log('ORS_API_KEY length:', process.env.ORS_API_KEY?.length)

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { coordinates } = req.body

  if (!coordinates || !Array.isArray(coordinates) || coordinates.length < 2) {
    return res.status(400).json({ error: 'coordinates array with at least 2 points is required' })
  }

  try {
    console.log('Key being sent:', process.env.ORS_API_KEY ? process.env.ORS_API_KEY.slice(0, 8) + '...' : 'UNDEFINED')
    const orsRes = await fetch(
      'https://api.openrouteservice.org/v2/directions/driving-car/geojson',
      {
        method: 'POST',
        headers: {
          Authorization: process.env.ORS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ coordinates }),
      }
    )

    const data = await orsRes.json()

    if (!orsRes.ok) {
      return res.status(orsRes.status).json({ error: data })
    }

    return res.status(200).json(data)
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
}