import tls from 'node:tls';
const host = 'aws-1-ap-southeast-1.pooler.supabase.com';
const s = tls.connect({ host, port: 5432, servername: host, rejectUnauthorized: false }, () => {
  console.log('NODE TLS: connected, cipher=', s.getCipher()?.name, 'authorized=', s.authorized);
  s.end();
});
s.on('error', (e) => console.log('NODE TLS FAIL:', e.code, e.message));
setTimeout(() => { try { s.destroy(); } catch {} process.exit(0); }, 8000);
