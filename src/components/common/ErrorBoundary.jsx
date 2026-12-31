// React Error Boundary protecting the portal from unexpected runtime errors with bilingual recovery actions.

import React from 'react';
import { AlertTriangle, RefreshCw, PhoneCall } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Keep error details out of citizen-facing UI; surface in console only for development diagnostics.
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught an error:', error, info);
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-900"
      >
        <div className="max-w-lg w-full bg-white rounded-2xl border-2 border-ukSaffron shadow-lg p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-orange-100 text-ukSaffron flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" aria-hidden="true" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ukNavy">
            Something went wrong / कुछ तकनीकी समस्या आ गई
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">
            The SUGAM 1905 portal encountered an unexpected error. Please reload the page, or call toll-free CM Helpline 1905 directly for immediate assistance.
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            पोर्टल लोड करने में तकनीकी त्रुटि आई है। कृपया पृष्ठ को पुनः लोड करें या सीधे टोल-फ्री मुख्यमंत्री हेल्पलाइन 1905 पर कॉल करें।
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Portal / पुनः लोड करें</span>
            </button>
            <a
              href="tel:1905"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-sm font-bold"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>Call 1905</span>
            </a>
          </div>
        </div>
      </div>
    );
  }
}
