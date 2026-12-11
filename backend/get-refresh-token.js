/**
 * One-time sign-in: gets the refresh token the Cloud Run function uses to act as a
 * company Google user. Run it yourself, in your own terminal:
 *
 *   cd backend
 *   npm install
 *   node get-refresh-token.js path/to/client_secret.json
 *
 * Your browser opens Google sign-in. Sign in with the account that should own the
 * invoice files (ideally a shared account such as invoices@..., not a personal one),
 * approve Drive + Sheets access. The three credentials are saved to backend/.secrets/
 * (gitignored) for the Secret Manager step in the README. Delete that folder
 * afterwards, and never commit or share its contents.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { OAuth2Client } = require('google-auth-library');

const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/spreadsheets',
];

const file = process.argv[2] || path.join(__dirname, 'oauth-client.json');
if (!fs.existsSync(file)) {
  console.error(`OAuth client file not found: ${file}\nDownload it from Google Cloud Console > APIs & Services > Credentials.`);
  process.exit(1);
}
const json = JSON.parse(fs.readFileSync(file, 'utf8'));
const creds = json.installed || json.web;
if (!creds) {
  console.error('That file is not an OAuth client JSON. Create an OAuth client of type "Desktop app".');
  process.exit(1);
}

const openInBrowser = (url) => {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
};

let client;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const code = url.searchParams.get('code');
  if (!code) {
    res.end(url.searchParams.get('error') ? `Sign-in failed: ${url.searchParams.get('error')}` : 'Waiting for Google sign-in…');
    return;
  }
  try {
    const { tokens } = await client.getToken(code);
    res.end('Done. You can close this tab and go back to the terminal.');
    if (!tokens.refresh_token) {
      console.error('\nGoogle did not return a refresh token. Remove the app at https://myaccount.google.com/permissions and run this again.');
    } else {
      const dir = path.join(__dirname, '.secrets');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'client-id'), creds.client_id);
      fs.writeFileSync(path.join(dir, 'client-secret'), creds.client_secret);
      fs.writeFileSync(path.join(dir, 'refresh-token'), tokens.refresh_token);
      console.log(`\nSigned in. Credentials saved to ${dir}\nNext: the Secret Manager step in the README.`);
    }
  } catch (err) {
    res.end('Sign-in failed, see the terminal.');
    console.error('Token exchange failed:', err.message);
  } finally {
    server.close();
  }
});

server.listen(0, '127.0.0.1', () => {
  const redirect = `http://127.0.0.1:${server.address().port}`;
  client = new OAuth2Client(creds.client_id, creds.client_secret, redirect);
  const authUrl = client.generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: SCOPES });
  console.log('Opening Google sign-in in your browser. If it does not open, visit:\n');
  console.log(authUrl, '\n');
  openInBrowser(authUrl);
});
