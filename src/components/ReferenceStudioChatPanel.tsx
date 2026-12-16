import React, { useState } from 'react';
import { Loader2, Send, Sparkles } from 'lucide-react';
import {
  ReferenceStudioChatMessage,
  ReferenceStudioPromptResult,
  ReferenceVariationMode,
  sendReferenceStudioChat,
} from '../services/geminiClient';
import { AspectRatioId, Project, ReferenceCategoryId } from '../types/project';

interface ReferenceStudioChatPanelProps {
  project: Project;
  category: ReferenceCategoryId;
  categoryLabelEs: string;
  aspectRatio: AspectRatioId;
  variationMode: ReferenceVariationMode;
  attachments?: Array<{ name: string; dataUrl: string }>;
  onApplyPromptResult: (result: ReferenceStudioPromptResult) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const ReferenceStudioChatPanel: React.FC<ReferenceStudioChatPanelProps> = ({
  project,
  category,
  categoryLabelEs,
  aspectRatio,
  variationMode,
  attachments = [],
  onApplyPromptResult,
  onNotify,
}) => {
  const [messages, setMessages] = useState<ReferenceStudioChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;

    const userMsg: ReferenceStudioChatMessage = {
      id: `rc_u_${Date.now()}`,
      role: 'user',
      content,
      createdAt: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft('');
    setSending(true);

    try {
      const res = await sendReferenceStudioChat(project, {
        category,
        categoryLabelEs,
        aspectRatio,
        variationMode,
        messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        images: attachments,
      });

      const assistantMsg: ReferenceStudioChatMessage = {
        id: `rc_a_${Date.now()}`,
        role: 'assistant',
        content: res.replyEs,
        createdAt: Date.now(),
        promptResult: res.promptResult,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (res.promptResult) {
        onApplyPromptResult(res.promptResult);
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'No se pudo consultar a Gemini.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#111317] flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.07] flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-[#E5A93C]" />
        <h3 className="text-[13px] font-semibold text-[#F4F5F7]">
          Asistente de iteración de referencia
        </h3>
      </div>

      <div className="p-4 space-y-3 max-h-72 overflow-y-auto">
        {messages.length === 0 ? (
          <p className="text-[12px] text-[#7E8794]">
            Pide ajustes rápidos sobre iluminación, textura, cámara o fidelidad al ADN y aplicaré el prompt actualizado automáticamente.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl px-3.5 py-2.5 text-[12.5px] leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#E5A93C]/12 border border-[#E5A93C]/25 text-[#F4F5F7] ml-6'
                  : 'bg-[#0C0E11] border border-white/[0.07] text-[#D1D5DB] mr-6'
              }`}
            >
              {m.content}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => void handleSend(e)}
        className="p-3 border-t border-white/[0.07] flex items-center gap-2 bg-[#0E1014]"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={sending}
          placeholder="Ej: hazla más minimalista y con luz fría cenital..."
          className="flex-1 px-3 py-2 rounded-lg bg-[#151820] border border-white/[0.09] text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]/50"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold disabled:opacity-45 transition-colors"
        >
          {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
        </button>
      </form>
    </div>
  );
};
