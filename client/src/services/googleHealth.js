const clientId = import.meta.env.VITE_GOOGLE_HEALTH_CLIENT_ID;
const scopes = ['activity_and_fitness', 'nutrition'].map((name) =>
  'https://www.googleapis.com/auth/googlehealth.' + name + '.readonly').join(' ');

export function loadHealthLogin() {
  if (!clientId || document.querySelector('script[data-health-login]')) return;
  const script = document.createElement('script');
  script.dataset.healthLogin = 'true';
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onerror = () => script.remove();
  document.head.append(script);
}

function authorize() {
  if (!clientId) throw new Error('Chưa cấu hình VITE_GOOGLE_HEALTH_CLIENT_ID.');
  if (!window.google?.accounts?.oauth2) throw new Error('Chưa tải được đăng nhập Google.');
  return new Promise((resolve, reject) => {
    window.google.accounts.oauth2.initTokenClient({
      client_id: clientId, scope: scopes,
      callback: (result) => result.access_token ? resolve(result.access_token) : reject(new Error('Chưa được cấp quyền đọc dữ liệu sức khỏe.')),
      error_callback: () => reject(new Error('Đã đóng cửa sổ cấp quyền.')),
    }).requestAccessToken();
  });
}

export async function syncGoogleHealth(date) {
  const token = await authorize();
  const start = new Date(date + 'T00:00:00Z');
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  const boundary = (d) => ({ date: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }, time: {} });
  async function read(type) {
    const res = await fetch('https://health.googleapis.com/v4/users/me/dataTypes/' + type + '/dataPoints:dailyRollUp', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ range: { start: boundary(start), end: boundary(end) }, windowSizeDays: 1 }),
    });
    if (!res.ok) throw new Error('Google Health chưa trả dữ liệu (' + res.status + ').');
    return (await res.json()).rollupDataPoints?.[0];
  }
  const [movement, energy, nutrition] = await Promise.all(['steps', 'active-energy-burned', 'nutrition-log'].map(read));
  if (!movement && !energy && !nutrition) throw new Error('Chưa có dữ liệu cho ngày đã chọn.');
  return { connected: true, providerId: 'google_health', syncedDate: date, lastSyncedAt: new Date().toISOString(),
    steps: Number(movement?.steps?.countSum ?? 0), activeCaloriesBurned: Math.round(energy?.activeEnergyBurned?.kcalSum ?? 0),
    intake: nutrition?.nutritionLog?.energy?.kcalSum ?? null };
}
