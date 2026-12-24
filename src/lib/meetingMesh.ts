/**
 * Pure WebRTC mesh helpers for multi-party meetings.
 * Splits SDP offers/answers into Firestore-safe chunks (<2,400 chars per packet)
 * so real peer-to-peer audio, camera video, and screen sharing work over the
 * existing channelMessages live-event bus (4,000-char body cap) with zero rule changes.
 */

export type MeetingSignalType = 'hello' | 'offer_part' | 'answer_part' | 'ice' | 'bye';

export interface MeetingSignalEnvelope {
  id: string;
  callId: string;
  fromUid: string;
  toUid: string; // '*' for broadcast hello/bye
  signalType: MeetingSignalType;
  sdpId?: string;
  partIndex?: number;
  totalParts?: number;
  data?: string; // SDP slice or JSON-stringified ICE candidates array
  createdAt: string;
}

export const SDP_CHUNK_SIZE = 1500;
export const ICE_BATCH_MAX_JSON_LEN = 1800;

/**
 * Deterministic glare-free initiator rule:
 * The lexicographically smaller UID creates the WebRTC offer when two peers meet.
 */
export function shouldInitiatePeerOffer(selfUid: string, remoteUid: string): boolean {
  if (!selfUid || !remoteUid || selfUid === remoteUid) return false;
  return selfUid.localeCompare(remoteUid) < 0;
}

/**
 * Split an SDP string into compact ordered chunks that fit comfortably inside
 * a single Firestore channelMessage body after JSON wrapping.
 */
export function splitSdpIntoChunks(sdp: string, chunkSize = SDP_CHUNK_SIZE): string[] {
  if (!sdp) return [];
  const safeSize = Math.max(200, chunkSize);
  const parts: string[] = [];
  for (let i = 0; i < sdp.length; i += safeSize) {
    parts.push(sdp.slice(i, i + safeSize));
  }
  return parts;
}

/**
 * Buffer and reassemble incoming SDP chunks keyed by sdpId.
 * Returns the complete SDP string once all parts have arrived, otherwise null.
 */
export function assembleSdpChunk(
  buffers: Map<string, { total: number; parts: Map<number, string>; updatedAt: number }>,
  sdpId: string,
  partIndex: number,
  totalParts: number,
  chunkData: string,
  nowMs = Date.now(),
): string | null {
  if (!sdpId || totalParts < 1 || partIndex < 0 || partIndex >= totalParts) return null;

  // Prune stale incomplete buffers older than 45s
  for (const [k, v] of buffers.entries()) {
    if (nowMs - v.updatedAt > 45_000) buffers.delete(k);
  }

  let entry = buffers.get(sdpId);
  if (!entry || entry.total !== totalParts) {
    entry = { total: totalParts, parts: new Map(), updatedAt: nowMs };
    buffers.set(sdpId, entry);
  }
  entry.parts.set(partIndex, chunkData);
  entry.updatedAt = nowMs;

  if (entry.parts.size < entry.total) return null;

  let full = '';
  for (let i = 0; i < entry.total; i += 1) {
    const piece = entry.parts.get(i);
    if (typeof piece !== 'string') return null;
    full += piece;
  }
  buffers.delete(sdpId);
  return full;
}

/**
 * Format a compact downloadable plain-text meeting transcript containing
 * metadata, agenda, shared notes, action items, poll results, and chat log.
 */
export function formatMeetingTranscriptText(input: {
  title: string;
  meetingCode: string;
  agenda?: string;
  notes?: string;
  actionItems?: string[];
  participants: string[];
  polls?: Array<{
    question: string;
    options: Array<{ id: string; text: string }>;
    votes: Record<string, string>;
  }>;
  chat: Array<{ senderName: string; body: string; createdAt: string }>;
}): string {
  const lines: string[] = [];
  lines.push(`ChatMe Meeting Summary`);
  lines.push(`Title: ${input.title}`);
  lines.push(`Meeting Code: ${input.meetingCode}`);
  lines.push(`Exported: ${new Date().toLocaleString()}`);
  if (input.participants.length > 0) {
    lines.push(`Participants: ${input.participants.join(', ')}`);
  }
  lines.push('');

  if (input.agenda?.trim()) {
    lines.push('AGENDA');
    lines.push(input.agenda.trim());
    lines.push('');
  }

  if (input.notes?.trim()) {
    lines.push('MEETING NOTES');
    lines.push(input.notes.trim());
    lines.push('');
  }

  if (input.actionItems && input.actionItems.length > 0) {
    lines.push('ACTION ITEMS');
    input.actionItems.forEach((item, idx) => lines.push(`${idx + 1}. ${item}`));
    lines.push('');
  }

  if (input.polls && input.polls.length > 0) {
    lines.push('LIVE POLLS');
    for (const poll of input.polls) {
      const total = Object.keys(poll.votes).length;
      lines.push(`- ${poll.question} (${total} vote${total === 1 ? '' : 's'})`);
      for (const opt of poll.options) {
        const count = Object.values(poll.votes).filter((v) => v === opt.id).length;
        lines.push(`    • ${opt.text}: ${count}`);
      }
    }
    lines.push('');
  }

  if (input.chat.length > 0) {
    lines.push('CHAT TRANSCRIPT');
    for (const msg of input.chat) {
      let timeStr = '';
      try {
        timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch {
        timeStr = '';
      }
      lines.push(`[${timeStr}] ${msg.senderName}: ${msg.body}`);
    }
  } else {
    lines.push('CHAT TRANSCRIPT');
    lines.push('(No chat messages recorded)');
  }

  return lines.join('\n');
}

/**
 * Normalize a pasted meeting code ("1ps-822-k9m") or full URL ("https://.../?meeting=meet_1")
 * into a raw query token for matching against scheduled meetings or live calls.
 */
export function parseMeetingCodeOrUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('?') || /^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed.startsWith('http') ? trimmed : `https://x.local/${trimmed.replace(/^\/+/, '')}`);
      const param = u.searchParams.get('meeting');
      if (param) return param.trim();
    }
  } catch {
    // Fall through to plain code handling
  }
  return trimmed;
}

/**
 * Parse a compact ICE candidates array from JSON safely.
 */
export function parseIceCandidatesPayload(raw: string | undefined): RTCIceCandidateInit[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is RTCIceCandidateInit =>
        Boolean(c && typeof c === 'object' && typeof (c as RTCIceCandidateInit).candidate === 'string'),
    );
  } catch {
    return [];
  }
}

/**
 * Map a WebRTC connection state to a clean, honest human label.
 */
export function formatPeerConnectionLabel(state: RTCPeerConnectionState | undefined): string {
  switch (state) {
    case 'connected':
      return 'Connected';
    case 'connecting':
      return 'Connecting';
    case 'disconnected':
      return 'Reconnecting';
    case 'failed':
      return 'Blocked (TURN needed)';
    case 'closed':
      return 'Left';
    default:
      return 'Waiting';
  }
}

/**
 * Split outgoing ICE candidates into compact batches whose JSON string length
 * stays well under Firestore's 4,000-char channelMessage body limit even after
 * double-JSON encoding inside the live-event envelope.
 */
export function splitIceCandidatesForBus(
  candidates: RTCIceCandidateInit[],
  maxJsonChars = ICE_BATCH_MAX_JSON_LEN,
): RTCIceCandidateInit[][] {
  const safeLimit = Math.max(400, maxJsonChars);
  const batches: RTCIceCandidateInit[][] = [];
  let current: RTCIceCandidateInit[] = [];

  for (const cand of candidates) {
    if (!cand || typeof cand.candidate !== 'string' || !cand.candidate) continue;
    const candidateItem: RTCIceCandidateInit = {
      candidate: cand.candidate,
      sdpMid: cand.sdpMid ?? null,
      sdpMLineIndex: cand.sdpMLineIndex ?? null,
    };
    const next = [...current, candidateItem];
    if (current.length > 0 && JSON.stringify(next).length > safeLimit) {
      batches.push(current);
      current = [candidateItem];
    } else {
      current = next;
    }
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

/**
 * Determine whether a signaling envelope is still fresh enough to process,
 * tolerating modest clock skew between separate phones/laptops.
 */
export function isSignalFresh(createdAtIso: string | undefined, nowMs = Date.now(), maxAgeMs = 180_000): boolean {
  if (!createdAtIso) return true;
  const sigMs = Date.parse(createdAtIso);
  if (!Number.isFinite(sigMs)) return true;
  // Allow negative deltas (remote device clock slightly ahead)
  return nowMs - sigMs <= maxAgeMs;
}

