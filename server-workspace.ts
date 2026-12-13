import { Type, type FunctionDeclaration } from '@google/genai';

export type WorkspaceServiceId =
  | 'calendar'
  | 'gmail'
  | 'drive'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'forms'
  | 'tasks'
  | 'contacts'
  | 'meet'
  | 'classroom';

export interface WorkspaceToolMetadata {
  action: string;
  service: WorkspaceServiceId;
  mutating: boolean;
  title: string;
}

export interface PendingWorkspaceAction {
  id: string;
  service: WorkspaceServiceId;
  action: string;
  title: string;
  summary: string;
  params: Record<string, unknown>;
}

export const WORKSPACE_TOOL_META: Record<string, WorkspaceToolMetadata> = {
  calendar_list_events: {
    action: 'calendar_list_events',
    service: 'calendar',
    mutating: false,
    title: 'List Calendar Events',
  },
  calendar_create_event: {
    action: 'calendar_create_event',
    service: 'calendar',
    mutating: true,
    title: 'Create Calendar Event',
  },
  calendar_delete_event: {
    action: 'calendar_delete_event',
    service: 'calendar',
    mutating: true,
    title: 'Delete Calendar Event',
  },
  gmail_list_messages: {
    action: 'gmail_list_messages',
    service: 'gmail',
    mutating: false,
    title: 'Read Gmail Messages',
  },
  gmail_send_email: {
    action: 'gmail_send_email',
    service: 'gmail',
    mutating: true,
    title: 'Send Email via Gmail',
  },
  gmail_trash_message: {
    action: 'gmail_trash_message',
    service: 'gmail',
    mutating: true,
    title: 'Move Gmail Message to Trash',
  },
  drive_search_files: {
    action: 'drive_search_files',
    service: 'drive',
    mutating: false,
    title: 'Search Google Drive',
  },
  drive_trash_file: {
    action: 'drive_trash_file',
    service: 'drive',
    mutating: true,
    title: 'Move Drive File to Trash',
  },
  docs_read_document: {
    action: 'docs_read_document',
    service: 'docs',
    mutating: false,
    title: 'Read Google Doc',
  },
  docs_create_document: {
    action: 'docs_create_document',
    service: 'docs',
    mutating: true,
    title: 'Create Google Doc',
  },
  docs_append_text: {
    action: 'docs_append_text',
    service: 'docs',
    mutating: true,
    title: 'Append Text to Google Doc',
  },
  sheets_read_spreadsheet: {
    action: 'sheets_read_spreadsheet',
    service: 'sheets',
    mutating: false,
    title: 'Read Google Sheet',
  },
  sheets_create_spreadsheet: {
    action: 'sheets_create_spreadsheet',
    service: 'sheets',
    mutating: true,
    title: 'Create Google Sheet',
  },
  sheets_append_rows: {
    action: 'sheets_append_rows',
    service: 'sheets',
    mutating: true,
    title: 'Append Rows to Google Sheet',
  },
  slides_read_presentation: {
    action: 'slides_read_presentation',
    service: 'slides',
    mutating: false,
    title: 'Read Google Slides',
  },
  slides_create_presentation: {
    action: 'slides_create_presentation',
    service: 'slides',
    mutating: true,
    title: 'Create Google Slides Deck',
  },
  forms_get_form: {
    action: 'forms_get_form',
    service: 'forms',
    mutating: false,
    title: 'Read Google Form & Responses',
  },
  forms_create_form: {
    action: 'forms_create_form',
    service: 'forms',
    mutating: true,
    title: 'Create Google Form',
  },
  tasks_list_items: {
    action: 'tasks_list_items',
    service: 'tasks',
    mutating: false,
    title: 'List Google Tasks',
  },
  tasks_create_task: {
    action: 'tasks_create_task',
    service: 'tasks',
    mutating: true,
    title: 'Create Google Task',
  },
  tasks_complete_task: {
    action: 'tasks_complete_task',
    service: 'tasks',
    mutating: true,
    title: 'Complete Google Task',
  },
  tasks_delete_task: {
    action: 'tasks_delete_task',
    service: 'tasks',
    mutating: true,
    title: 'Delete Google Task',
  },
  contacts_search: {
    action: 'contacts_search',
    service: 'contacts',
    mutating: false,
    title: 'Search Google Contacts',
  },
  contacts_create_contact: {
    action: 'contacts_create_contact',
    service: 'contacts',
    mutating: true,
    title: 'Create Google Contact',
  },
  meet_list_recent_conferences: {
    action: 'meet_list_recent_conferences',
    service: 'meet',
    mutating: false,
    title: 'List Recent Google Meet Calls',
  },
  meet_create_space: {
    action: 'meet_create_space',
    service: 'meet',
    mutating: true,
    title: 'Create Google Meet Space',
  },
  classroom_list_courses: {
    action: 'classroom_list_courses',
    service: 'classroom',
    mutating: false,
    title: 'List Google Classroom Courses',
  },
};

export const WORKSPACE_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'calendar_list_events',
    description: 'List upcoming Google Calendar events from the user primary calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Optional search filter for event title or notes.' },
        maxResults: { type: Type.NUMBER, description: 'Max events to return (default 10).' },
      },
    },
  },
  {
    name: 'calendar_create_event',
    description: 'Queue creation of a new Google Calendar event (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: 'Event title.' },
        startIso: { type: Type.STRING, description: 'ISO-8601 start timestamp, e.g. 2026-12-14T10:00:00Z.' },
        endIso: { type: Type.STRING, description: 'ISO-8601 end timestamp.' },
        description: { type: Type.STRING },
        location: { type: Type.STRING },
      },
      required: ['summary', 'startIso', 'endIso'],
    },
  },
  {
    name: 'calendar_delete_event',
    description: 'Queue deletion of a Google Calendar event (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventId: { type: Type.STRING },
        summary: { type: Type.STRING },
      },
      required: ['eventId'],
    },
  },
  {
    name: 'gmail_list_messages',
    description: 'Search and read recent Gmail message subjects, senders, dates, and snippets.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Gmail search query, e.g. is:unread or from:boss.' },
        maxResults: { type: Type.NUMBER, description: 'Max messages to inspect (default 8).' },
      },
    },
  },
  {
    name: 'gmail_send_email',
    description: 'Queue sending an email via Gmail (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: { type: Type.STRING, description: 'Recipient email address.' },
        subject: { type: Type.STRING },
        body: { type: Type.STRING },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'drive_search_files',
    description: 'Search files, Docs, Sheets, Slides, and Forms in Google Drive.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Search text matching file name.' },
        pageSize: { type: Type.NUMBER, description: 'Number of files to list (default 12).' },
      },
    },
  },
  {
    name: 'docs_read_document',
    description: 'Read text contents from a Google Docs document by documentId.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        documentId: { type: Type.STRING },
      },
      required: ['documentId'],
    },
  },
  {
    name: 'docs_create_document',
    description: 'Queue creation of a new Google Doc (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        initialText: { type: Type.STRING },
      },
      required: ['title'],
    },
  },
  {
    name: 'sheets_read_spreadsheet',
    description: 'Inspect sheet tab names and read cell values from a Google Sheets spreadsheet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        spreadsheetId: { type: Type.STRING },
        range: { type: Type.STRING, description: 'Optional A1 notation range; defaults to the first actual tab.' },
      },
      required: ['spreadsheetId'],
    },
  },
  {
    name: 'sheets_create_spreadsheet',
    description: 'Queue creation of a new Google Sheet (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
      },
      required: ['title'],
    },
  },
  {
    name: 'slides_read_presentation',
    description: 'Read slide titles and text from a Google Slides presentation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        presentationId: { type: Type.STRING },
      },
      required: ['presentationId'],
    },
  },
  {
    name: 'slides_create_presentation',
    description: 'Queue creation of a new Google Slides deck (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
      },
      required: ['title'],
    },
  },
  {
    name: 'forms_get_form',
    description: 'Read questions and recent responses from a Google Form.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        formId: { type: Type.STRING },
      },
      required: ['formId'],
    },
  },
  {
    name: 'forms_create_form',
    description: 'Queue creation of a new Google Form (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
      },
      required: ['title'],
    },
  },
  {
    name: 'tasks_list_items',
    description: 'List the user Google Tasks lists and active tasks.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        showCompleted: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'tasks_create_task',
    description: 'Queue creation of a new Google Task (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        notes: { type: Type.STRING },
        dueIso: { type: Type.STRING },
      },
      required: ['title'],
    },
  },
  {
    name: 'contacts_search',
    description: 'Search Google Contacts by name or email, or list recent contacts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
      },
    },
  },
  {
    name: 'meet_list_recent_conferences',
    description: 'List recent Google Meet conference records.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pageSize: { type: Type.NUMBER },
      },
    },
  },
  {
    name: 'meet_create_space',
    description: 'Queue creation of an instant Google Meet meeting link (requires explicit user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        label: { type: Type.STRING },
      },
    },
  },
  {
    name: 'classroom_list_courses',
    description: 'List active Google Classroom courses, announcements, and coursework.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pageSize: { type: Type.NUMBER },
      },
    },
  },
];

export function describePendingAction(
  action: string,
  params: Record<string, unknown>
): PendingWorkspaceAction {
  const meta = WORKSPACE_TOOL_META[action];
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let summary = `${meta?.title || action}`;

  switch (action) {
    case 'gmail_send_email':
      summary = `Send email to "${String(params.to || '')}" with subject "${String(params.subject || '')}"`;
      break;
    case 'gmail_trash_message':
      summary = `Move Gmail message (${String(params.subject || params.messageId || '')}) to Trash`;
      break;
    case 'calendar_create_event':
      summary = `Create calendar event "${String(params.summary || 'Untitled')}" starting ${String(params.startIso || '')}`;
      break;
    case 'calendar_delete_event':
      summary = `Delete calendar event "${String(params.summary || params.eventId || '')}"`;
      break;
    case 'drive_trash_file':
      summary = `Move Drive file "${String(params.fileName || params.fileId || '')}" to Trash`;
      break;
    case 'docs_create_document':
      summary = `Create Google Doc "${String(params.title || 'Untitled Document')}"`;
      break;
    case 'docs_append_text':
      summary = `Append text to Google Doc (${String(params.documentId || '')})`;
      break;
    case 'sheets_create_spreadsheet':
      summary = `Create Google Sheet "${String(params.title || 'Untitled Spreadsheet')}"`;
      break;
    case 'sheets_append_rows':
      summary = `Append row(s) to Google Sheet (${String(params.spreadsheetId || '')})`;
      break;
    case 'slides_create_presentation':
      summary = `Create Google Slides deck "${String(params.title || 'Untitled Presentation')}"`;
      break;
    case 'forms_create_form':
      summary = `Create Google Form "${String(params.title || 'Untitled Form')}"`;
      break;
    case 'tasks_create_task':
      summary = `Create Google Task "${String(params.title || '')}"`;
      break;
    case 'tasks_complete_task':
      summary = `Mark Google Task "${String(params.title || params.taskId || '')}" as completed`;
      break;
    case 'tasks_delete_task':
      summary = `Delete Google Task "${String(params.title || params.taskId || '')}"`;
      break;
    case 'contacts_create_contact':
      summary = `Add contact "${String(params.givenName || '')} ${String(params.familyName || '')}"`;
      break;
    case 'meet_create_space':
      summary = `Create a new Google Meet space${params.label ? ` for "${String(params.label)}"` : ''}`;
      break;
  }

  return {
    id,
    service: meta?.service || 'drive',
    action,
    title: meta?.title || action,
    summary,
    params,
  };
}

async function googleFetch(url: string, token: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const errObj = json as { error?: { message?: string; status?: string } };
    const msg = errObj?.error?.message || `Google API returned ${res.status}`;
    throw new Error(msg);
  }
  return json;
}

function extractDocText(bodyContent: Array<Record<string, unknown>> = []): string {
  const chunks: string[] = [];
  for (const elem of bodyContent) {
    const paragraph = elem.paragraph as
      | { elements?: Array<{ textRun?: { content?: string } }> }
      | undefined;
    if (paragraph?.elements) {
      for (const el of paragraph.elements) {
        if (el.textRun?.content) chunks.push(el.textRun.content);
      }
    }
    const table = elem.table as
      | {
          tableRows?: Array<{
            tableCells?: Array<{ content?: Array<Record<string, unknown>> }>;
          }>;
        }
      | undefined;
    if (table?.tableRows) {
      for (const row of table.tableRows) {
        const cellTexts = (row.tableCells || []).map((cell) =>
          extractDocText(cell.content || []).trim()
        );
        chunks.push(cellTexts.join(' | ') + '\n');
      }
    }
  }
  return chunks.join('');
}

export async function executeWorkspaceAction(
  action: string,
  params: Record<string, unknown>,
  accessToken: string
): Promise<unknown> {
  switch (action) {
    case 'calendar_list_events': {
      const maxResults = Math.min(Number(params.maxResults) || 10, 25);
      const timeMin = String(params.timeMin || new Date().toISOString());
      const q = params.query ? `&q=${encodeURIComponent(String(params.query))}` : '';
      const data = (await googleFetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(
          timeMin
        )}&maxResults=${maxResults}${q}`,
        accessToken
      )) as { items?: Array<Record<string, unknown>> };
      return {
        events: (data.items || []).map((ev) => ({
          id: ev.id,
          summary: ev.summary || '(Untitled Event)',
          start: (ev.start as { dateTime?: string; date?: string })?.dateTime ||
            (ev.start as { date?: string })?.date ||
            '',
          end: (ev.end as { dateTime?: string; date?: string })?.dateTime ||
            (ev.end as { date?: string })?.date ||
            '',
          location: ev.location || '',
          htmlLink: ev.htmlLink || '',
        })),
      };
    }

    case 'calendar_create_event': {
      const payload = {
        summary: String(params.summary || 'Aura Scheduled Event'),
        description: params.description ? String(params.description) : undefined,
        location: params.location ? String(params.location) : undefined,
        start: { dateTime: String(params.startIso) },
        end: { dateTime: String(params.endIso) },
      };
      return googleFetch(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        accessToken,
        { method: 'POST', body: JSON.stringify(payload) }
      );
    }

    case 'calendar_delete_event': {
      const eventId = encodeURIComponent(String(params.eventId || '').trim());
      await googleFetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
        accessToken,
        { method: 'DELETE' }
      );
      return { deleted: true, eventId };
    }

    case 'gmail_list_messages': {
      const maxResults = Math.min(Number(params.maxResults) || 8, 15);
      const q = params.query ? `&q=${encodeURIComponent(String(params.query))}` : '';
      const list = (await googleFetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}${q}`,
        accessToken
      )) as { messages?: Array<{ id: string }> };

      const msgs = list.messages || [];
      const details = await Promise.all(
        msgs.slice(0, maxResults).map(async (m) => {
          const item = (await googleFetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
              m.id
            )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
            accessToken
          )) as {
            id: string;
            snippet?: string;
            labelIds?: string[];
            payload?: { headers?: Array<{ name: string; value: string }> };
          };
          const headers = item.payload?.headers || [];
          const getH = (n: string) =>
            headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || '';
          return {
            id: item.id,
            subject: getH('Subject') || '(No subject)',
            from: getH('From'),
            date: getH('Date'),
            snippet: item.snippet || '',
            unread: item.labelIds?.includes('UNREAD') || false,
          };
        })
      );
      return { messages: details };
    }

    case 'gmail_send_email': {
      const cleanTo = String(params.to || '').replace(/[\r\n]+/g, '').trim();
      const cleanSubject = String(params.subject || '').replace(/[\r\n]+/g, ' ').trim();
      const body = String(params.body || '');
      const mime = [
        `To: ${cleanTo}`,
        `Subject: ${cleanSubject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        body,
      ].join('\r\n');
      const raw = Buffer.from(mime, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      return googleFetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        accessToken,
        { method: 'POST', body: JSON.stringify({ raw }) }
      );
    }

    case 'gmail_trash_message': {
      const id = encodeURIComponent(String(params.messageId || '').trim());
      return googleFetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/trash`,
        accessToken,
        { method: 'POST', body: '{}' }
      );
    }

    case 'drive_search_files': {
      const pageSize = Math.min(Number(params.pageSize) || 12, 25);
      const rawQuery = String(params.query || '').trim();
      const safeEscaped = rawQuery.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const driveQ = safeEscaped
        ? `trashed = false and name contains '${safeEscaped}'`
        : 'trashed = false';
      const data = (await googleFetch(
        `https://www.googleapis.com/drive/v3/files?pageSize=${pageSize}&orderBy=modifiedTime desc&fields=${encodeURIComponent(
          'files(id,name,mimeType,modifiedTime,webViewLink)'
        )}&q=${encodeURIComponent(driveQ)}`,
        accessToken
      )) as { files?: Array<Record<string, unknown>> };
      return { files: data.files || [] };
    }

    case 'drive_trash_file': {
      const fileId = encodeURIComponent(String(params.fileId || '').trim());
      return googleFetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}`,
        accessToken,
        { method: 'PATCH', body: JSON.stringify({ trashed: true }) }
      );
    }

    case 'docs_read_document': {
      const docId = encodeURIComponent(String(params.documentId || '').trim());
      const docData = (await googleFetch(
        `https://docs.googleapis.com/v1/documents/${docId}`,
        accessToken
      )) as {
        documentId: string;
        title: string;
        body?: { content?: Array<Record<string, unknown>> };
      };
      const text = extractDocText(docData.body?.content || []).slice(0, 12000);
      return {
        documentId: docData.documentId,
        title: docData.title,
        text,
      };
    }

    case 'docs_create_document': {
      const title = String(params.title || 'Untitled Aura Doc');
      const created = (await googleFetch(
        'https://docs.googleapis.com/v1/documents',
        accessToken,
        { method: 'POST', body: JSON.stringify({ title }) }
      )) as { documentId: string; title: string };
      if (params.initialText && String(params.initialText).trim()) {
        await googleFetch(
          `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
          accessToken,
          {
            method: 'POST',
            body: JSON.stringify({
              requests: [
                {
                  insertText: {
                    location: { index: 1 },
                    text: String(params.initialText),
                  },
                },
              ],
            }),
          }
        );
      }
      return {
        documentId: created.documentId,
        title: created.title,
        url: `https://docs.google.com/document/d/${created.documentId}/edit`,
      };
    }

    case 'docs_append_text': {
      const docId = encodeURIComponent(String(params.documentId || '').trim());
      const docData = (await googleFetch(
        `https://docs.googleapis.com/v1/documents/${docId}`,
        accessToken
      )) as { body?: { content?: Array<{ endIndex?: number }> } };
      const content = docData.body?.content || [];
      const lastEnd = content[content.length - 1]?.endIndex ?? 2;
      const insertIndex = Math.max(1, lastEnd - 1);
      await googleFetch(
        `https://docs.googleapis.com/v1/documents/${docId}:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({
            requests: [
              {
                insertText: {
                  location: { index: insertIndex },
                  text: `\n${String(params.text || '')}`,
                },
              },
            ],
          }),
        }
      );
      return { updated: true, documentId: params.documentId };
    }

    case 'sheets_read_spreadsheet': {
      const ssId = encodeURIComponent(String(params.spreadsheetId || '').trim());
      const meta = (await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${ssId}?fields=properties.title,sheets.properties.title,spreadsheetUrl`,
        accessToken
      )) as {
        properties?: { title?: string };
        spreadsheetUrl?: string;
        sheets?: Array<{ properties?: { title?: string } }>;
      };
      const tabs = (meta.sheets || [])
        .map((s) => s.properties?.title)
        .filter((t): t is string => Boolean(t));
      const firstTab = tabs[0] || 'Sheet1';
      const escapedTab = firstTab.includes(' ') ? `'${firstTab.replace(/'/g, "''")}'` : firstTab;
      const targetRange = params.range ? String(params.range) : `${escapedTab}!A1:Z40`;
      const valuesRes = (await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${ssId}/values/${encodeURIComponent(
          targetRange
        )}`,
        accessToken
      )) as { range?: string; values?: string[][] };
      return {
        title: meta.properties?.title || 'Spreadsheet',
        spreadsheetUrl: meta.spreadsheetUrl || '',
        tabs,
        range: valuesRes.range || targetRange,
        values: valuesRes.values || [],
      };
    }

    case 'sheets_create_spreadsheet': {
      const title = String(params.title || 'Untitled Aura Sheet');
      const created = (await googleFetch(
        'https://sheets.googleapis.com/v4/spreadsheets',
        accessToken,
        { method: 'POST', body: JSON.stringify({ properties: { title } }) }
      )) as {
        spreadsheetId: string;
        spreadsheetUrl: string;
        properties?: { title?: string };
      };
      return {
        spreadsheetId: created.spreadsheetId,
        title: created.properties?.title || title,
        url: created.spreadsheetUrl,
      };
    }

    case 'sheets_append_rows': {
      const ssId = encodeURIComponent(String(params.spreadsheetId || '').trim());
      const meta = (await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${ssId}?fields=sheets.properties.title`,
        accessToken
      )) as { sheets?: Array<{ properties?: { title?: string } }> };
      const firstTab = meta.sheets?.[0]?.properties?.title || 'Sheet1';
      const range = params.range ? String(params.range) : `${firstTab}!A1`;
      const rows = Array.isArray(params.rows) ? params.rows : [[String(params.rowText || '')]];
      return googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${ssId}/values/${encodeURIComponent(
          range
        )}:append?valueInputOption=USER_ENTERED`,
        accessToken,
        { method: 'POST', body: JSON.stringify({ values: rows }) }
      );
    }

    case 'slides_read_presentation': {
      const presId = encodeURIComponent(String(params.presentationId || '').trim());
      const pres = (await googleFetch(
        `https://slides.googleapis.com/v1/presentations/${presId}`,
        accessToken
      )) as {
        presentationId: string;
        title: string;
        slides?: Array<{
          objectId: string;
          pageElements?: Array<{
            shape?: {
              text?: { textElements?: Array<{ textRun?: { content?: string } }> };
            };
          }>;
        }>;
      };
      const slides = (pres.slides || []).map((slide, idx) => {
        const texts: string[] = [];
        for (const el of slide.pageElements || []) {
          for (const te of el.shape?.text?.textElements || []) {
            if (te.textRun?.content) texts.push(te.textRun.content.trim());
          }
        }
        return {
          slideNumber: idx + 1,
          text: texts.filter(Boolean).join(' · '),
        };
      });
      return {
        presentationId: pres.presentationId,
        title: pres.title,
        slideCount: slides.length,
        slides,
      };
    }

    case 'slides_create_presentation': {
      const title = String(params.title || 'Untitled Aura Presentation');
      const created = (await googleFetch(
        'https://slides.googleapis.com/v1/presentations',
        accessToken,
        { method: 'POST', body: JSON.stringify({ title }) }
      )) as { presentationId: string; title: string };
      return {
        presentationId: created.presentationId,
        title: created.title,
        url: `https://docs.google.com/presentation/d/${created.presentationId}/edit`,
      };
    }

    case 'forms_get_form': {
      const safeFormId = encodeURIComponent(String(params.formId || '').trim());
      const form = (await googleFetch(
        `https://forms.googleapis.com/v1/forms/${safeFormId}`,
        accessToken
      )) as {
        formId: string;
        responderUri?: string;
        info?: { title?: string; description?: string };
        items?: Array<{ title?: string; itemId?: string }>;
      };
      let responseCount = 0;
      try {
        const responses = (await googleFetch(
          `https://forms.googleapis.com/v1/forms/${safeFormId}/responses?pageSize=20`,
          accessToken
        )) as { responses?: Array<unknown> };
        responseCount = responses.responses?.length || 0;
      } catch {
        // Non-blocking if form has no responses yet
      }
      return {
        formId: form.formId,
        title: form.info?.title || 'Google Form',
        description: form.info?.description || '',
        responderUri: form.responderUri || '',
        questions: (form.items || []).map((it) => it.title || '(Section/Item)'),
        responseCount,
      };
    }

    case 'forms_create_form': {
      const title = String(params.title || 'Untitled Aura Form');
      const created = (await googleFetch(
        'https://forms.googleapis.com/v1/forms',
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ info: { title, documentTitle: title } }),
        }
      )) as { formId: string; responderUri?: string; info?: { title?: string } };
      return {
        formId: created.formId,
        title: created.info?.title || title,
        responderUri: created.responderUri || '',
        editUrl: `https://docs.google.com/forms/d/${created.formId}/edit`,
      };
    }

    case 'tasks_list_items': {
      const listsRes = (await googleFetch(
        'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
        accessToken
      )) as { items?: Array<{ id: string; title: string }> };
      const lists = listsRes.items || [];
      const targetListId = encodeURIComponent(String(params.tasklistId || lists[0]?.id || '@default'));
      const showCompleted = Boolean(params.showCompleted);
      const tasksRes = (await googleFetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${targetListId}/tasks?showCompleted=${showCompleted}&maxResults=25`,
        accessToken
      )) as { items?: Array<Record<string, unknown>> };
      return {
        lists,
        activeListId: targetListId,
        tasks: (tasksRes.items || []).map((t) => ({
          id: t.id,
          title: t.title || '(Untitled Task)',
          notes: t.notes || '',
          status: t.status || 'needsAction',
          due: t.due || '',
        })),
      };
    }

    case 'tasks_create_task': {
      const listId = encodeURIComponent(String(params.tasklistId || '@default'));
      const payload: Record<string, unknown> = {
        title: String(params.title || 'Aura Task'),
      };
      if (params.notes) payload.notes = String(params.notes);
      if (params.dueIso) payload.due = String(params.dueIso);
      return googleFetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks`,
        accessToken,
        { method: 'POST', body: JSON.stringify(payload) }
      );
    }

    case 'tasks_complete_task': {
      const listId = encodeURIComponent(String(params.tasklistId || '@default'));
      const taskId = encodeURIComponent(String(params.taskId || '').trim());
      return googleFetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${taskId}`,
        accessToken,
        { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) }
      );
    }

    case 'tasks_delete_task': {
      const listId = encodeURIComponent(String(params.tasklistId || '@default'));
      const taskId = encodeURIComponent(String(params.taskId || '').trim());
      await googleFetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${taskId}`,
        accessToken,
        { method: 'DELETE' }
      );
      return { deleted: true, taskId };
    }

    case 'contacts_search': {
      const q = String(params.query || '').trim();
      const url = q
        ? `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(
            q
          )}&readMask=names,emailAddresses,phoneNumbers&pageSize=15`
        : 'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers&pageSize=20';
      const res = (await googleFetch(url, accessToken)) as {
        results?: Array<{ person?: Record<string, unknown> }>;
        connections?: Array<Record<string, unknown>>;
      };
      const people = q
        ? (res.results || []).map((r) => r.person).filter((p): p is Record<string, unknown> => Boolean(p))
        : res.connections || [];
      return {
        contacts: people.map((p) => {
          const names = p.names as Array<{ displayName?: string }> | undefined;
          const emails = p.emailAddresses as Array<{ value?: string }> | undefined;
          const phones = p.phoneNumbers as Array<{ value?: string }> | undefined;
          return {
            resourceName: p.resourceName,
            name: names?.[0]?.displayName || 'Unnamed Contact',
            email: emails?.[0]?.value || '',
            phone: phones?.[0]?.value || '',
          };
        }),
      };
    }

    case 'contacts_create_contact': {
      const body: Record<string, unknown> = {
        names: [
          {
            givenName: String(params.givenName || ''),
            familyName: String(params.familyName || ''),
          },
        ],
      };
      if (params.email) body.emailAddresses = [{ value: String(params.email) }];
      if (params.phone) body.phoneNumbers = [{ value: String(params.phone) }];
      return googleFetch(
        'https://people.googleapis.com/v1/people:createContact',
        accessToken,
        { method: 'POST', body: JSON.stringify(body) }
      );
    }

    case 'meet_list_recent_conferences': {
      const pageSize = Math.min(Number(params.pageSize) || 10, 20);
      const data = (await googleFetch(
        `https://meet.googleapis.com/v2/conferenceRecords?pageSize=${pageSize}`,
        accessToken
      )) as { conferenceRecords?: Array<Record<string, unknown>> };
      return { conferences: data.conferenceRecords || [] };
    }

    case 'meet_create_space': {
      return googleFetch('https://meet.googleapis.com/v2/spaces', accessToken, {
        method: 'POST',
        body: JSON.stringify({}),
      });
    }

    case 'classroom_list_courses': {
      const pageSize = Math.min(Number(params.pageSize) || 10, 20);
      const coursesRes = (await googleFetch(
        `https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=${pageSize}`,
        accessToken
      )) as { courses?: Array<{ id: string; name?: string; section?: string; alternateLink?: string }> };
      const courses = coursesRes.courses || [];
      const enriched = await Promise.all(
        courses.slice(0, 4).map(async (course) => {
          let courseworkCount = 0;
          let latestAnnouncement = '';
          try {
            const cw = (await googleFetch(
              `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(course.id)}/courseWork?pageSize=5`,
              accessToken
            )) as { courseWork?: Array<{ title?: string }> };
            courseworkCount = cw.courseWork?.length || 0;
          } catch {
            // Non-blocking
          }
          try {
            const ann = (await googleFetch(
              `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(course.id)}/announcements?pageSize=1`,
              accessToken
            )) as { announcements?: Array<{ text?: string }> };
            latestAnnouncement = ann.announcements?.[0]?.text || '';
          } catch {
            // Non-blocking
          }
          return {
            id: course.id,
            name: course.name || 'Untitled Course',
            section: course.section || '',
            link: course.alternateLink || '',
            courseworkCount,
            latestAnnouncement,
          };
        })
      );
      return { courses: enriched };
    }

    default:
      throw new Error(`Unsupported Google Workspace action: ${action}`);
  }
}
