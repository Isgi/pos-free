import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve('scripts/update-template.mjs')
const sh = (cwd, cmd, ...a) => execFileSync(cmd, a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } })
const write = (dir, f, c) => { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), c) }
const commit = (dir, msg) => { sh(dir, 'git', 'add', '-A'); sh(dir, 'git', 'commit', '-qm', msg); return sh(dir, 'git', 'rev-parse', 'HEAD').trim() }

describe('update-template', () => {
  it('keeps user edits, merges, flags clashes, and records the version', () => {
    const up = mkdtempSync(join(tmpdir(), 'up-'))
    sh(up, 'git', 'init', '-q')
    const lines = (n) => Array.from({ length: n }, (_, i) => `line${i}`).join('\n') + '\n'
    write(up, 'untouched.txt', 'a\n'); write(up, 'theme.css', 'color: blue\n'); write(up, 'big.js', lines(20)); write(up, 'clash.js', 'x = 1\n'); write(up, 'gone.txt', 'bye\n')
    const v1 = commit(up, 'v1')
    write(up, 'untouched.txt', 'a2\n'); write(up, 'theme.css', 'color: red\n')
    write(up, 'big.js', lines(20).replace('line18', 'LINE18-upstream')); write(up, 'clash.js', 'x = 2\n'); write(up, 'new.txt', 'hi\n')
    sh(up, 'git', 'rm', '-q', 'gone.txt')
    const v2 = commit(up, 'v2')

    const me = mkdtempSync(join(tmpdir(), 'me-'))
    write(me, 'untouched.txt', 'a\n'); write(me, 'theme.css', 'color: blue\n'); write(me, 'big.js', lines(20).replace('line1\n', 'MINE1\n')); write(me, 'clash.js', 'x = 99\n'); write(me, 'gone.txt', 'bye\n')
    write(me, 'own.txt', 'mine only\n')
    writeFileSync(join(me, '.pos-free-version'), v1 + '\n')
    const run = (...a) => execFileSync('node', [script, '--repo', up, ...a], { cwd: me, encoding: 'utf8' })

    expect(run()).toContain('PREVIEW')
    expect(readFileSync(join(me, 'untouched.txt'), 'utf8')).toBe('a\n') // preview changes nothing

    const out = run('--apply')
    expect(readFileSync(join(me, 'untouched.txt'), 'utf8')).toBe('a2\n')
    expect(readFileSync(join(me, 'theme.css'), 'utf8')).toBe('color: red\n') // never edited by the user -> updated
    const big = readFileSync(join(me, 'big.js'), 'utf8')
    expect(big).toContain('MINE1')
    expect(big).toContain('LINE18-upstream')
    expect(readFileSync(join(me, 'clash.js'), 'utf8')).toContain('<<<<<<<')
    expect(readFileSync(join(me, 'own.txt'), 'utf8')).toBe('mine only\n')
    expect(existsSync(join(me, 'gone.txt'))).toBe(false)
    expect(readFileSync(join(me, 'new.txt'), 'utf8')).toBe('hi\n')
    expect(out).toContain('clash.js')
    expect(readFileSync(join(me, '.pos-free-version'), 'utf8').trim()).toBe(v1) // conflicts pending -> not advanced
    run('--init', v2)
    expect(run()).toContain('Already up to date')
  })
})
