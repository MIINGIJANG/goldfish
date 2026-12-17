import { Component, type ReactNode } from 'react';

// 예상하지 못한 오류가 나도 빈 화면 대신 다시 시작할 수 있는 화면을 보여줘요.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen center" role="alert">
        <div className="feedback-emoji" aria-hidden>
          🙈
        </div>
        <h2 className="feedback-title">잠깐 문제가 생겼어요</h2>
        <p className="muted">기록은 그대로 남아 있어요. 다시 시작해 주세요.</p>
        <button type="button" className="retry-button" onClick={() => this.setState({ failed: false })}>
          다시 시작하기
        </button>
      </main>
    );
  }
}
