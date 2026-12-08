import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, Send, Sparkles, Trash2 } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import { appendChatMessage, clearChatSession } from '../../lib/firestoreService.ts';
import { GarmentImage } from '../GarmentImage.tsx';

const SUGGESTED_PROMPTS = [
  'What should I wear to college tomorrow?',
  'Suggest an outfit for a wedding using my wardrobe',
  'Which colors match my darkest trousers?',
  'How can I style my favorite shirt differently?',
  'Suggest an outfit for rainy weather',
  'How can I reuse my least-worn clothes?',
];

export function StylistChatView() {
  const {
    firebaseUser,
    wardrobe,
    stylePreferences,
    chatMessages,
    aiConfigured,
    refreshChat,
    showToast,
  } = useStyleSense();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const sendMessage = async (text: string) => {
    if (!firebaseUser || !text.trim() || sending) return;
    const clean = text.trim();
    setInput('');
    setErrorMsg(null);
    setSending(true);

    try {
      await appendChatMessage(firebaseUser.uid, {
        sessionId: 'default',
        role: 'user',
        content: clean,
        referencedItemIds: [],
      });
      await refreshChat();

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: chatMessages,
          wardrobe,
          preferences: stylePreferences,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'StyleSense AI could not reply.');
      }

      await appendChatMessage(firebaseUser.uid, {
        sessionId: 'default',
        role: 'assistant',
        content: data.reply,
        referencedItemIds: Array.isArray(data.referencedItemIds) ? data.referencedItemIds : [],
      });
      await refreshChat();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClear = async () => {
    if (!firebaseUser) return;
    try {
      await clearChatSession(firebaseUser.uid, 'default');
      await refreshChat();
      showToast('Chat history cleared.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 rounded-2xl border border-[#E5DDD3] bg-white flex flex-col h-[72vh] min-h-[520px]">
        <div className="px-6 py-4 border-b border-[#E5DDD3] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#9E5E64]/15 text-[#9E5E64] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-[#232120]">StyleSense AI</h2>
              <p className="text-xs text-[#6E5D53]">
                Grounded in {wardrobe.length} item{wardrobe.length === 1 ? '' : 's'} from your wardrobe
              </p>
            </div>
          </div>
          {chatMessages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 text-xs text-[#6E5D53] hover:text-[#8C2F2D]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
              <p className="font-display text-2xl font-semibold text-[#232120]">
                Ask your personal stylist
              </p>
              <p className="text-sm text-[#6E5D53] leading-relaxed">
                Ask about tomorrow&apos;s outfit, color pairings, weather layering, or how to restyle
                pieces you already own.
              </p>
            </div>
          ) : (
            chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#232120] text-[#FAF8F5]'
                      : 'bg-[#FAF8F5] border border-[#E5DDD3] text-[#232120]'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.role === 'assistant' &&
                  msg.referencedItems &&
                  msg.referencedItems.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2 max-w-[85%]">
                      {msg.referencedItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-2 rounded-xl border border-[#E5DDD3] bg-white p-2 pr-3"
                        >
                          <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0">
                            <GarmentImage
                              src={item.imageUrl}
                              alt={item.name}
                              colorHex={item.colorHex}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="text-xs">
                            <p className="font-medium text-[#232120]">{item.name}</p>
                            <p className="text-[11px] text-[#8C7F77]">{item.color}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {errorMsg && (
          <div className="mx-6 mb-2 rounded-lg border border-[#B94A48]/30 bg-[#B94A48]/10 px-3.5 py-2 text-xs text-[#8C2F2D]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 border-t border-[#E5DDD3] flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              aiConfigured
                ? 'Ask StyleSense AI what to wear...'
                : 'Configure GEMINI_API_KEY in Secrets to chat with StyleSense AI'
            }
            disabled={sending || !aiConfigured}
            className="flex-1 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-4 py-2.5 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim() || !aiConfigured}
            className="px-4 py-2.5 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-50 flex items-center gap-2"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Suggested Questions */}
      <div className="lg:col-span-4 rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4 h-fit">
        <h3 className="font-semibold text-base text-[#232120]">Suggested Questions</h3>
        <p className="text-xs text-[#6E5D53]">
          Tap any question to ask StyleSense AI using your real closet data.
        </p>
        <div className="space-y-2">
          {SUGGESTED_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending || !aiConfigured}
              onClick={() => sendMessage(q)}
              className="w-full text-left p-3 rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] hover:border-[#9E5E64] text-xs font-medium text-[#232120] transition-colors disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
