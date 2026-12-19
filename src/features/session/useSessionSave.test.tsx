import { fireEvent, render, screen, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useSessionSave } from './useSessionSave'

vi.mock('../../state/hooks', () => ({ useT: () => (key: string) => key }))
afterEach(cleanup)

it('retains the failed action, locks progression and retries only on request', async () => {
  const write = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('full')).mockResolvedValue(undefined)
  function View() {
    const { run, blocked, notice } = useSessionSave()
    return <>{notice}<button disabled={blocked} onClick={() => { void run(write); void run(write) }}>Save</button></>
  }
  render(<View />)
  fireEvent.click(screen.getByText('Save'))
  expect(await screen.findByRole('alert')).toHaveTextContent('session.saveFailed')
  expect(screen.getByText('Save')).toBeDisabled()
  expect(write).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByText('session.retrySave'))
  await vi.waitFor(() => expect(screen.getByText('Save')).toBeEnabled())
  expect(screen.queryByRole('alert')).toBeNull()
  expect(write).toHaveBeenCalledTimes(2)
})
