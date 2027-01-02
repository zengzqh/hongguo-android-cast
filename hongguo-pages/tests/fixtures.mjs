import { handleApi } from '../api/handler.mjs';

export const TEST_PASSWORD = 'StrongPass123!';
export const ORIGIN = 'https://web.example';

export async function fixtureSession(password = TEST_PASSWORD) {
  const request = new Request(`${ORIGIN}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ password }) });
  const response = await handleApi(request, { env: { SITE_PASSWORD: password } });
  if (response.status !== 200) throw new Error(`Fixture login failed: ${response.status}`);
  const cookie = response.headers.get('set-cookie')?.split(';')[0], data = await response.json();
  if (!cookie || !data.user?.id) throw new Error('Fixture did not return a session');
  return { cookie, user: data.user };
}
