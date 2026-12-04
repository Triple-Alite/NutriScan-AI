import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { AssistantMessage } from '../shared/types';

const SUGGESTED_PROMPTS = [
  'Compare the nutrition of Nigerian Jollof rice vs Ofada rice and Ayamase.',
  'How can I balance a meal of Egusi soup and pounded yam for steady energy?',
  'What are high-protein Nigerian breakfast options besides fried foods?',
  'How does boiling vs frying plantain change its calories and fat?',
];

export function AssistantPage() {
  const { isAuthenticated } = useAuth();
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoadingHistory(true);
    api
      .getAssistantMessages()
      .then((res) => setMessages(res.messages))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [isAuthenticated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const submitQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setSending(true);

    const optimisticUser: AssistantMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setInput('');

    try {
      const res = await api.sendAssistantChat({
        question: trimmed,
        history: messages,
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(err instanceof Error ? err.message : 'Unable to reach nutrition assistant.');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    if (isAuthenticated) {
      await api.clearAssistantMessages().catch(() => {});
    }
    setMessages([]);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#777B73]">
            Evidence-Grounded Guidance · West African & Global Foods
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            AI Nutrition Assistant
          </h1>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#777B73] hover:text-[#34443A] bg-[#EAE6DC]/70 rounded-lg cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Thread
          </button>
        )}
      </div>

      {/* Chat Container */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 flex flex-col min-h-[460px] max-h-[65vh]">
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loadingHistory ? (
            <div className="py-12 text-center text-sm text-[#777B73]">
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-8 space-y-6">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-base font-semibold text-[#34443A]">
                  Ask anything about meals, ingredients, cooking methods, or nutrient balance
                </h2>
                <p className="text-sm text-[#777B73] leading-relaxed">
                  Responses reference NutriScan AI&apos;s West African FAO/INFOODS and USDA
                  composition tables alongside your saved dietary preferences.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SUGGESTED_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => submitQuestion(q)}
                    className="text-left p-4 rounded-xl bg-[#F7F6F0] border border-[#34443A]/10 hover:border-[#34443A]/30 text-xs text-[#34443A] leading-relaxed transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-[#34443A] text-[#FFFFFF]'
                      : 'bg-[#F7F6F0] text-[#34443A] border border-[#34443A]/10'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.referencedFoods && msg.referencedFoods.length > 0 && (
                    <p className="text-[11px] text-[#777B73] pt-1 border-t border-[#34443A]/10">
                      Catalog references: {msg.referencedFoods.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-[#F7F6F0] border border-[#34443A]/10 inline-flex items-center gap-2 text-xs text-[#777B73]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Checking nutritional references...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div role="alert" className="mx-6 mb-3 p-3 rounded-lg bg-[#EAE6DC] text-xs text-[#7A2721]">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(input);
          }}
          className="p-4 border-t border-[#34443A]/10 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={1000}
            placeholder="Ask about calories, Nigerian dishes, protein swaps, or sodium..."
            className="flex-1 rounded-xl bg-[#F7F6F0] border border-[#34443A]/15 px-4 py-2.5 text-sm text-[#34443A]"
          />
          <button
            type="submit"
            disabled={sending || input.trim().length < 2}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] disabled:opacity-45 rounded-xl cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>

      <p className="text-xs text-[#777B73] leading-relaxed">
        General nutritional guidance only. Exact values vary by household recipe, oil quantity, and
        portion size; consult a registered dietitian or physician for clinical dietary needs.
      </p>
    </div>
  );
}
