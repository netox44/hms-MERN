import { Component } from "react";
export default class ErrorBoundary extends Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(error, info){console.error("Application rendering failed:", error); if (info?.componentStack) console.error("React component stack:", info.componentStack);}
  render(){return this.state.failed ? <main className="application-error" role="alert"><h1>Let’s try that again.</h1><p>Something interrupted this page. Your saved information has not been changed.</p><button type="button" onClick={()=>window.location.reload()}>Reload page</button><a href="/">Return to the hotel</a></main> : this.props.children;}
}
