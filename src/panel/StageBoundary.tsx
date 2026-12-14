import { Component, type ReactNode } from 'react'

/**
 * Catches a thrown demo or a failed lazy chunk inside one panel's stage, so the
 * page around it keeps working. The fallback is one quiet line in the panel's theme.
 */
export class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return <p className="panel-stage-error">This demo didn't load. The links above still work.</p>
    return this.props.children
  }
}
