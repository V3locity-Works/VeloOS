import React, { useEffect, useRef, useState } from 'react';
import { getProfileLabel, THEME_PRESETS } from '../../kernel/defaults';
import { useVelo } from '../../kernel/VeloContext';
import { AppId, PerformanceProfile, TweakConfig, VeloSettings } from '../../types/velo';

interface TermLine {
  id: string;
  kind: 'cmd' | 'out' | 'err';
  text: string;
}

const BOOT_TIME = Date.now();

const COMMAND_HELP: Record<string, string> = {
  ls: 'ls [-l] [path] — List directory contents',
  tree: 'tree [path] — Show recursive directory tree',
  cd: 'cd [path] — Change directory (~, .., /)',
  pwd: 'pwd — Print working directory',
  realpath: 'realpath <path> — Print resolved absolute path',
  cat: 'cat [-n] <file> — Print file contents (with optional line numbers)',
  head: 'head [-n N] <file> — Print first N lines (default 10)',
  tail: 'tail [-n N] <file> — Print last N lines (default 10)',
  nl: 'nl [file] — Number lines from file or pipe',
  tac: 'tac [file] — Reverse line order',
  touch: 'touch <file> — Create empty file',
  mkdir: 'mkdir <dir> — Create directory',
  cp: 'cp <src> <dest-name-or-dir> — Copy file',
  mv: 'mv <src> <new-name> — Rename file or folder',
  rm: 'rm <path> — Delete file or folder',
  find: 'find [path] [pattern] — Recursively search files & folders',
  du: 'du [path] — Show file sizes and total usage',
  stat: 'stat <path> — Show detailed node metadata',
  echo: 'echo <text> — Print text (supports > and >>)',
  printf: 'printf <text> — Print formatted text (supports \\n)',
  grep: 'grep [-i] [-n] [-v] <pattern> [file] — Filter matching lines',
  wc: 'wc [-l] [-w] [-c] [file] — Count lines, words, bytes',
  sort: 'sort [-r] [-u] [file] — Sort lines',
  uniq: 'uniq [file] — Remove adjacent duplicate lines',
  tr: 'tr <from> <to> — Translate characters from pipe',
  rev: 'rev [file] — Reverse characters on each line',
  base64: 'base64 [-d] <text|file> — Encode or decode Base64',
  json: 'json <file> — Pretty-print and validate JSON',
  calc: 'calc <expr> — Evaluate math expression (e.g. calc (12*8)+sqrt(16))',
  cal: 'cal — Show current month ASCII calendar',
  uuid: 'uuid — Generate a random UUID v4',
  hash: 'hash <text> — Compute SHA-256 digest',
  random: 'random [min max] — Random integer',
  roll: 'roll [sides] — Roll dice (default d6)',
  flip: 'flip — Coin flip (Heads / Tails)',
  todo: 'todo [list|add <text>|done <n>] — Manage checklist tasks in Notes',
  notes: 'notes [list|new <title>] — View or create VELO notes',
  neofetch: 'neofetch — Display VELO OS & hardware summary',
  open: 'open <files|notes|settings|about|filepath> — Launch app or file',
  ps: 'ps — List active VELO windows',
  kill: 'kill <winId|appId> — Close matching window',
  focus: 'focus <winId|appId> — Focus window',
  minimize: 'minimize <winId|appId> — Minimize window',
  maximize: 'maximize <winId|appId> — Toggle maximize window',
  tile: 'tile [master-stack|grid|columns|off] — Control Auto-Tile engine',
  cascade: 'cascade — Cascade open windows',
  zen: 'zen [on|off] — Toggle Zen Mode',
  icons: 'icons [on|off] — Toggle Desktop Icons',
  theme: 'theme <dark|light> — Switch dark or light mode',
  preset: 'preset [list|<id>] — Apply or list OS theme presets',
  profile: 'profile <dogshit|low-end|mid-ranged+> — Switch hardware performance tier',
  wallpaper: 'wallpaper <waves|mesh|grid|dots|blueprint|horizon|solid> — Set wallpaper',
  tweak: 'tweak <list|toggle <id>|reset> — Control VELO shell mods',
  export: 'export — Download .velo.json workspace backup',
  env: 'env — Print shell environment variables',
  set: 'set <KEY>=<VALUE> — Set shell variable',
  whoami: 'whoami — Print current user',
  hostname: 'hostname — Print device hostname',
  uname: 'uname [-a] — Print OS kernel info',
  uptime: 'uptime — Show session uptime',
  date: 'date — Print current date & time',
  history: 'history — Show command history',
  clear: 'clear — Clear terminal screen (Ctrl+L)',
};

const AVAILABLE_COMMANDS = [...Object.keys(COMMAND_HELP), 'help'];

function safeMathEval(expr: string): number {
  const normalized = expr
    .replace(/\^/g, '**')
    .replace(/\bpi\b/gi, String(Math.PI))
    .replace(/\be\b/gi, String(Math.E))
    .replace(/\bsqrt\(/gi, 'Math.sqrt(')
    .replace(/\babs\(/gi, 'Math.abs(')
    .replace(/\bround\(/gi, 'Math.round(')
    .replace(/\bfloor\(/gi, 'Math.floor(')
    .replace(/\bceil\(/gi, 'Math.ceil(')
    .replace(/\bsin\(/gi, 'Math.sin(')
    .replace(/\bcos\(/gi, 'Math.cos(')
    .replace(/\btan\(/gi, 'Math.tan(')
    .replace(/\blog\(/gi, 'Math.log(');

  if (!/^[0-9+\-*/().,%\s*Mathsqrtaboundflceilincostag]+$/.test(normalized)) {
    throw new Error('Unsupported characters in expression');
  }
  const fn = new Function(`"use strict"; return (${normalized});`);
  const res = fn();
  if (typeof res !== 'number' || Number.isNaN(res)) {
    throw new Error('Invalid math expression');
  }
  return res;
}

export const TerminalApp: React.FC = () => {
  const {
    settings,
    updateSettings,
    updateTweak,
    resetAllTweaks,
    applyThemePreset,
    applyPerformanceProfile,
    windows,
    closeWindow,
    focusWindow,
    minimizeWindow,
    maximizeWindow,
    tileAllWindows,
    cascadeWindows,
    vfsNodes,
    getPath,
    resolvePath,
    createFile,
    createDir,
    saveFileContent,
    renameVfsNode,
    deleteVfsNode,
    notes,
    saveNote,
    exportWorkspaceJson,
    openApp,
    notify,
  } = useVelo();

  const [cwd, setCwd] = useState('/home/velo');
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [envVars, setEnvVars] = useState<Record<string, string>>({
    USER: 'velo',
    HOME: '/home/velo',
    SHELL: '/bin/velo-sh',
    TERM: 'velo-256color',
  });
  const [lines, setLines] = useState<TermLine[]>([
    {
      id: 'init-1',
      kind: 'out',
      text: 'VELO Shell · 50+ commands with pipes (|), redirects (> / >>), and OS control. Type `help` or `neofetch`.',
    },
  ]);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [lines]);

  const append = (kind: TermLine['kind'], text: string) => {
    setLines((prev) => [
      ...prev.slice(-300),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, kind, text },
    ]);
  };

  const executeSingleCommand = async (rawCmd: string, stdin: string | null, workingDir: string): Promise<{ out: string; err?: string; newCwd?: string }> => {
    const expanded = rawCmd.replace(/\$([A-Z_][A-Z0-9_]*)/g, (_, name) => {
      if (name === 'PWD') return workingDir;
      return envVars[name] ?? '';
    });

    const tokens =
      expanded.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)?.map((t) =>
        t.replace(/^["']|["']$/g, '')
      ) || [];

    const cmd = tokens[0]?.toLowerCase();
    const args = tokens.slice(1);
    if (!cmd) return { out: '' };

    const getFlagsAndPositional = (inputArgs: string[]) => {
      const flags = new Set<string>();
      const pos: string[] = [];
      for (let i = 0; i < inputArgs.length; i++) {
        const a = inputArgs[i];
        if (a.startsWith('-') && a.length > 1) {
          for (const ch of a.slice(1)) flags.add(ch);
        } else {
          pos.push(a);
        }
      }
      return { flags, pos };
    };

    const readTextSource = (fileArg?: string): { text: string | null; err?: string } => {
      if (fileArg) {
        const node = resolvePath(fileArg, workingDir);
        if (!node || node.type !== 'file') return { text: null, err: `${cmd}: ${fileArg}: No such file` };
        return { text: node.content ?? '' };
      }
      if (stdin !== null) return { text: stdin };
      return { text: null, err: `${cmd}: missing file operand or piped input` };
    };

    switch (cmd) {
      case 'clear':
        setLines([]);
        return { out: '' };

      case 'help': {
        if (args[0]) {
          const h = COMMAND_HELP[args[0].toLowerCase()];
          return h ? { out: h } : { out: '', err: `No help entry for '${args[0]}'` };
        }
        return {
          out: [
            'Files:     ls [-l], tree, cd, pwd, realpath, cat [-n], head, tail, nl, tac, touch, mkdir, cp, mv, rm, find, du, stat',
            'Text/Pipe: echo, printf, grep [-i -n -v], wc [-l -w -c], sort [-r -u], uniq, tr, rev, base64 [-d], json',
            'Tools:     calc, cal, uuid, hash, random, roll, flip, todo [list|add|done], notes [list|new]',
            'OS/Shell:  neofetch, open, ps, kill, focus, minimize, maximize, tile, cascade, zen, icons, theme, preset, profile, wallpaper, tweak, export',
            'System:    env, set, whoami, hostname, uname, uptime, date, history, clear  |  Supports pipes (|), > / >>, &&, ;',
          ].join('\n'),
        };
      }

      case 'pwd':
        return { out: workingDir };

      case 'realpath': {
        const target = resolvePath(args[0] || '.', workingDir);
        return target ? { out: getPath(target.id) || '/' } : { out: '', err: `realpath: ${args[0]}: Not found` };
      }

      case 'whoami':
        return { out: envVars.USER || 'velo' };

      case 'hostname':
        return { out: 'velo-chromebook' };

      case 'uname':
        return {
          out: args.includes('-a')
            ? 'VELO-OS 2.0 browser-wasm #1 SMP PWA/IndexedDB x86_64/arm64 VELO'
            : 'VELO-OS',
        };

      case 'uptime': {
        const sec = Math.floor((Date.now() - BOOT_TIME) / 1000);
        const mins = Math.floor(sec / 60);
        const hrs = Math.floor(mins / 60);
        return { out: `up ${hrs}h ${mins % 60}m ${sec % 60}s · ${windows.length} active windows` };
      }

      case 'date':
        return { out: new Date().toString() };

      case 'history':
        return {
          out: cmdHistory
            .slice()
            .reverse()
            .map((c, i) => `${String(i + 1).padStart(3, ' ')}  ${c}`)
            .join('\n'),
        };

      case 'env':
        return {
          out: Object.entries({ ...envVars, PWD: workingDir })
            .map(([k, v]) => `${k}=${v}`)
            .join('\n'),
        };

      case 'set': {
        const pair = args.join(' ');
        const eq = pair.indexOf('=');
        if (eq === -1) return { out: '', err: 'usage: set KEY=VALUE' };
        const key = pair.slice(0, eq).trim().toUpperCase();
        const val = pair.slice(eq + 1).trim();
        setEnvVars((prev) => ({ ...prev, [key]: val }));
        return { out: `${key}=${val}` };
      }

      case 'ls': {
        const { flags, pos } = getFlagsAndPositional(args);
        const target = pos[0] ? resolvePath(pos[0], workingDir) : resolvePath(workingDir, '/');
        if (!target) return { out: '', err: `ls: cannot access '${pos[0]}': No such file or directory` };
        if (target.type === 'file') return { out: `${target.name}  ${target.sizeBytes} B` };
        const children = vfsNodes
          .filter((n) => n.parentId === target.id)
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
        if (children.length === 0) return { out: '(empty)' };
        if (flags.has('l')) {
          return {
            out: children
              .map((c) => {
                const mode = c.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--';
                const dt = new Date(c.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return `${mode}  ${String(c.sizeBytes).padStart(7, ' ')} B  ${dt}  ${c.type === 'dir' ? `${c.name}/` : c.name}`;
              })
              .join('\n'),
          };
        }
        return {
          out: children.map((c) => (c.type === 'dir' ? `${c.name}/` : `${c.name} (${c.sizeBytes}B)`)).join('   '),
        };
      }

      case 'tree': {
        const target = args[0] ? resolvePath(args[0], workingDir) : resolvePath(workingDir, '/');
        if (!target) return { out: '', err: `tree: '${args[0]}' not found` };
        const linesOut: string[] = [getPath(target.id) || '/'];
        const walk = (parentId: string, prefix: string) => {
          const kids = vfsNodes
            .filter((n) => n.parentId === parentId)
            .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
          kids.forEach((k, idx) => {
            const isLast = idx === kids.length - 1;
            linesOut.push(`${prefix}${isLast ? '└── ' : '├── '}${k.name}${k.type === 'dir' ? '/' : ''}`);
            if (k.type === 'dir') walk(k.id, prefix + (isLast ? '    ' : '│   '));
          });
        };
        if (target.type === 'dir') walk(target.id, '');
        return { out: linesOut.join('\n') };
      }

      case 'cd': {
        const dest = args[0] || '~';
        const node = resolvePath(dest, workingDir);
        if (!node || node.type !== 'dir') return { out: '', err: `cd: ${dest}: Not a directory` };
        const nextCwd = getPath(node.id) || '/';
        setCwd(nextCwd);
        return { out: '', newCwd: nextCwd };
      }

      case 'cat': {
        const { flags, pos } = getFlagsAndPositional(args);
        const src = readTextSource(pos[0]);
        if (src.err) return { out: '', err: src.err };
        const content = src.text ?? '';
        if (flags.has('n')) {
          return {
            out: content
              .split('\n')
              .map((l, i) => `${String(i + 1).padStart(4, ' ')}  ${l}`)
              .join('\n'),
          };
        }
        return { out: content };
      }

      case 'head': {
        let count = 10;
        const pos: string[] = [];
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-n' && args[i + 1]) {
            count = Math.max(1, Number(args[++i]) || 10);
          } else {
            pos.push(args[i]);
          }
        }
        const src = readTextSource(pos[0]);
        if (src.err) return { out: '', err: src.err };
        return { out: (src.text ?? '').split('\n').slice(0, count).join('\n') };
      }

      case 'tail': {
        let count = 10;
        const pos: string[] = [];
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-n' && args[i + 1]) {
            count = Math.max(1, Number(args[++i]) || 10);
          } else {
            pos.push(args[i]);
          }
        }
        const src = readTextSource(pos[0]);
        if (src.err) return { out: '', err: src.err };
        return { out: (src.text ?? '').split('\n').slice(-count).join('\n') };
      }

      case 'nl': {
        const src = readTextSource(args[0]);
        if (src.err) return { out: '', err: src.err };
        return {
          out: (src.text ?? '')
            .split('\n')
            .map((l, i) => `${String(i + 1).padStart(4, ' ')}  ${l}`)
            .join('\n'),
        };
      }

      case 'tac': {
        const src = readTextSource(args[0]);
        if (src.err) return { out: '', err: src.err };
        return { out: (src.text ?? '').split('\n').reverse().join('\n') };
      }

      case 'echo':
        return { out: args.join(' ') };

      case 'printf':
        return { out: args.join(' ').replace(/\\n/g, '\n').replace(/\\t/g, '\t') };

      case 'touch': {
        if (!args[0]) return { out: '', err: 'usage: touch <filename>' };
        const existing = resolvePath(args[0], workingDir);
        if (existing) return { out: `Updated ${args[0]}` };
        const dirNode = resolvePath(workingDir, '/');
        if (!dirNode) return { out: '', err: 'Current directory invalid' };
        await createFile(dirNode.id, args[0], '', args[0].endsWith('.md') ? 'text/markdown' : 'text/plain');
        return { out: `Created ${args[0]}` };
      }

      case 'mkdir': {
        const name = args.find((a) => !a.startsWith('-'));
        if (!name) return { out: '', err: 'usage: mkdir <dirname>' };
        const dirNode = resolvePath(workingDir, '/');
        if (!dirNode) return { out: '', err: 'Current directory invalid' };
        await createDir(dirNode.id, name);
        return { out: `Created directory ${name}` };
      }

      case 'cp': {
        if (args.length < 2) return { out: '', err: 'usage: cp <source> <dest-name>' };
        const srcNode = resolvePath(args[0], workingDir);
        if (!srcNode || srcNode.type !== 'file') return { out: '', err: `cp: '${args[0]}' not a file` };
        const destDir = resolvePath(args[1], workingDir);
        if (destDir && destDir.type === 'dir') {
          await createFile(destDir.id, srcNode.name, srcNode.content ?? '', srcNode.mimeType);
          return { out: `Copied ${srcNode.name} -> ${getPath(destDir.id)}/${srcNode.name}` };
        }
        const parentNode = resolvePath(workingDir, '/');
        if (!parentNode) return { out: '', err: 'cp: invalid parent' };
        await createFile(parentNode.id, args[1], srcNode.content ?? '', srcNode.mimeType);
        return { out: `Copied ${srcNode.name} -> ${args[1]}` };
      }

      case 'mv': {
        if (args.length < 2) return { out: '', err: 'usage: mv <target> <new-name>' };
        const target = resolvePath(args[0], workingDir);
        if (!target || target.parentId === null) return { out: '', err: `mv: cannot find '${args[0]}'` };
        await renameVfsNode(target.id, args[1]);
        return { out: `Renamed ${args[0]} -> ${args[1]}` };
      }

      case 'rm': {
        const targetArg = args.find((a) => !a.startsWith('-'));
        if (!targetArg) return { out: '', err: 'usage: rm <path>' };
        const target = resolvePath(targetArg, workingDir);
        if (!target || target.parentId === null) return { out: '', err: `rm: cannot remove '${targetArg}'` };
        await deleteVfsNode(target.id);
        return { out: `Removed ${targetArg}` };
      }

      case 'find': {
        const basePath = args[0] && !args[0].startsWith('*') ? resolvePath(args[0], workingDir) : resolvePath(workingDir, '/');
        const pattern = (args[1] || (args[0]?.startsWith('*') ? args[0].replace(/\*/g, '') : '')).toLowerCase();
        if (!basePath) return { out: '', err: `find: '${args[0]}' not found` };
        const basePrefix = getPath(basePath.id) || '/';
        const matches = vfsNodes
          .map((n) => ({ node: n, path: getPath(n.id) || '/' }))
          .filter((item) => item.path.startsWith(basePrefix) && (!pattern || item.node.name.toLowerCase().includes(pattern)))
          .map((item) => item.path);
        return { out: matches.length ? matches.join('\n') : '(no matches)' };
      }

      case 'du': {
        const target = args[0] ? resolvePath(args[0], workingDir) : resolvePath(workingDir, '/');
        if (!target) return { out: '', err: `du: '${args[0]}' not found` };
        const prefix = getPath(target.id) || '/';
        const items = vfsNodes.filter((n) => n.type === 'file' && (getPath(n.id) || '/').startsWith(prefix));
        const total = items.reduce((sum, f) => sum + f.sizeBytes, 0);
        const linesOut = items.map((f) => `${String(f.sizeBytes).padStart(7, ' ')} B  ${getPath(f.id)}`);
        linesOut.push(`Total: ${total} B (${(total / 1024).toFixed(2)} KB) across ${items.length} files`);
        return { out: linesOut.join('\n') };
      }

      case 'stat': {
        if (!args[0]) return { out: '', err: 'usage: stat <path>' };
        const n = resolvePath(args[0], workingDir);
        if (!n) return { out: '', err: `stat: '${args[0]}' not found` };
        return {
          out: [
            `Name:     ${n.name || '/'}`,
            `Path:     ${getPath(n.id) || '/'}`,
            `Type:     ${n.type}`,
            `Size:     ${n.sizeBytes} bytes`,
            `Mime:     ${n.mimeType || (n.type === 'dir' ? 'inode/directory' : 'text/plain')}`,
            `Created:  ${new Date(n.createdAt).toLocaleString()}`,
            `Modified: ${new Date(n.updatedAt).toLocaleString()}`,
          ].join('\n'),
        };
      }

      case 'grep': {
        const { flags, pos } = getFlagsAndPositional(args);
        if (pos.length < 1) return { out: '', err: 'usage: grep [-i -n -v] <pattern> [file]' };
        const pattern = pos[0];
        const src = readTextSource(pos[1]);
        if (src.err) return { out: '', err: src.err };
        const ci = flags.has('i');
        const invert = flags.has('v');
        const showNum = flags.has('n');
        const needle = ci ? pattern.toLowerCase() : pattern;
        const matched = (src.text ?? '')
          .split('\n')
          .map((line, i) => ({ line, num: i + 1 }))
          .filter(({ line }) => {
            const hay = ci ? line.toLowerCase() : line;
            const hit = hay.includes(needle);
            return invert ? !hit : hit;
          })
          .map(({ line, num }) => (showNum ? `${num}: ${line}` : line));
        return { out: matched.join('\n') };
      }

      case 'wc': {
        const { flags, pos } = getFlagsAndPositional(args);
        const src = readTextSource(pos[0]);
        if (src.err) return { out: '', err: src.err };
        const text = src.text ?? '';
        const l = text === '' ? 0 : text.split('\n').length;
        const w = text.trim() ? text.trim().split(/\s+/).length : 0;
        const c = new TextEncoder().encode(text).length;
        if (flags.has('l')) return { out: String(l) };
        if (flags.has('w')) return { out: String(w) };
        if (flags.has('c')) return { out: String(c) };
        return { out: `${l} lines  ${w} words  ${c} bytes` };
      }

      case 'sort': {
        const { flags, pos } = getFlagsAndPositional(args);
        const src = readTextSource(pos[0]);
        if (src.err) return { out: '', err: src.err };
        let arr = (src.text ?? '').split('\n').sort((a, b) => a.localeCompare(b));
        if (flags.has('r')) arr.reverse();
        if (flags.has('u')) arr = Array.from(new Set(arr));
        return { out: arr.join('\n') };
      }

      case 'uniq': {
        const src = readTextSource(args[0]);
        if (src.err) return { out: '', err: src.err };
        const out: string[] = [];
        let prev: string | null = null;
        for (const l of (src.text ?? '').split('\n')) {
          if (l !== prev) out.push(l);
          prev = l;
        }
        return { out: out.join('\n') };
      }

      case 'tr': {
        if (args.length < 2) return { out: '', err: 'usage: <pipe> | tr <from> <to>' };
        const src = readTextSource(undefined);
        if (src.err) return { out: '', err: src.err };
        const [from, to] = args;
        let result = src.text ?? '';
        for (let i = 0; i < from.length; i++) {
          result = result.split(from[i]).join(to[i] ?? to[to.length - 1] ?? '');
        }
        return { out: result };
      }

      case 'rev': {
        const src = readTextSource(args[0]);
        if (src.err) return { out: '', err: src.err };
        return {
          out: (src.text ?? '')
            .split('\n')
            .map((l) => l.split('').reverse().join(''))
            .join('\n'),
        };
      }

      case 'base64': {
        const { flags, pos } = getFlagsAndPositional(args);
        const rawText = pos.length > 0 ? (resolvePath(pos[0], workingDir)?.content ?? pos.join(' ')) : stdin;
        if (rawText === null) return { out: '', err: 'usage: base64 [-d] <text|file>' };
        try {
          if (flags.has('d')) return { out: atob(rawText.trim()) };
          return { out: btoa(rawText) };
        } catch {
          return { out: '', err: 'base64: invalid input' };
        }
      }

      case 'json': {
        const src = readTextSource(args[0]);
        if (src.err) return { out: '', err: src.err };
        try {
          return { out: JSON.stringify(JSON.parse(src.text ?? ''), null, 2) };
        } catch (e) {
          return { out: '', err: `Invalid JSON: ${(e as Error).message}` };
        }
      }

      case 'calc': {
        if (args.length === 0) return { out: '', err: 'usage: calc <expression>' };
        try {
          return { out: String(safeMathEval(args.join(' '))) };
        } catch (e) {
          return { out: '', err: `calc: ${(e as Error).message}` };
        }
      }

      case 'cal': {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const today = now.getDate();
        const title = now.toLocaleDateString([], { month: 'long', year: 'numeric' });
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const rows: string[] = [`   ${title}`, 'Su Mo Tu We Th Fr Sa'];
        let line = '   '.repeat(firstDay);
        for (let d = 1; d <= daysInMonth; d++) {
          const cell = d === today ? `[${String(d).padStart(2)}]` : String(d).padStart(2, ' ');
          line += (d === today ? cell.slice(0, 2) : cell) + (d === today ? '*' : ' ');
          if ((firstDay + d) % 7 === 0 || d === daysInMonth) {
            rows.push(line.trimEnd());
            line = '';
          }
        }
        return { out: rows.join('\n') };
      }

      case 'uuid':
        return { out: crypto.randomUUID() };

      case 'hash': {
        const inputStr = args.length ? args.join(' ') : stdin;
        if (!inputStr) return { out: '', err: 'usage: hash <text>' };
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inputStr));
        const hex = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        return { out: hex };
      }

      case 'random': {
        const min = Number(args[0] ?? 1);
        const max = Number(args[1] ?? 100);
        return { out: String(Math.floor(Math.random() * (max - min + 1)) + min) };
      }

      case 'roll': {
        const sides = Math.max(2, Number(args[0]) || 6);
        return { out: `Rolled d${sides}: ${Math.floor(Math.random() * sides) + 1}` };
      }

      case 'flip':
        return { out: Math.random() < 0.5 ? 'Heads' : 'Tails' };

      case 'todo': {
        const sub = (args[0] || 'list').toLowerCase();
        const primaryNote = notes[0];
        if (!primaryNote) return { out: '', err: 'No notes available. Run `notes new Tasks` first.' };
        if (sub === 'list') {
          if (primaryNote.tasks.length === 0) return { out: `${primaryNote.title}: (no tasks)` };
          return {
            out: [
              `[${primaryNote.title}]`,
              ...primaryNote.tasks.map((t, i) => `${i + 1}. [${t.done ? 'x' : ' '}] ${t.text}`),
            ].join('\n'),
          };
        }
        if (sub === 'add' && args.length > 1) {
          const text = args.slice(1).join(' ');
          await saveNote({
            ...primaryNote,
            tasks: [...primaryNote.tasks, { id: `t-${Date.now().toString(36)}`, text, done: false }],
          });
          return { out: `Added task: "${text}"` };
        }
        if (sub === 'done' && args[1]) {
          const idx = Number(args[1]) - 1;
          if (!primaryNote.tasks[idx]) return { out: '', err: `Task #${args[1]} not found` };
          await saveNote({
            ...primaryNote,
            tasks: primaryNote.tasks.map((t, i) => (i === idx ? { ...t, done: !t.done } : t)),
          });
          return { out: `Toggled task #${args[1]}` };
        }
        return { out: '', err: 'usage: todo <list|add <text>|done <num>>' };
      }

      case 'notes': {
        const sub = (args[0] || 'list').toLowerCase();
        if (sub === 'list') {
          return {
            out: notes.length
              ? notes.map((n, i) => `${i + 1}. ${n.title} (${n.tasks.length} tasks)`).join('\n')
              : '(no notes)',
          };
        }
        if (sub === 'new' && args.length > 1) {
          const title = args.slice(1).join(' ');
          await saveNote({
            id: `note-${Date.now().toString(36)}`,
            title,
            body: '',
            pinned: false,
            tasks: [],
            updatedAt: Date.now(),
          });
          return { out: `Created note "${title}"` };
        }
        return { out: '', err: 'usage: notes <list|new <title>>' };
      }

      case 'neofetch':
      case 'fastfetch': {
        const nav = navigator as unknown as { deviceMemory?: number };
        const mem = nav.deviceMemory ? `${nav.deviceMemory} GB` : 'Restricted';
        const cores = navigator.hardwareConcurrency || 'N/A';
        return {
          out: [
            `  \\   /  ${envVars.USER}@velo`,
            `   \\ /   ---------------------`,
            `    V    OS: VELO Browser OS (Offline PWA)`,
            `   ===   Profile: ${getProfileLabel(settings.performanceProfile)}`,
            `         Theme: ${settings.presetId} (${settings.theme})`,
            `         Shell: ${settings.tweaks.taskbarStyler.shellLayout}`,
            `         Wallpaper: ${settings.wallpaper}`,
            `         Resolution: ${window.innerWidth}x${window.innerHeight}`,
            `         CPU / RAM: ${cores} threads / ${mem}`,
            `         Windows: ${windows.length} open · VFS: ${vfsNodes.length} nodes`,
          ].join('\n'),
        };
      }

      case 'ps':
        return {
          out: windows.length
            ? windows
                .map(
                  (w) =>
                    `${w.id.slice(0, 14).padEnd(15)} ${w.appId.padEnd(10)} ${w.isMinimized ? 'MIN' : w.isMaximized ? 'MAX' : `${w.bounds.w}x${w.bounds.h}`.padEnd(10)} ${w.title}`
                )
                .join('\n')
            : '(no open windows)',
        };

      case 'kill': {
        if (!args[0]) return { out: '', err: 'usage: kill <winId|appId>' };
        const match = windows.find((w) => w.id.includes(args[0]) || w.appId === args[0]);
        if (!match) return { out: '', err: `kill: no window matching '${args[0]}'` };
        closeWindow(match.id);
        return { out: `Closed ${match.title}` };
      }

      case 'focus': {
        if (!args[0]) return { out: '', err: 'usage: focus <winId|appId>' };
        const match = windows.find((w) => w.id.includes(args[0]) || w.appId === args[0]);
        if (!match) return { out: '', err: `focus: no window matching '${args[0]}'` };
        focusWindow(match.id);
        return { out: `Focused ${match.title}` };
      }

      case 'minimize': {
        if (!args[0]) return { out: '', err: 'usage: minimize <winId|appId>' };
        const match = windows.find((w) => w.id.includes(args[0]) || w.appId === args[0]);
        if (!match) return { out: '', err: `minimize: no window matching '${args[0]}'` };
        minimizeWindow(match.id);
        return { out: `Minimized ${match.title}` };
      }

      case 'maximize': {
        if (!args[0]) return { out: '', err: 'usage: maximize <winId|appId>' };
        const match = windows.find((w) => w.id.includes(args[0]) || w.appId === args[0]);
        if (!match) return { out: '', err: `maximize: no window matching '${args[0]}'` };
        maximizeWindow(match.id);
        return { out: `Toggled maximize on ${match.title}` };
      }

      case 'open': {
        const target = args[0];
        if (!target) return { out: '', err: 'usage: open <files|notes|settings|about|filepath>' };
        if (target === 'about' || target === 'about-veloos') {
          openApp('guide');
          return { out: 'Launched About VeloOS' };
        }
        const appIds: AppId[] = ['files', 'terminal', 'notes', 'settings', 'guide'];
        if (appIds.includes(target as AppId)) {
          openApp(target as AppId);
          return { out: `Launched ${target}` };
        }
        const fileNode = resolvePath(target, workingDir);
        if (fileNode) {
          openApp('files', { fileId: fileNode.id });
          return { out: `Opened ${getPath(fileNode.id)} in Files & Editor` };
        }
        return { out: '', err: `open: '${target}' not found` };
      }

      case 'tile': {
        const mode = args[0]?.toLowerCase();
        if (mode === 'off') {
          updateTweak('autoTile', { enabled: false });
          return { out: 'Auto-Tile OFF' };
        }
        if (mode && ['master-stack', 'grid', 'columns'].includes(mode)) {
          updateTweak('autoTile', { enabled: true, algorithm: mode as TweakConfig['autoTile']['algorithm'] });
          return { out: `Auto-Tile ON (${mode})` };
        }
        tileAllWindows();
        return { out: 'Tiled all open windows' };
      }

      case 'cascade':
        cascadeWindows();
        return { out: 'Cascaded windows' };

      case 'zen': {
        const next = args[0] === 'on' ? true : args[0] === 'off' ? false : !settings.zenMode;
        updateSettings({ zenMode: next });
        return { out: `Zen Mode ${next ? 'ON' : 'OFF'}` };
      }

      case 'icons': {
        const next = args[0] === 'on' ? true : args[0] === 'off' ? false : !settings.tweaks.desktopIcons.enabled;
        updateTweak('desktopIcons', { enabled: next });
        return { out: `Desktop Icons ${next ? 'ON' : 'OFF'}` };
      }

      case 'theme': {
        const mode = args[0]?.toLowerCase();
        if (mode === 'dark' || mode === 'light') {
          updateSettings({ theme: mode });
          return { out: `Theme set to ${mode}` };
        }
        return { out: '', err: 'usage: theme <dark|light>' };
      }

      case 'preset': {
        if (!args[0] || args[0] === 'list') {
          return { out: THEME_PRESETS.map((p) => `${p.id.padEnd(18)} ${p.desc}`).join('\n') };
        }
        const found = THEME_PRESETS.find((p) => p.id === args[0]);
        if (!found) return { out: '', err: `Unknown preset '${args[0]}'. Try 'preset list'.` };
        applyThemePreset(found.id);
        return { out: `Applied preset ${found.name}` };
      }

      case 'profile': {
        const raw = args.join(' ').trim().toLowerCase();
        const aliasMap: Record<string, PerformanceProfile> = {
          dogshit: 'ultra-light',
          'ultra-light': 'ultra-light',
          'low-end': 'balanced',
          'low end': 'balanced',
          balanced: 'balanced',
          'mid-ranged+': 'beefy',
          'mid-ranged +': 'beefy',
          'mid-ranged': 'beefy',
          'mid ranged +': 'beefy',
          'mid ranged': 'beefy',
          beefy: 'beefy',
        };
        const p = aliasMap[raw];
        if (!p) {
          return { out: '', err: 'usage: profile <dogshit|low-end|mid-ranged+>' };
        }
        applyPerformanceProfile(p);
        return { out: `Performance tier set to ${getProfileLabel(p)}` };
      }

      case 'wallpaper': {
        const wp = args[0]?.toLowerCase() as VeloSettings['wallpaper'];
        if (!['waves', 'mesh', 'grid', 'dots', 'blueprint', 'horizon', 'solid'].includes(wp)) {
          return { out: '', err: 'usage: wallpaper <waves|mesh|grid|dots|blueprint|horizon|solid>' };
        }
        updateSettings({ wallpaper: wp });
        return { out: `Wallpaper set to ${wp}` };
      }

      case 'tweak': {
        const sub = args[0]?.toLowerCase();
        const tweakKeys = Object.keys(settings.tweaks) as (keyof TweakConfig)[];
        if (!sub || sub === 'list') {
          return {
            out: tweakKeys
              .map((k) => `${k.padEnd(22)} [${settings.tweaks[k].enabled ? 'ON' : 'OFF'}]`)
              .join('\n'),
          };
        }
        if (sub === 'toggle' && args[1]) {
          const key = args[1] as keyof TweakConfig;
          if (!tweakKeys.includes(key)) return { out: '', err: `Unknown tweak '${args[1]}'. Run 'tweak list'.` };
          const next = !settings.tweaks[key].enabled;
          updateTweak(key, { enabled: next } as never);
          return { out: `Tweak ${key}: ${next ? 'ON' : 'OFF'}` };
        }
        if (sub === 'reset') {
          resetAllTweaks();
          return { out: 'All tweaks reset to defaults' };
        }
        return { out: '', err: 'usage: tweak <list|toggle <id>|reset>' };
      }

      case 'export': {
        const json = exportWorkspaceJson();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `velo-backup-${new Date().toISOString().slice(0, 10)}.velo.json`;
        a.click();
        URL.revokeObjectURL(url);
        notify('Exported .velo.json');
        return { out: 'Downloaded workspace backup (.velo.json)' };
      }

      default:
        return { out: '', err: `${cmd}: command not found (try 'help')` };
    }
  };

  const runCommandLine = async (raw: string) => {
    const trimmed = raw.trim();
    append('cmd', `${cwd} $ ${trimmed}`);
    if (!trimmed) return;

    setCmdHistory((prev) => [trimmed, ...prev.slice(0, 80)]);
    setHistIdx(-1);

    // Split sequential chains by ; or &&
    const chains = trimmed.split(/\s*(?:&&|;)\s*/).filter(Boolean);
    let activeDir = cwd;

    for (const chain of chains) {
      // Handle output redirect `>` or `>>`
      let cmdPipeline = chain;
      let redirectFile: string | null = null;
      let appendMode = false;

      const appendMatch = chain.match(/^(.*?)\s*>>\s*(\S+)$/);
      const writeMatch = chain.match(/^(.*?)\s*>\s*(\S+)$/);
      if (appendMatch) {
        cmdPipeline = appendMatch[1].trim();
        redirectFile = appendMatch[2].trim();
        appendMode = true;
      } else if (writeMatch) {
        cmdPipeline = writeMatch[1].trim();
        redirectFile = writeMatch[2].trim();
      }

      // Execute pipe stages
      const stages = cmdPipeline.split(/\s*\|\s*/).filter(Boolean);
      let pipeData: string | null = null;
      let failed = false;

      for (const stage of stages) {
        const res = await executeSingleCommand(stage, pipeData, activeDir);
        if (res.newCwd) activeDir = res.newCwd;
        if (res.err) {
          append('err', res.err);
          failed = true;
          break;
        }
        pipeData = res.out;
      }

      if (failed) break;

      if (redirectFile && pipeData !== null) {
        const existing = resolvePath(redirectFile, activeDir);
        if (existing && existing.type === 'file') {
          const nextContent = appendMode ? `${existing.content ?? ''}\n${pipeData}` : pipeData;
          await saveFileContent(existing.id, nextContent);
          append('out', `${appendMode ? 'Appended to' : 'Wrote'} ${redirectFile}`);
        } else {
          const parentPath = redirectFile.includes('/')
            ? redirectFile.slice(0, redirectFile.lastIndexOf('/')) || '/'
            : activeDir;
          const fileName = redirectFile.includes('/')
            ? redirectFile.slice(redirectFile.lastIndexOf('/') + 1)
            : redirectFile;
          const parentNode = resolvePath(parentPath, activeDir);
          if (!parentNode || parentNode.type !== 'dir') {
            append('err', `cannot write ${redirectFile}: parent directory not found`);
            break;
          }
          await createFile(parentNode.id, fileName, pipeData, fileName.endsWith('.md') ? 'text/markdown' : 'text/plain');
          append('out', `Created ${redirectFile}`);
        }
      } else if (pipeData) {
        append('out', pipeData);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setLines([]);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = input;
      setInput('');
      runCommandLine(val);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nextIdx = Math.min(cmdHistory.length - 1, histIdx + 1);
      if (cmdHistory[nextIdx] !== undefined) {
        setHistIdx(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = histIdx - 1;
      if (nextIdx < 0) {
        setHistIdx(-1);
        setInput('');
      } else if (cmdHistory[nextIdx] !== undefined) {
        setHistIdx(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(' ');
      const last = parts[parts.length - 1] || '';
      if (parts.length === 1) {
        const match = AVAILABLE_COMMANDS.find((c) => c.startsWith(last));
        if (match) setInput(match + ' ');
      } else {
        const curNode = resolvePath(cwd, '/');
        if (curNode) {
          const child = vfsNodes.find((n) => n.parentId === curNode.id && n.name.startsWith(last));
          if (child) {
            parts[parts.length - 1] = child.name;
            setInput(parts.join(' '));
          }
        }
      }
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="h-full flex flex-col bg-[#0F1115] text-slate-200 font-mono-velo text-xs p-3 cursor-text overflow-hidden"
    >
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
        {lines.map((line) => (
          <pre
            key={line.id}
            className={`whitespace-pre-wrap break-words leading-5 ${
              line.kind === 'cmd'
                ? 'text-blue-400 font-medium'
                : line.kind === 'err'
                  ? 'text-red-400'
                  : 'text-slate-300'
            }`}
          >
            {line.text}
          </pre>
        ))}
        <div ref={endRef} />
      </div>

      <div className="pt-2 border-t border-[#232833] flex items-center gap-2 shrink-0">
        <span className="text-emerald-400 shrink-0">{cwd} $</span>
        <input
          ref={inputRef}
          autoFocus
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoComplete="off"
          placeholder="type command (help, neofetch, tree, calc, todo)..."
          className="flex-1 bg-transparent outline-none text-slate-100 placeholder:text-slate-600"
        />
      </div>
    </div>
  );
};
