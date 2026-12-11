// Downloads the OpenAPI documents of the running services into openapi/, ready for `npm run api:generate`.
// Start the backend first (Aspire AppHost, or `dotnet run` per service in Development).
// Override the service addresses with IDENTITY_URL, FLEET_URL, TRIP_URL, BOOKING_URL, PAYMENT_URL, NOTIFICATION_URL and REPORTING_URL.
import { writeFile } from 'node:fs/promises';

const services = {
  identity: process.env.IDENTITY_URL ?? 'http://localhost:5101',
  fleet: process.env.FLEET_URL ?? 'http://localhost:5102',
  trip: process.env.TRIP_URL ?? 'http://localhost:5103',
  booking: process.env.BOOKING_URL ?? 'http://localhost:5104',
  payment: process.env.PAYMENT_URL ?? 'http://localhost:5105',
  notification: process.env.NOTIFICATION_URL ?? 'http://localhost:5107',
  reporting: process.env.REPORTING_URL ?? 'http://localhost:5108',
};

let failed = false;
for (const [name, baseUrl] of Object.entries(services)) {
  const url = `${baseUrl}/swagger/v1/swagger.json`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const document = await response.json();
    await writeFile(`openapi/${name}.json`, `${JSON.stringify(document, null, 2)}\n`);
    console.log(`openapi/${name}.json ← ${url}`);
  } catch (error) {
    failed = true;
    console.error(
      `${name}: could not read ${url} (${error.message}). Is the service running in Development?`,
    );
  }
}

process.exit(failed ? 1 : 0);
