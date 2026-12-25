import { Component, type ReactNode } from "react";

interface BlockErrorBoundaryProps {
  blockId: string;
  blockType: string;
  /** When this value changes, a failed block is tried again (e.g. after an edit). */
  resetKey: unknown;
  children: ReactNode;
}

/**
 * Catches a crash inside one block (e.g. stored data that does not match the
 * block's props) so the rest of the page still renders. The broken block is
 * skipped and the error is logged.
 */
export class BlockErrorBoundary extends Component<
  BlockErrorBoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    const { blockType, blockId } = this.props;
    console.error(`Block "${blockType}" (id: ${blockId}) failed to render`, error);
  }

  componentDidUpdate(previous: BlockErrorBoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
