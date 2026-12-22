// Google Workspace (Calendar + Drive) in-memory OAuth token & REST API clients
// Plus Notion & Trello server-proxy clients.
// SECURITY: Google OAuth access token is kept ONLY in JS memory (never localStorage/sessionStorage).

let inMemoryGoogleAccessToken: string | null = null;
let tokenSetAtMs = 0;

export function setGoogleAccessToken(token: string | null): void {
  inMemoryGoogleAccessToken = token ? token.trim() : null;
  tokenSetAtMs = token ? Date.now() : 0;
}

export function getGoogleAccessToken(): string | null {
  // Google OAuth access tokens expire after ~3600s
  if (!inMemoryGoogleAccessToken) return null;
  if (Date.now() - tokenSetAtMs > 55 * 60 * 1000) {
    inMemoryGoogleAccessToken = null;
    return null;
  }
  return inMemoryGoogleAccessToken;
}

export function clearGoogleAccessToken(): void {
  inMemoryGoogleAccessToken = null;
  tokenSetAtMs = 0;
}

export interface GoogleCalendarEventSummary {
  id: string;
  summary: string;
  start: string;
  end: string;
  htmlLink?: string;
  hangoutLink?: string;
}

export async function listUpcomingGoogleCalendarEvents(
  maxResults = 8,
): Promise<GoogleCalendarEventSummary[]> {
  const token = getGoogleAccessToken();
  if (!token) {
    throw new Error('Google Calendar access is not connected yet. Click "Connect Google Workspace" first.');
  }
  const timeMin = encodeURIComponent(new Date().toISOString());
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&singleEvents=true&orderBy=startTime&maxResults=${maxResults}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearGoogleAccessToken();
    throw new Error('Google Workspace session expired. Please reconnect your Google account.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google Calendar error (${res.status}): ${text.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      htmlLink?: string;
      hangoutLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };
  return (data.items || []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || '(Untitled event)',
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    htmlLink: ev.htmlLink,
    hangoutLink: ev.hangoutLink,
  }));
}

export async function createGoogleCalendarEvent(params: {
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  attendeeEmails?: string[];
}): Promise<GoogleCalendarEventSummary> {
  const token = getGoogleAccessToken();
  if (!token) {
    throw new Error('Google Calendar access is not connected yet. Click "Connect Google Workspace" first.');
  }
  const url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: params.summary,
      description: params.description,
      start: { dateTime: params.startIso },
      end: { dateTime: params.endIso },
      ...(params.attendeeEmails && params.attendeeEmails.length > 0
        ? { attendees: params.attendeeEmails.map((email) => ({ email })) }
        : {}),
    }),
  });
  if (res.status === 401) {
    clearGoogleAccessToken();
    throw new Error('Google Workspace session expired. Please reconnect your Google account.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to create Calendar event (${res.status}): ${text.slice(0, 180)}`);
  }
  const ev = (await res.json()) as {
    id: string;
    summary?: string;
    htmlLink?: string;
    hangoutLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  };
  return {
    id: ev.id,
    summary: ev.summary || params.summary,
    start: ev.start?.dateTime || params.startIso,
    end: ev.end?.dateTime || params.endIso,
    htmlLink: ev.htmlLink,
    hangoutLink: ev.hangoutLink,
  };
}

export interface GoogleDriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
}

export async function listGoogleDriveFiles(pageSize = 10): Promise<GoogleDriveFileSummary[]> {
  const token = getGoogleAccessToken();
  if (!token) {
    throw new Error('Google Drive access is not connected yet. Click "Connect Google Workspace" first.');
  }
  const url = `https://www.googleapis.com/drive/v3/files?pageSize=${pageSize}&fields=files(id,name,mimeType,webViewLink,modifiedTime,size)&q=${encodeURIComponent(
    'trashed = false',
  )}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearGoogleAccessToken();
    throw new Error('Google Workspace session expired. Please reconnect your Google account.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google Drive error (${res.status}): ${text.slice(0, 180)}`);
  }
  const data = (await res.json()) as { files?: GoogleDriveFileSummary[] };
  return data.files || [];
}

export async function uploadTextFileToGoogleDrive(params: {
  name: string;
  content: string;
  mimeType?: string;
}): Promise<GoogleDriveFileSummary> {
  const token = getGoogleAccessToken();
  if (!token) {
    throw new Error('Google Drive access is not connected yet. Click "Connect Google Workspace" first.');
  }
  const boundary = `chatme_drive_${Date.now().toString(36)}`;
  const mimeType = params.mimeType || 'text/plain';
  const metadata = JSON.stringify({ name: params.name, mimeType });
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}\r\n\r\n` +
    `${params.content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  if (res.status === 401) {
    clearGoogleAccessToken();
    throw new Error('Google Workspace session expired. Please reconnect your Google account.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google Drive upload failed (${res.status}): ${text.slice(0, 180)}`);
  }
  return (await res.json()) as GoogleDriveFileSummary;
}
