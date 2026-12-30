import { beforeEach, describe, expect, it, vi } from 'vitest'
import { splitMessage } from '@/lib/channels/split-message'

// A long paragraph has no line break to split at. It used to go out whole, over
// the platform's limit, and the customer never got the answer.

const words = Array.from({ length: 1500 }, (_, i) => `word${i}`)
const paragraph = words.join(' ')

describe('splitMessage', () => {
  it('leaves a short reply alone', () => {
    expect(splitMessage('hi\nthere', 100)).toEqual(['hi\nthere'])
  })

  it('splits at line breaks when there are some', () => {
    expect(splitMessage('one two\nthree four\nfive', 12)).toEqual(['one two', 'three four', 'five'])
  })

  it('splits a long paragraph between words', () => {
    const parts = splitMessage(paragraph, 1990)
    expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(1990)
    expect(parts.join(' ')).toBe(paragraph)
  })

  it('splits text with no breaks at all at the limit', () => {
    expect(splitMessage('a'.repeat(25), 10)).toEqual(['a'.repeat(10), 'a'.repeat(10), 'a'.repeat(5)])
  })

  it('uses the whole limit when a break comes right after it', () => {
    expect(splitMessage('0123456789\nabc', 10)).toEqual(['0123456789', 'abc'])
  })

  it('keeps the indentation of the line it splits at', () => {
    expect(splitMessage('def f():\n    return 1', 12)).toEqual(['def f():', '    return 1'])
  })
})

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn<(url: string, init: RequestInit) => Promise<Response>>() }))
vi.mock('@/lib/mock-mode', () => ({ MOCK_EXTERNALS: false }))
vi.mock('@/lib/db/queries/integrations', () => ({ getIntegration: vi.fn(async () => ({ enabled: 1, bot_token: 'token' })) }))
vi.mock('@/lib/google-chat/auth', () => ({ getGoogleChatAccessToken: vi.fn(async () => 'token') }))

describe('a long paragraph reaches the customer in full', () => {
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async () =>
      new Response(JSON.stringify({ ok: true, ts: '1.1', id: '1', name: 'spaces/1/messages/1', result: { message_id: 1 } }))
    )
    vi.stubGlobal('fetch', fetchMock)
    return () => vi.unstubAllGlobals()
  })

  it.each([
    ['Slack', 3000, async () => (await import('@/lib/slack/send')).sendToSlackChannel('C1', paragraph, 3)],
    ['Discord', 2000, async () => (await import('@/lib/discord/send')).sendToChannel('1', paragraph, 3)],
    ['Telegram', 4096, async () => (await import('@/lib/telegram/send')).sendToTelegramChat('1', paragraph, 3)],
    ['Google Chat', 4096, async () => (await import('@/lib/google-chat/send')).sendToGoogleChatSpace('spaces/1', paragraph)],
  ])('%s, within its %i characters', async (_name, limit, send) => {
    expect((await send()).outcome).toBe('sent')
    const sent = fetchMock.mock.calls.map(([, init]) => {
      const body = JSON.parse(String(init.body)) as { text?: string; content?: string }
      return body.text ?? body.content ?? ''
    })
    expect(Math.max(...sent.map((text) => text.length))).toBeLessThanOrEqual(limit)
    expect(sent.join(' ')).toBe(paragraph)
  })
})
