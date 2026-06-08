import { google } from 'googleapis';

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }

  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
    ? 'depl ' + process.env.WEB_REPL_RENEWAL
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-mail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Gmail not connected');
  }
  return accessToken;
}

async function getGmailClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

/** Sender display name for all outgoing mail. Set the same in Google Account → Personal info → Name so Gmail doesn’t show your username. */
const SENDER_DISPLAY_NAME = 'Wilson Wye';

const CRLF = '\r\n';

/** Encode header value in UTF-8 so special characters (e.g. em-dash) don't get garbled. */
function encodeSubjectUtf8(subject: string): string {
  if (!subject || /^[\x00-\x7F]*$/.test(subject)) return subject;
  const base64 = Buffer.from(subject, 'utf8').toString('base64');
  return `=?UTF-8?B?${base64}?=`;
}

export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  options?: { fromDisplayName?: string },
): Promise<void> {
  const gmail = await getGmailClient();

  const fromName = options?.fromDisplayName?.trim() || SENDER_DISPLAY_NAME;
  let fromHeader = fromName;
  try {
    const profile = await gmail.users.getProfile({ userId: 'me' });
    const emailAddress = (profile.data as { emailAddress?: string }).emailAddress;
    if (emailAddress) {
      fromHeader = `"${fromName.replace(/"/g, '\\"')}" <${emailAddress}>`;
    }
  } catch {
    // If we can't get profile, use name only (some clients may still show it)
  }

  const subjectEncoded = encodeSubjectUtf8(subject);
  const message = [
    `From: ${fromHeader}`,
    `To: ${to}`,
    `Subject: ${subjectEncoded}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    '',
    body
  ].join(CRLF);

  const encodedMessage = Buffer.from(message, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedMessage
    }
  });
}

export async function isGmailConfigured(): Promise<boolean> {
  try {
    await getAccessToken();
    return true;
  } catch {
    return false;
  }
}
