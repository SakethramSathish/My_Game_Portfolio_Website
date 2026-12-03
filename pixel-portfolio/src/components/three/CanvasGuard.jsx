import { Component } from 'react';

/**
 * WebGL contexts can fail for reasons outside our control (blocked hardware
 * acceleration, driver quirks, lost context). A 3D flourish must never be able
 * to blank the portfolio, so every canvas is wrapped and degrades to a
 * static drawn fallback.
 */
export default class CanvasGuard extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (typeof console !== 'undefined' && console.debug) {
      console.debug('[pxl] 3D layer unavailable, using fallback:', error?.message);
    }
    this.props.onFail?.(error);
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
