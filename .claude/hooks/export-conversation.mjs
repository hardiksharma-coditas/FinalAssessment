#!/usr/bin/env node
// Exports the current Claude Code conversation to conversations/sessionN/.
// Triggered by the Stop and SessionEnd hooks (see .claude/settings.json).
// Reads hook JSON from stdin: { session_id, transcript_path, ... }.
// No dependencies; must never fail loudly (a hook error should not block Claude).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, '..', '..');
const convDir = path.join(projectDir, 'conversations');
const indexPath = path.join(convDir, 'index.json');

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function loadIndex() {
  try {
    return JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  } catch {
    return { sessions: {} };
  }
}

function sessionFolderFor(sessionId) {
  const index = loadIndex();
  index.sessions ??= {};
  let entry = index.sessions[sessionId];
  if (!entry) {
    const used = Object.values(index.sessions).map((e) => e.number);
    const number = (used.length ? Math.max(...used) : 0) + 1;
    entry = { number, folder: `session${number}`, started: new Date().toISOString() };
    index.sessions[sessionId] = entry;
  }
  entry.lastUpdated = new Date().toISOString();
  fs.mkdirSync(convDir, { recursive: true });
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2));
  return path.join(convDir, entry.folder);
}

function oneLine(value, max = 200) {
  const s = (typeof value === 'string' ? value : JSON.stringify(value) ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max) + '…' : s;
}

function describeToolUse(block) {
  const input = block.input ?? {};
  const key =
    input.description ?? input.file_path ?? input.command ?? input.pattern ?? input.skill ?? input.prompt ?? input.query ?? input;
  return `> 🔧 **${block.name}** — ${oneLine(key)}`;
}

function renderTranscript(lines, sessionId) {
  const out = [`# Conversation — session ${sessionId}`, ''];
  let lastRole = null;
  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (entry.isSidechain || entry.isMeta) continue;
    if (entry.type !== 'user' && entry.type !== 'assistant') continue;
    const content = entry.message?.content;
    const blocks = typeof content === 'string' ? [{ type: 'text', text: content }] : Array.isArray(content) ? content : [];
    const parts = [];
    for (const b of blocks) {
      if (b.type === 'text' && b.text?.trim()) {
        // Skip harness-injected reminder blocks in user turns.
        if (entry.type === 'user' && /^\s*<(system-reminder|command-|local-command)/.test(b.text)) continue;
        parts.push(b.text.trim());
      } else if (b.type === 'tool_use') {
        parts.push(describeToolUse(b));
      } else if (b.type === 'tool_result') {
        const isErr = b.is_error ? ' (error)' : '';
        const text = Array.isArray(b.content) ? b.content.map((c) => c.text ?? '').join(' ') : b.content;
        parts.push(`> ↳ result${isErr}: ${oneLine(text, 160)}`);
      }
      // thinking blocks are intentionally omitted
    }
    if (!parts.length) continue;
    const isToolResultOnly = blocks.every((b) => b.type === 'tool_result');
    const role = entry.type === 'user' && !isToolResultOnly ? 'user' : 'assistant';
    if (role !== lastRole) {
      const ts = entry.timestamp ? ` _(${entry.timestamp})_` : '';
      out.push('', role === 'user' ? `## 🧑 User${ts}` : `## 🤖 Claude${ts}`, '');
      lastRole = role;
    }
    out.push(parts.join('\n\n'), '');
  }
  return out.join('\n');
}

try {
  const raw = readStdin();
  const payload = raw ? JSON.parse(raw) : {};
  const sessionId = payload.session_id;
  const transcriptPath = payload.transcript_path;
  if (sessionId && transcriptPath && fs.existsSync(transcriptPath)) {
    const folder = sessionFolderFor(sessionId);
    fs.mkdirSync(folder, { recursive: true });
    const jsonl = fs.readFileSync(transcriptPath, 'utf8');
    fs.writeFileSync(path.join(folder, 'transcript.jsonl'), jsonl);
    const lines = jsonl.split('\n').filter(Boolean);
    fs.writeFileSync(path.join(folder, 'transcript.md'), renderTranscript(lines, sessionId));
  }
} catch (err) {
  try {
    fs.mkdirSync(convDir, { recursive: true });
    fs.appendFileSync(path.join(convDir, 'export-errors.log'), `${new Date().toISOString()} ${err?.stack ?? err}\n`);
  } catch {}
}
process.exit(0);
