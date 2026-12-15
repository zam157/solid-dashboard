import { expect, it, vi } from 'vitest'
import { watchSession } from './workspace'

it('checks visible sessions on browser events only and removes listeners on cleanup', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn(async () => Response.json('scope'))
  vi.stubGlobal('fetch', fetch)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const stop = watchSession('scope', Date.now() + 3600000)
  try {
    await vi.advanceTimersByTimeAsync(60000)
    expect(fetch).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/session', { cache: 'no-store' })
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('online'))
    expect(fetch).toHaveBeenCalledTimes(1)
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(fetch).toHaveBeenCalledTimes(3)
  } finally {
    stop()
    window.dispatchEvent(new Event('focus'))
    hidden.mockRestore()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
  expect(fetch).toHaveBeenCalledTimes(3)
})
