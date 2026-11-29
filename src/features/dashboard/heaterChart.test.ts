import { act, renderHook } from '@testing-library/react'
import { useHeaterChart } from './heaterChart'

const KEY = 'ams.heaterChart'

describe('useHeaterChart (spec 022)', () => {
  beforeEach(() => localStorage.clear())

  it('starts on hot water', () => {
    const { result } = renderHook(() => useHeaterChart())
    expect(result.current[0]).toBe('water')
  })

  it('reads a stored electricity choice', () => {
    localStorage.setItem(KEY, 'electricity')
    const { result } = renderHook(() => useHeaterChart())
    expect(result.current[0]).toBe('electricity')
  })

  it('reads any other stored value as hot water', () => {
    localStorage.setItem(KEY, 'something else')
    const { result } = renderHook(() => useHeaterChart())
    expect(result.current[0]).toBe('water')
  })

  it('writes a change to the device', () => {
    const { result } = renderHook(() => useHeaterChart())
    act(() => result.current[1]('electricity'))
    expect(result.current[0]).toBe('electricity')
    expect(localStorage.getItem(KEY)).toBe('electricity')
  })
})
