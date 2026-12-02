import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Send, Sparkles, X } from 'lucide-react';
import type { AgentMessage, AgentSuggestedAction, CareerOSState } from '../types';
import { sendAgentChat } from '../services/careerApi';

interface AgentPanelProps {
  state: CareerOSState;
  mode: 'full' | 'drawer';
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
  onCloseDrawer?: () => void;
  onAppendAgentMessages: (userMsg: AgentMessage, assistantMsg: AgentMessage) => void;
  onApplyAgentAction: (messageId: string, action: AgentSuggestedAction) => void;
}

const QUICK_PROMPTS = [
  'Audit my current CareerOS state and tell me my highest-leverage step this week.',
  'Design a 2-week sprint connecting my missing skills to my Linear interview.',
  'Suggest a new portfolio project and add the milestone to my Roadmap.',
  'Sharpen my Professional Identity headline based on my shipped projects.',
];

export const AgentPanel: React.FC<AgentPanelProps> = ({
  state,
  mode,
  initialPrompt,
  onClearInitialPrompt,
  onCloseDrawer,
  onAppendAgentMessages,
  onApplyAgentAction,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [state.agentMessages, loading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setInput('');
    setLoading(true);
    setError(null);

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AgentMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowLabel,
    };

    try {
      const res = await sendAgentChat(trimmed, state.agentMessages, state);
      const assistantMsg: AgentMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: nowLabel,
        suggestedActions: res.suggestedActions,
      };
      onAppendAgentMessages(userMsg, assistantMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Career Agent.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div
      className={`flex flex-col bg-white ${
        mode === 'full'
          ? 'border border-slate-200 rounded-xl h-[calc(100vh-11rem)] min-h-[540px]'
          : 'h-full'
      }`}
    >
      {/* Header */}
      <div className="px-5 py-4 bg-[#0B1220] text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 rounded-t-xl">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white">
            Your AI Career Agent
          </h2>
          <p className="text-xs font-medium text-teal-300">
            Make everything connected
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            Reads all 7 modules live · Proposes one-click updates across your OS
          </p>
        </div>
        {mode === 'drawer' && onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
            aria-label="Close AI Career Agent drawer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Live Context Summary Strip */}
      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums shrink-0">
        <span>
          Track: <strong className="text-blue-700">{state.profile.targetTrack}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-emerald-700">
            {state.skills.filter((s) => s.status === 'proficient').length}/{state.skills.length}
          </strong>{' '}
          skills proficient
        </span>
        <span aria-hidden="true">·</span>
        <span>{state.projects.filter((p) => p.status === 'shipped').length} shipped projects</span>
        <span aria-hidden="true">·</span>
        <span>{state.jobs.length} target roles</span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {state.agentMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 border border-slate-200 text-slate-800'
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {/* Connected OS Action Chips */}
              {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Connected OS Actions
                  </div>
                  <div className="space-y-2">
                    {msg.suggestedActions.map((act) => (
                      <div
                        key={act.id}
                        className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            {act.label}
                          </div>
                          {act.summary && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {act.summary}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={act.applied}
                          onClick={() => onApplyAgentAction(msg.id, act)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            act.applied
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-blue-700 text-white hover:bg-blue-800'
                          }`}
                        >
                          {act.applied ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Applied to OS
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" /> Apply Action
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 px-1 tabular-nums">
              {msg.timestamp}
            </span>
          </div>
        ))}

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 w-fit"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" aria-hidden="true" />
            Analyzing your CareerOS modules...
          </div>
        )}

        {error && (
          <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </div>
        )}
      </div>

      {/* Quick Prompts + Composer */}
      <div className="p-4 border-t border-slate-200 space-y-3 shrink-0 bg-white">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              disabled={loading}
              className="px-2.5 py-1.5 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            aria-label="Message AI Career Agent"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything across Discover, Roadmap, Skills, Projects, or Jobs..."
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
