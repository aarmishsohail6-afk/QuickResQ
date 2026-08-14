import nodemailer from 'nodemailer'

const NAVY = '#232762'    // --color-navy-deep
const ORANGE = '#EF820F'  // --color-brand-primary (was wrongly using the hover shade B85202)
const ORANGE_DARK = '#B85202' // --color-brand-primary-hover, kept only for subtle secondary use
const RED = '#991B1B'     // --color-brand-danger
const BLUE = '#5276B7'    // --color-link-blue
const WHITE = '#FFFFFF'

const SERVICE_DISPLAY_NAMES = {
  fire: 'Fire Brigade',
  police: 'Police Team',
  ambulance: 'Ambulance',
  hospital: 'Ambulance',
}

function getServiceDisplayName(type) {
  if (!type) return 'Emergency Service'
  return SERVICE_DISPLAY_NAMES[type.toLowerCase()] || type
}

async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=0&accept-language=en`,
      {
        headers: {
          'User-Agent': 'QuickResQ-Emergency-App/1.0 (contact: responsible.boy1@gmail.com)',
          'Accept-Language': 'en',
        },
      }
    )
    if (!res.ok) throw new Error('Reverse geocode failed')
    const data = await res.json()
    return data.display_name || `${lat}, ${lng}`
  } catch (err) {
    console.warn('Reverse geocoding failed, falling back to coordinates:', err)
    return `${lat}, ${lng}`
  }
}

/**
 * Resolves the location to show in the email.
 * Priority: 1) user's saved location (Settings)  2) live GPS lat/lng  3) unavailable
 */
async function resolveLocation({ savedLocation, lat, lng }) {
  if (savedLocation && (savedLocation.address || (savedLocation.lat != null && savedLocation.lng != null))) {
    const locationText = savedLocation.address
      ? savedLocation.address
      : await reverseGeocode(savedLocation.lat, savedLocation.lng)

    const mapLink =
      savedLocation.lat != null && savedLocation.lng != null
        ? `https://www.google.com/maps?q=${savedLocation.lat},${savedLocation.lng}`
        : savedLocation.mapLink || null

    return { locationText, mapLink, source: 'saved' }
  }

  if (lat != null && lng != null) {
    const locationText = await reverseGeocode(lat, lng)
    const mapLink = `https://www.google.com/maps?q=${lat},${lng}`
    return { locationText, mapLink, source: 'gps' }
  }

  return { locationText: 'Location unavailable', mapLink: null, source: 'none' }
}

function buildEmailHtml({ userName, serviceLabelText, isMultiple, locationText, mapLink, etaMinutes }) {
  return `
  <div style="margin:0; padding:0; background-color:#F3F8FF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F3F8FF; padding: 40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px; background:${NAVY}; border-radius:20px; overflow:hidden; box-shadow:0 10px 34px rgba(0,0,0,0.18);">

            <tr>
              <td style="background-color:${NAVY}; padding:32px 36px 24px 36px;">
                <span style="font-size:30px; font-weight:900; letter-spacing:-0.5px;">
                  <span style="color:${ORANGE};">Quick</span><span style="color:${WHITE};">Res</span><span style="color:${ORANGE};">Q</span>
                </span>
              </td>
            </tr>

            <tr>
              <td style="background-color:${WHITE}; padding:18px 36px;">
                <p style="margin:0; font-size:14px; font-weight:700; color:${RED}; text-transform:uppercase; letter-spacing:0.4px;">
                  ⚠ Emergency Alert
                </p>
              </td>
            </tr>

            <tr>
              <td style="background-color:${NAVY}; padding:36px;">
                <p style="margin:0 0 22px 0; font-size:18px; line-height:1.6; color:${WHITE};">
                  <strong style="color:${ORANGE};">${escapeHtml(userName)}</strong> has just booked
                  ${isMultiple ? 'the following services' : 'a'}
                  <strong style="color:${ORANGE};">${escapeHtml(serviceLabelText)}</strong>.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F3F8FF; border:1px solid #DCE7FA; border-radius:14px; margin-bottom:22px;">
                  <tr>
                    <td style="padding:20px 22px;">
                      <p style="margin:0 0 6px 0; font-size:12px; font-weight:700; color:${BLUE}; text-transform:uppercase; letter-spacing:0.4px;">Location</p>
                      <p style="margin:0; font-size:15px; color:${NAVY}; line-height:1.6;">${escapeHtml(locationText)}</p>
                      ${mapLink ? `<a href="${mapLink}" style="display:inline-block; margin-top:12px; font-size:14px; font-weight:600; color:${BLUE}; text-decoration:underline;">View on Google Maps →</a>` : ''}
                    </td>
                  </tr>
                </table>

                ${etaMinutes != null && etaMinutes !== '—' ? `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${WHITE}; border-radius:14px; margin-bottom:22px;">
                  <tr>
                    <td style="padding:16px 22px;">
                      <p style="margin:0; font-size:14px; color:#166534;"><strong>Estimated arrival:</strong> ${escapeHtml(String(etaMinutes))} min</p>
                    </td>
                  </tr>
                </table>` : ''}

                <p style="margin:0; font-size:16px; font-weight:700; color:${ORANGE}; line-height:1.5;">
                  The user may need your help.
                </p>
              </td>
            </tr>

            <tr>
              <td style="background-color:${NAVY}; padding:22px 36px; border-top:1px solid rgba(255,255,255,0.12);">
                <p style="margin:0; font-size:12px; color:rgba(255,255,255,0.6); line-height:1.5;">
                  This is an automated alert sent by QuickResQ on behalf of ${escapeHtml(userName)} because you're listed as their emergency contact.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </div>
  `
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

let cachedTransporter = null
function getTransporter() {
  if (cachedTransporter) return cachedTransporter
  cachedTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  })
  return cachedTransporter
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const {
    contacts,
    userName,
    emergencyType,     // backward-compatible single-service field
    emergencyTypes,    // array of services booked together
    lat,
    lng,
    etaMinutes,
    savedLocation,      // { address, lat, lng, mapLink } from user Settings
  } = req.body || {}

  const validContacts = Array.isArray(contacts)
    ? contacts.filter((c) => c && c.email && c.email.trim())
    : []

  const services = Array.isArray(emergencyTypes) && emergencyTypes.length
    ? emergencyTypes
    : emergencyType
    ? [emergencyType]
    : []

  if (validContacts.length === 0 || services.length === 0) {
    return res.status(400).json({ error: 'Missing required fields.' })
  }

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error('GMAIL_USER / GMAIL_APP_PASSWORD not configured')
    return res.status(500).json({ error: 'Email sending is not configured.' })
  }

  try {
    const { locationText, mapLink } = await resolveLocation({ savedLocation, lat, lng })

    const displayUserName = userName || 'A QuickResQ user'
    const serviceLabels = services.map(getServiceDisplayName)
    const uniqueLabels = [...new Set(serviceLabels)]
    const serviceLabelText = uniqueLabels.join(', ')
    const isMultiple = uniqueLabels.length > 1

    const html = buildEmailHtml({
      userName: displayUserName,
      serviceLabelText,
      isMultiple,
      locationText,
      mapLink,
      etaMinutes,
    })

    const text = `${displayUserName} has just booked ${isMultiple ? 'the following services' : 'a'} ${serviceLabelText}.\n\nLocation: ${locationText}\n\nThe user may need your help.`

    const transporter = getTransporter()

    // ONE email per contact, covering ALL booked services
    const results = await Promise.allSettled(
      validContacts.map((contact) =>
        transporter.sendMail({
          from: `"QuickResQ Alerts" <${process.env.GMAIL_USER}>`,
          to: contact.email.trim(),
          subject: isMultiple ? 'QuickResQ Alert! Multiple services booked' : 'QuickResQ Alert!',
          text,
          html,
        })
      )
    )

    const sentCount = results.filter((r) => r.status === 'fulfilled').length
    const failedCount = results.length - sentCount

    if (sentCount === 0) {
      return res.status(500).json({ error: 'Failed to send to any contact.', sentCount, failedCount })
    }

    return res.status(200).json({ success: true, sentCount, failedCount, total: validContacts.length })
  } catch (err) {
    console.error('Error sending emergency emails:', err)
    return res.status(500).json({ error: 'Something went wrong sending the notification.' })
  }
}