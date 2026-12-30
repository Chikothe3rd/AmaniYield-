/** Sends an SMS through Africa's Talking, or prints it when no account is set up. */
export async function sendSms(to: string, message: string): Promise<boolean> {
  const { AT_USERNAME, AT_API_KEY } = process.env
  if (!AT_USERNAME || !AT_API_KEY) {
    console.log(`SMS to ${to}: ${message}`)
    return false
  }
  try {
    const response = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: { apiKey: AT_API_KEY, Accept: 'application/json' },
      body: new URLSearchParams({ username: AT_USERNAME, to, message }),
    })
    return response.ok
  } catch (error) {
    console.error('SMS failed:', error)
    return false
  }
}
