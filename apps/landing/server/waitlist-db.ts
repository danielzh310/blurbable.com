import { readFileSync } from 'node:fs';
import { Pool } from 'pg';

let pool: Pool | undefined;

function connect(connectionString: string) {
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Invalid database configuration');
  }

  // Use verified TLS for Supabase even when the integration supplies sslmode.
  // Only a loopback test database can use a plain local socket.
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  // Supabase's shared pooler uses its own CA. Trust it only for this connection.
  const ca = url.hostname.endsWith('.pooler.supabase.com')
    ? readFileSync(new URL('./supabase-root-2021.crt', import.meta.url), 'utf8')
    : undefined;
  url.search = '';
  const connections = new Pool({
    connectionString: url.toString(),
    ssl: local ? false : { ca, rejectUnauthorized: true },
    max: 2,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 5000,
    query_timeout: 8000,
    allowExitOnIdle: true,
  });
  connections.on('error', () => {
    console.error('Waitlist database connection interrupted');
  });
  return connections;
}

export function database() {
  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) throw new Error('Missing database configuration');
  pool ??= connect(connectionString);
  return pool;
}

// Vite can restart in the same process after editing a server module.
export async function closeDatabase() {
  const connections = pool;
  pool = undefined;
  await connections?.end();
}
