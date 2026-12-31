import { Component, type ReactNode } from 'react'
import { act, cleanup, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const reportError = vi.hoisted(() => vi.fn())
vi.mock('@/lib/feedback-api', () => ({ reportError }))

const CHROME = "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node."
const domError = () => new DOMException(CHROME, 'NotFoundError')

let DomErrorBoundary: typeof import('./DomErrorBoundary').default
let ErrorPage: typeof import('../error').default

type OuterProps = { children: ReactNode; onError?: (e: unknown) => void; fallback?: (e: Error) => ReactNode }

/** Stands in for Next's error.tsx boundary. */
class Outer extends Component<OuterProps, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: unknown) {
    this.props.onError?.(error)
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return this.props.fallback ? this.props.fallback(error) : <p>fallback</p>
  }
}

function Thrower({ error }: { error: Error }): ReactNode {
  throw error
}

const sentDetail = () => JSON.parse(reportError.mock.calls[0][0].detail)

beforeEach(async () => {
  vi.resetModules()
  reportError.mockReset()
  reportError.mockResolvedValue(undefined)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  document.documentElement.lang = 'es'
  DomErrorBoundary = (await import('./DomErrorBoundary')).default
  ErrorPage = (await import('../error')).default
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('DomErrorBoundary', () => {
  it('renders its children with no markup of its own', () => {
    const tree = <><header>a</header><main>b</main></>
    expect(renderToStaticMarkup(<DomErrorBoundary>{tree}</DomErrorBoundary>)).toBe(renderToStaticMarkup(tree))
    const { container } = render(<DomErrorBoundary>{tree}</DomErrorBoundary>)
    expect(container.innerHTML).toBe('<header>a</header><main>b</main>')
    expect(reportError).not.toHaveBeenCalled()
  })

  it('reports the component stack and rethrows the same error', () => {
    const error = domError()
    const onError = vi.fn()
    const view = render(
      <Outer onError={onError}>
        <DomErrorBoundary><section><Thrower error={error} /></section></DomErrorBoundary>
      </Outer>,
    )
    expect(view.container.textContent).toBe('fallback')
    expect(onError).toHaveBeenCalledWith(error)
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(sentDetail().components.slice(0, 2)).toEqual(['Thrower', 'section'])
  })

  it('sends one report when error.tsx then shows the same error', async () => {
    const view = render(
      <Outer fallback={(e) => <ErrorPage error={e} reset={() => {}} />}>
        <DomErrorBoundary><Thrower error={domError()} /></DomErrorBoundary>
      </Outer>,
    )
    await act(async () => {})
    expect(view.container.textContent).toContain('Algo salió mal')
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(sentDetail().kind).toBe('dom-diagnostic')
  })

  it('leaves the report of other errors on error.tsx as it was', async () => {
    render(<ErrorPage error={new TypeError('x is undefined')} reset={() => {}} />)
    await act(async () => {})
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(reportError.mock.calls[0][0].message).toBe('TypeError: x is undefined')
  })

  it('catches a real removeChild failure after something moved the node', () => {
    const onError = vi.fn()
    const Page = ({ show }: { show: boolean }) => <div>{show && <span>hola</span>}</div>
    const tree = (show: boolean) => (
      <Outer onError={onError}>
        <DomErrorBoundary><Page show={show} /></DomErrorBoundary>
      </Outer>
    )
    const view = render(tree(true))
    // What a translator does: wrap React's node in one of its own.
    const span = view.container.querySelector('span')!
    const font = document.createElement('font')
    span.replaceWith(font)
    font.appendChild(span)
    // jsdom's message leaves out the method name; give its real failure Chrome's wording.
    const remove = Node.prototype.removeChild
    vi.spyOn(Node.prototype, 'removeChild').mockImplementation(function <T extends Node>(this: Node, child: T): T {
      try {
        return remove.call(this, child) as T
      } catch {
        throw domError()
      }
    })

    view.rerender(tree(false))

    expect(view.container.textContent).toBe('fallback')
    expect(onError.mock.calls[0][0].name).toBe('NotFoundError')
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(sentDetail().components).toContain('div')
  })

  it('passes other errors through untouched', () => {
    const error = new Error('NEXT_HTTP_ERROR_FALLBACK;404')
    const onError = vi.fn()
    render(
      <Outer onError={onError}>
        <DomErrorBoundary><Thrower error={error} /></DomErrorBoundary>
      </Outer>,
    )
    expect(onError).toHaveBeenCalledWith(error)
    expect(reportError).not.toHaveBeenCalled()
  })

  it('still rethrows when reporting fails', () => {
    reportError.mockImplementation(() => { throw new Error('offline') })
    const error = domError()
    const onError = vi.fn()
    render(
      <Outer onError={onError}>
        <DomErrorBoundary><Thrower error={error} /></DomErrorBoundary>
      </Outer>,
    )
    expect(onError).toHaveBeenCalledWith(error)
  })
})
