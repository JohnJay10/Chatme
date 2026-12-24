import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleSdpChunk,
  formatMeetingTranscriptText,
  formatPeerConnectionLabel,
  isSignalFresh,
  parseIceCandidatesPayload,
  parseMeetingCodeOrUrl,
  shouldInitiatePeerOffer,
  splitIceCandidatesForBus,
  splitSdpIntoChunks,
} from './meetingMesh';

test('shouldInitiatePeerOffer is deterministic and glare-free', () => {
  assert.equal(shouldInitiatePeerOffer('alice', 'bob'), true);
  assert.equal(shouldInitiatePeerOffer('bob', 'alice'), false);
  assert.equal(shouldInitiatePeerOffer('alice', 'alice'), false);
  assert.equal(shouldInitiatePeerOffer('', 'bob'), false);
});

test('splitSdpIntoChunks and assembleSdpChunk round-trip out-of-order parts', () => {
  const sdp = 'v=0\r\n' + 'a=line-data-'.repeat(450);
  const chunks = splitSdpIntoChunks(sdp, 1200);
  assert.ok(chunks.length >= 3);
  const buffers = new Map<string, { total: number; parts: Map<number, string>; updatedAt: number }>();
  // Deliver out of order: last, first, middle...
  assert.equal(assembleSdpChunk(buffers, 'sdp1', chunks.length - 1, chunks.length, chunks[chunks.length - 1], 1000), null);
  for (let i = 0; i < chunks.length - 2; i += 1) {
    assert.equal(assembleSdpChunk(buffers, 'sdp1', i, chunks.length, chunks[i], 1000), null);
  }
  const assembled = assembleSdpChunk(buffers, 'sdp1', chunks.length - 2, chunks.length, chunks[chunks.length - 2], 1000);
  assert.equal(assembled, sdp);
  assert.equal(buffers.size, 0);
});

test('parseMeetingCodeOrUrl extracts query param or returns trimmed code', () => {
  assert.equal(
    parseMeetingCodeOrUrl('https://chatme.app/?autostart=1&meeting=meet_123'),
    'meet_123',
  );
  assert.equal(parseMeetingCodeOrUrl('/?meeting=gcall_9'), 'gcall_9');
  assert.equal(parseMeetingCodeOrUrl('  1ps-822-k9m  '), '1ps-822-k9m');
  assert.equal(parseMeetingCodeOrUrl('   '), '');
});

test('parseIceCandidatesPayload filters invalid entries', () => {
  const parsed = parseIceCandidatesPayload(
    JSON.stringify([{ candidate: 'cand1', sdpMid: '0' }, { bad: true }, null]),
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].candidate, 'cand1');
  assert.deepEqual(parseIceCandidatesPayload('{bad json'), []);
});

test('formatMeetingTranscriptText outputs notes, actions, polls, and chat', () => {
  const txt = formatMeetingTranscriptText({
    title: 'Launch Review',
    meetingCode: '1ps-822-k9m',
    agenda: 'Review KPIs',
    notes: 'Ship on Friday.',
    actionItems: ['QA Android build', 'Notify customers'],
    participants: ['John', 'Tunde'],
    polls: [
      {
        question: 'Ready to launch?',
        options: [
          { id: 'o1', text: 'Yes' },
          { id: 'o2', text: 'Hold' },
        ],
        votes: { u1: 'o1', u2: 'o1' },
      },
    ],
    chat: [{ senderName: 'John', body: 'Looks solid!', createdAt: '2026-12-23T10:00:00Z' }],
  });
  assert.match(txt, /Launch Review/);
  assert.match(txt, /1ps-822-k9m/);
  assert.match(txt, /Ship on Friday\./);
  assert.match(txt, /1\. QA Android build/);
  assert.match(txt, /Ready to launch\? \(2 votes\)/);
  assert.match(txt, /Looks solid!/);
  assert.equal(formatPeerConnectionLabel('connected'), 'Connected');
  assert.equal(formatPeerConnectionLabel('failed'), 'Blocked (TURN needed)');
});

test('splitIceCandidatesForBus keeps every batch compact and preserves all candidates', () => {
  const candidates: RTCIceCandidateInit[] = Array.from({ length: 16 }, (_, idx) => ({
    candidate: `candidate:${idx} 1 udp 2122260223 192.168.1.${idx + 10} 54321 typ host generation 0 ufrag abcd network-id 1 network-cost 10`,
    sdpMid: '0',
    sdpMLineIndex: 0,
  }));
  const batches = splitIceCandidatesForBus(candidates, 600);
  assert.ok(batches.length >= 2);
  for (const batch of batches) {
    assert.ok(JSON.stringify(batch).length <= 600);
  }
  const flattened = batches.flat();
  assert.equal(flattened.length, candidates.length);
  assert.equal(flattened[0].candidate, candidates[0].candidate);
  assert.equal(flattened[15].candidate, candidates[15].candidate);
});

test('isSignalFresh allows clock skew ahead and rejects stale packets', () => {
  const now = Date.parse('2026-12-23T10:00:00.000Z');
  assert.equal(isSignalFresh('2026-12-23T10:02:00.000Z', now), true); // remote clock 2m ahead
  assert.equal(isSignalFresh('2026-12-23T09:58:00.000Z', now), true); // 2m old
  assert.equal(isSignalFresh('2026-12-23T09:55:00.000Z', now), false); // 5m old
  assert.equal(isSignalFresh(undefined, now), true);
});

