#!/usr/bin/env node
// Brings template updates into a user's folder WITHOUT losing the user's own edits.
//
//   node scripts/update-template.mjs --init [sha]     remember which template version this folder is on
//   node scripts/update-template.mjs                  preview only (changes nothing)
//   node scripts/update-template.mjs --apply          apply; originals are copied to .pos-free-backup/
//   options: --base <sha> (version the folder started from), --repo <url-or-path>
//
// Per file, comparing  base (template version the folder started from),
// new (latest template) and yours:
//   yours == base          -> take new           (you never touched it)
//   yours == new           -> nothing to do
//   both changed (text)    -> 3-way merge        (conflict markers if the same lines changed)
//   both changed (binary)  -> keep yours, new copy saved as <file>.pos-free-new
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const VERSION_FILE = '.pos-free-version'
const args = process.argv.slice(2)
const flag = (n) => args.includes(n)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const repo = opt('--repo') ?? 'https://github.com/Isgi/pos-free'

const git = (cwd, ...a) => execFileSync('git', a, { cwd, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
const text = (b) => b.toString('utf8').trim()
const isBinary = (b) => b.includes(0)
const same = (a, b) => a && b && a.equals(b)

function remoteHead() {
  return text(execFileSync('git', ['ls-remote', repo, 'HEAD'])).split(/\s/)[0]
}

if (flag('--init')) {
  const given = opt('--init')
  const sha = given && !given.startsWith('--') ? given : remoteHead()
  writeFileSync(VERSION_FILE, sha + '\n')
  console.log(`Recorded template version ${sha.slice(0, 7)} in ${VERSION_FILE}`)
  process.exit(0)
}

const base = opt('--base') ?? (existsSync(VERSION_FILE) ? readFileSync(VERSION_FILE, 'utf8').trim() : null)
if (!base) {
  console.error(`No ${VERSION_FILE}. Find the template commit this folder started from and pass it: --base <sha>`)
  process.exit(2)
}

const work = mkdtempSync(join(tmpdir(), 'pos-free-'))
try {
  execFileSync('git', ['clone', '--quiet', repo, work], { stdio: 'inherit' })
  const next = text(git(work, 'rev-parse', 'HEAD'))
  if (next === base) {
    console.log('Already up to date.')
    rmSync(work, { recursive: true, force: true })
    process.exit(0)
  }
  const show = (sha, p) => git(work, 'show', `${sha}:${p}`)
  const changes = text(git(work, 'diff', '--no-renames', '--name-status', base, next))
    .split('\n').filter(Boolean).map((l) => l.split('\t'))

  const apply = flag('--apply')
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const report = { updated: [], added: [], removed: [], merged: [], conflicts: [], kept: [] }
  const backup = (p) => {
    if (!existsSync(p)) return
    const to = join('.pos-free-backup', stamp, p)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(p, to)
  }
  const put = (p, data) => {
    if (!apply) return
    backup(p)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, data)
  }

  for (const [status, p] of changes) {
    const mine = existsSync(p) ? readFileSync(p) : null
    const old = status === 'A' ? null : show(base, p)
    const neu = status === 'D' ? null : show(next, p)
    if (status === 'D') {
      if (!mine) continue
      if (same(mine, old)) {
        if (apply) { backup(p); unlinkSync(p) }
        report.removed.push(p)
      } else report.kept.push(`${p} (removed upstream, but you edited it)`)
    } else if (status === 'A') {
      if (!mine) { put(p, neu); report.added.push(p) }
      else if (!same(mine, neu)) {
        if (apply) writeFileSync(p + '.pos-free-new', neu)
        report.conflicts.push(`${p} (new upstream file, yours differs; copy in ${p}.pos-free-new)`)
      }
    } else if (!mine) {
      report.kept.push(`${p} (you deleted it)`)
    } else if (same(mine, neu)) {
      // already current
    } else if (same(mine, old)) {
      put(p, neu); report.updated.push(p)
    } else if (isBinary(mine) || isBinary(neu) || isBinary(old)) {
      if (apply) writeFileSync(p + '.pos-free-new', neu)
      report.conflicts.push(`${p} (binary; yours kept, new copy in ${p}.pos-free-new)`)
    } else {
      const d = mkdtempSync(join(tmpdir(), 'merge-'))
      writeFileSync(join(d, 'mine'), mine)
      writeFileSync(join(d, 'base'), old)
      writeFileSync(join(d, 'new'), neu)
      let merged, clashes = 0
      try {
        merged = execFileSync('git', ['merge-file', '-p', '-L', 'yours', '-L', 'template-old', '-L', 'template-new', join(d, 'mine'), join(d, 'base'), join(d, 'new')], { maxBuffer: 1 << 28 })
      } catch (e) {
        clashes = e.status
        merged = e.stdout
      }
      rmSync(d, { recursive: true, force: true })
      put(p, merged)
      if (clashes > 0) report.conflicts.push(`${p} (${clashes} clash${clashes > 1 ? 'es' : ''}; look for <<<<<<< markers)`)
      else report.merged.push(p)
    }
  }

  const names = changes.map((c) => c[1])
  console.log(`${apply ? 'APPLIED' : 'PREVIEW (nothing changed; add --apply)'}: ${base.slice(0, 7)} -> ${next.slice(0, 7)}`)
  for (const [k, v] of Object.entries(report)) if (v.length) console.log(`\n${k} (${v.length}):\n  ${v.join('\n  ')}`)
  console.log('\nNext steps:')
  if (names.includes('package.json')) console.log('  - package.json changed: run npm install')
  const migrations = names.filter((n) => /migrations\//.test(n) || n === 'tgcloud/schema.js')
  if (migrations.length) console.log('  - database changes: run the migration step (npm run cf:db  or  npx tgcloud migrate --safe)')
  if (names.some((n) => n.startsWith('cloudflare/endpoints') || n.startsWith('tgcloud/handlers') || n.startsWith('tgcloud/lib/bot'))) console.log('  - bot changes: Cloudflare users re-run npm run cf:telegram -- <url>')
  console.log('  - npm test, then deploy')
  if (apply) {
    if (report.conflicts.length) console.log(`  - resolve the conflicts above, then: node scripts/update-template.mjs --init ${next}`)
    else {
      writeFileSync(VERSION_FILE, next + '\n')
      console.log(`  - ${VERSION_FILE} now ${next.slice(0, 7)}`)
    }
    console.log(`  - originals were copied to .pos-free-backup/${stamp}/`)
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
