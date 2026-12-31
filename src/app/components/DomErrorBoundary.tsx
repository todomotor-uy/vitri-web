'use client'

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { isDomMutationError, reportDomError } from '@/lib/dom-diagnostics'

type State = { error: unknown; rethrow: boolean }

/**
 * Records which component a removeChild / insertBefore error came from, then
 * hands the same error to the next boundary (error.tsx or global-error.tsx).
 * Renders its children directly, so normal pages get no extra markup.
 *
 * The rethrow waits until after componentDidCatch: throwing from the first
 * fallback render would discard this boundary before React gave it the stack.
 *
 * Next.js puts error.tsx around a segment's layout, not inside the root one, so
 * this sees a page's errors only from a segment layout.
 */
export default class DomErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, rethrow: false }

  static getDerivedStateFromError(error: unknown) {
    // Everything else (notFound, redirect, other crashes) passes straight through.
    if (!isDomMutationError(error)) throw error
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    reportDomError(error, { componentStack: info.componentStack })
    this.setState({ rethrow: true })
  }

  render() {
    const { error, rethrow } = this.state
    if (rethrow) throw error
    return error ? null : this.props.children
  }
}
