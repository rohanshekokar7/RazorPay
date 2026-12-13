'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Settings2,
  X,
  ShieldAlert,
  BadgeCheck,
  SquarePen,
  Mic,
  FastForward,
  History,
  Copy,
  Check,
  RotateCcw,
  RefreshCw,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { PaymentLink } from './PaymentLink';
import { AuditLog } from './AuditTrailConsole';
import { useAgent } from '@/context/AgentContext';
import { useToast } from '@/context/ToastContext';
import { AgentSettings } from './AgentSettings';
import { ChatProductCard } from './ChatProductCard';
import { ChatOfferCard } from './ChatOfferCard';
import { getImageUrl } from '@/lib/getImageUrl';
import type { Product } from '@/context/CartContext';
import type { CustomerFacingOffer } from '@/lib/offerService';
import type { AiGridFilter } from '@/components/ProductGrid';
import { STORE_CATEGORIES } from '@/components/Navbar';

interface LineItem {
  item_id: string;
  quantity: number;
  requested_discount_percentage?: number;
}

interface Message {
  id: string;
  role: 'user' | 'model' | 'system';
  text: string;
  paymentLink?: { url: string; amount: number; title: string } | null;
  imageUrl?: string | null;
  isStepUp?: boolean;
  approvalRequest?: { item: string; amount: number; category: string; line_items?: LineItem[] } | null;
  recommendedProducts?: Product[];
  negotiationOffer?: CustomerFacingOffer | null;
  searchTerm?: string | null;
}

interface SavedSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: Message[];
}

type ConnectionState = 'connecting' | 'online' | 'offline' | 'reconnecting' | 'thinking' | 'failed';

interface ChatInterfaceProps {
  onLogsReceived?: (logs: AuditLog[]) => void;
  simulatePaymentTick?: number;
  externalMessageTrigger?: { text: string; timestamp: number };
  onCollapse?: () => void;
  onApplyGridFilter?: (filter: AiGridFilter) => void;
}

const WELCOME_PROMPTS = [
  'Running shoes under ₹2,000',
  'A gift for my friend',
  'Compare these watches',
  'Find a better deal',
];

function extractGridFilterFromPrompt(prompt: string): AiGridFilter | null {
  const lower = prompt.toLowerCase();
  const budgetMatch = lower.match(/(?:under|below|less than|max|within)\s*₹?\s*(\d[\d,]*)/i);
  const maxPrice = budgetMatch ? parseInt(budgetMatch[1].replace(/,/g, ''), 10) : undefined;

  const matchedCategory = STORE_CATEGORIES.find((cat) =>
    lower.includes(cat.toLowerCase().split(',')[0]) ||
    (cat === 'Footwear' && (lower.includes('shoe') || lower.includes('boot') || lower.includes('sneaker'))) ||
    (cat === 'Clothing' && (lower.includes('shirt') || lower.includes('dress') || lower.includes('jeans') || lower.includes('cloth'))) ||
    (cat === 'Watches' && lower.includes('watch')) ||
    (cat === 'Jewellery' && (lower.includes('jewel') || lower.includes('necklace') || lower.includes('ring'))) ||
    (cat === 'Pens & Stationery' && (lower.includes('stationery') || lower.includes('pen')))
  );

  const cleanedSearch = prompt
    .replace(/^(find|show me|recommend|search for|i want to buy|buy|get me)\s+/i, '')
    .replace(/(?:under|below|less than|max|within)\s*₹?\s*\d[\d,]*/gi, '')
    .replace(/\b(the best|affordable|trending|available|right now|products?)\b/gi, '')
    .trim();

  if (!matchedCategory && !maxPrice && cleanedSearch.length < 2) return null;
  return {
    category: matchedCategory,
    search: !matchedCategory && cleanedSearch.length >= 2 ? cleanedSearch : undefined,
    maxPrice,
    label: prompt.slice(0, 40),
  };
}

export function ChatInterface({
  onLogsReceived,
  simulatePaymentTick = 0,
  externalMessageTrigger,
  onCollapse,
  onApplyGridFilter,
}: ChatInterfaceProps) {
  const { mandate, deductFromLimit } = useAgent();
  const { showToast } = useToast();

  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pendingTx, setPendingTx] = useState<{ amount: number; category: string; itemName: string; line_items?: LineItem[] } | null>(null);
  const [popupImage, setPopupImage] = useState<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevTickRef = useRef(simulatePaymentTick);

  const emitLog = useCallback(
    (step: string, status: 'INFO' | 'SUCCESS' | 'ERROR', details: string) => {
      if (onLogsReceived) {
        onLogsReceived([
          {
            id: Math.random().toString(36).substring(7),
            timestamp: new Date().toISOString(),
            step,
            status,
            details,
          },
        ]);
      }
    },
    [onLogsReceived]
  );

  const checkHealth = useCallback(async (isRetry = false) => {
    setConnectionState(isRetry ? 'reconnecting' : 'connecting');
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) {
        setConnectionState('offline');
        return;
      }
      const data = await res.json();
      setConnectionState(data.ok && data.aiConfigured ? 'online' : 'offline');
    } catch {
      setConnectionState('offline');
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      checkHealth();
    });
  }, [checkHealth]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('agentic_chat_messages');
      const savedSessions = localStorage.getItem('buybuddy_chat_sessions');
      queueMicrotask(() => {
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.id !== 'initial') {
            setMessages(parsed);
          }
        }
        if (savedSessions) {
          const parsedSessions = JSON.parse(savedSessions);
          if (Array.isArray(parsedSessions)) setSessions(parsedSessions);
        }
      });
    } catch {
      // Ignore parse errors
    }
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem('agentic_chat_messages', JSON.stringify(messages));
      } catch {
        // Ignore storage errors
      }
    }
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('cancel_feedback') === 'true') {
        window.history.replaceState({}, '', '/');
        queueMicrotask(() => {
          setMessages((prev) => [
            ...prev,
            {
              id: 'cancel_msg_1',
              role: 'model',
              text: 'Sorry for the inconvenience. May I know the reason for cancelling the order?',
            },
          ]);
        });
      }
    }
  }, []);

  const handleHiddenSystemMessage = async (systemText: string) => {
    if (isLoading) return;
    setIsLoading(true);
    setConnectionState('thinking');
    setLastError(null);

    try {
      const apiMessages = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
      apiMessages.push({ role: 'user', parts: [{ text: systemText }] });

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages, mandateActive: mandate.isActive }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Unable to reach BuyBuddy Assistant.');
      }

      const data = await res.json();
      if (data.auditLogs && onLogsReceived) onLogsReceived(data.auditLogs);

      if (data.searchTerm && onApplyGridFilter) {
        onApplyGridFilter({ search: data.searchTerm, label: data.searchTerm });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: data.reply,
          paymentLink: data.paymentLink,
          imageUrl: data.imageUrl,
          approvalRequest: data.approvalRequest,
          negotiationOffer: data.negotiationOffer || null,
          recommendedProducts: Array.isArray(data.recommendedProducts) ? data.recommendedProducts : undefined,
          searchTerm: data.searchTerm || null,
        },
      ]);
      setConnectionState('online');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to connect to assistant.';
      setConnectionState('failed');
      setLastError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (textToSend: string, skipUserBubble = false) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: trimmed };
    const nextHistory = skipUserBubble ? messages : [...messages, userMsg];

    if (!skipUserBubble) {
      setMessages(nextHistory);
    }
    setIsLoading(true);
    setConnectionState('thinking');
    setLastError(null);
    setLastFailedText(null);

    emitLog('Intent Captured', 'INFO', `User requested: "${trimmed}"`);

    const inferredFilter = extractGridFilterFromPrompt(trimmed);
    if (inferredFilter && onApplyGridFilter) {
      onApplyGridFilter(inferredFilter);
    }

    try {
      const apiMessages = nextHistory
        .filter((m) => m.role !== 'system')
        .map((m) => ({ role: m.role, parts: [{ text: m.text }] }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages, mandateActive: mandate.isActive }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Assistant request failed. Please try again.');
      }

      const data = await res.json();
      if (data.auditLogs && onLogsReceived) onLogsReceived(data.auditLogs);

      if (data.searchTerm && onApplyGridFilter) {
        onApplyGridFilter({ search: data.searchTerm, label: data.searchTerm });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: data.reply,
          paymentLink: data.paymentLink,
          imageUrl: data.imageUrl,
          approvalRequest: data.approvalRequest,
          negotiationOffer: data.negotiationOffer || null,
          recommendedProducts: Array.isArray(data.recommendedProducts) ? data.recommendedProducts : undefined,
          searchTerm: data.searchTerm || null,
        },
      ]);
      setConnectionState('online');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Assistant request failed.';
      setConnectionState('failed');
      setLastError(msg);
      setLastFailedText(trimmed);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (simulatePaymentTick > prevTickRef.current) {
      prevTickRef.current = simulatePaymentTick;
      queueMicrotask(() => {
        handleHiddenSystemMessage(
          'SYSTEM: The user has successfully paid the Razorpay link. Please thank them and confirm the order is being shipped.'
        );
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulatePaymentTick]);

  useEffect(() => {
    if (externalMessageTrigger && externalMessageTrigger.text) {
      queueMicrotask(() => {
        handleSendMessage(externalMessageTrigger.text);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalMessageTrigger]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    const currentInput = input;
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    await handleSendMessage(currentInput);
  };

  const handleNewChat = () => {
    if (messages.length > 0) {
      const firstUser = messages.find((m) => m.role === 'user');
      const newSession: SavedSession = {
        id: Date.now().toString(),
        title: firstUser ? firstUser.text.slice(0, 42) : 'Shopping Conversation',
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        messages,
      };
      setSessions((prev) => {
        const updated = [newSession, ...prev].slice(0, 10);
        try {
          localStorage.setItem('buybuddy_chat_sessions', JSON.stringify(updated));
        } catch {
          // Ignore
        }
        return updated;
      });
    }
    setMessages([]);
    setLastError(null);
    setLastFailedText(null);
    localStorage.removeItem('agentic_chat_messages');
  };

  const handleSimulate30Days = async () => {
    if (isLoading) return;
    setShowSettings(false);
    emitLog('Simulation', 'INFO', 'Fast-forwarding 30 days.');
    await handleHiddenSystemMessage(
      '[SYSTEM_EVENT: 30_DAYS_PASSED] Predict a consumable the user might need to restock (like face wash, socks, or shoe polish) from the catalog and pitch them a refill using their active A2A mandate.'
    );
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const chunks: BlobPart[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      showToast('Microphone access is required for voice input.', 'error');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsLoading(true);
    setConnectionState('thinking');
    try {
      const formData = new FormData();
      formData.append('file', audioBlob, 'audio.webm');
      const res = await fetch('/api/transcribe', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Transcription failed');
      const data = await res.json();
      if (data.text) {
        emitLog('Voice Captured', 'SUCCESS', `Transcribed: "${data.text}"`);
        await handleSendMessage(data.text);
      }
    } catch {
      setConnectionState('failed');
      setLastError('Voice transcription failed. Please check your microphone or try typing.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveOverage = async () => {
    if (!pendingTx) return;
    setIsLoading(true);
    emitLog('User Authorized', 'SUCCESS', 'Step-up authentication completed by user via MFA/Biometrics.');

    try {
      const res = await fetch('/api/agent-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: pendingTx.amount,
          category: pendingTx.category,
          itemName: pendingTx.itemName,
          bypassMandate: true,
          line_items: pendingTx.line_items,
          mandate: {
            isActive: mandate.isActive,
            maxLimit: mandate.maxLimit,
            allowedCategories: mandate.allowedCategories,
          },
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'success') {
        if (data.razorpayPayload) {
          emitLog('Razorpay API', 'INFO', `POST /v1/payments/create_recurring\n${JSON.stringify(data.razorpayPayload, null, 2)}`);
          emitLog('Razorpay API', 'SUCCESS', `Recurring payment ${data.razorpayPayload.id} captured successfully.`);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: 'model',
            text: 'Thank you! I have verified your approval and processed the overage transaction successfully.',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: 'system',
            text: `Override Transaction Failed: ${data.message || 'Unknown error'}`,
          },
        ]);
      }
    } catch {
      showToast('Network error during step-up checkout.', 'error');
    } finally {
      setIsLoading(false);
      setPendingTx(null);
    }
  };

  const handleApprovePurchase = async (
    req: { item: string; amount: number; category: string; line_items?: LineItem[] },
    messageId: string
  ) => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, approvalRequest: null } : m)));

    if (mandate.isActive) {
      setIsLoading(true);
      emitLog('User Approved', 'INFO', `Initiating autonomous checkout for ₹${req.amount}`);

      try {
        const res = await fetch('/api/agent-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: req.amount,
            category: req.category,
            itemName: req.item,
            line_items: req.line_items,
            mandate: {
              isActive: mandate.isActive,
              maxLimit: mandate.maxLimit,
              allowedCategories: mandate.allowedCategories,
            },
          }),
        });

        const data = await res.json();
        if (res.ok && data.status === 'success') {
          emitLog('Bounded Check Passed', 'SUCCESS', `₹${req.amount} used -> [Gated] Token generated.`);
          if (data.razorpayPayload) {
            emitLog('Razorpay API', 'INFO', `POST /v1/payments/create_recurring\n${JSON.stringify(data.razorpayPayload, null, 2)}`);
            emitLog('Razorpay API', 'SUCCESS', `UAP A2A payment ${data.razorpayPayload.id} captured successfully.`);
          }
          deductFromLimit(req.amount);
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              role: 'system',
              text: `Autonomous Payment Successful. ₹${req.amount} deducted from mandate limit.`,
            },
            {
              id: (Date.now() + 1).toString(),
              role: 'model',
              text: `All done! I've placed the order for ${req.item} successfully using your delegated mandate.`,
            },
          ]);
        } else if (res.status === 403 && data.requiresStepUp) {
          emitLog('ERR_LIMIT_EXCEEDED', 'ERROR', data.message);
          setPendingTx({ amount: req.amount, category: req.category, itemName: req.item, line_items: req.line_items });
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              role: 'system',
              text: 'Step-up Authentication Required',
            },
            {
              id: (Date.now() + 1).toString(),
              role: 'model',
              text: `I couldn't process this autonomously because: ${data.message}. Please manually approve this transaction to proceed.`,
              isStepUp: true,
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              role: 'system',
              text: `Checkout Failed: ${data.message || 'Unknown error'}`,
            },
          ]);
        }
      } catch {
        showToast('Network error during autonomous checkout.', 'error');
      } finally {
        setIsLoading(false);
      }
    } else {
      setPendingTx({ amount: req.amount, category: req.category, itemName: req.item, line_items: req.line_items });
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'model',
          text: `Your autonomous mandate is currently inactive. Please manually approve this purchase of ₹${req.amount} for ${req.item}.`,
          isStepUp: true,
        },
      ]);
    }
  };

  const handleDeclinePurchase = (messageId: string) => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, approvalRequest: null } : m)));
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        role: 'model',
        text: "No problem. I've cancelled that purchase request. What else can I help you find?",
      },
    ]);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard', 'info');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      handleSendMessage(lastUser.text, true);
    }
  };

  const statusConfig: Record<ConnectionState, { label: string; dot: string }> = {
    connecting: { label: 'Connecting', dot: 'bg-amber-400 animate-pulse' },
    online: { label: 'Online', dot: 'bg-[#15803D]' },
    offline: { label: 'Offline', dot: 'bg-[#B42318]' },
    reconnecting: { label: 'Reconnecting', dot: 'bg-amber-400 animate-pulse' },
    thinking: { label: 'Thinking', dot: 'bg-[#087F8C] animate-pulse' },
    failed: { label: 'Failed', dot: 'bg-[#B42318]' },
  };

  const statusInfo = statusConfig[connectionState];

  return (
    <div className="flex flex-col h-full w-full bg-[#FFFFFF] relative overflow-hidden">
      {/* Minimal Header */}
      <div className="px-5 py-3.5 border-b border-[#E5E5E5] bg-[#FFFFFF] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <rect x="3" y="6" width="18" height="15" rx="2" stroke="#171717" strokeWidth="1.75" />
            <path d="M8 6V5a4 4 0 0 1 8 0v1" stroke="#171717" strokeWidth="1.75" strokeLinecap="round" />
            <circle cx="12" cy="13.5" r="2" fill="#087F8C" />
          </svg>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-[14px] font-semibold text-[#171717] whitespace-nowrap">
                BuyBuddy Assistant
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#6B6B6B] shrink-0">
                <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                <span>{statusInfo.label}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleNewChat}
            title="New conversation"
            aria-label="New conversation"
            className="p-1.5 rounded-md text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F6F6F4] transition-colors"
          >
            <SquarePen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            title="Conversation history"
            aria-label="Conversation history"
            className={`p-1.5 rounded-md transition-colors ${
              showHistory ? 'bg-[#F6F6F4] text-[#171717]' : 'text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F6F6F4]'
            }`}
          >
            <History className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            title="Settings"
            aria-label="Assistant settings"
            className="p-1.5 rounded-md text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F6F6F4] transition-colors"
          >
            <Settings2 className="w-4 h-4" />
          </button>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Close assistant"
              aria-label="Close assistant"
              className="p-1.5 rounded-md text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F6F6F4] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* History Drawer */}
      {showHistory && (
        <div className="border-b border-[#E5E5E5] bg-[#F6F6F4] p-4 space-y-2 max-h-56 overflow-y-auto shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#6B6B6B] uppercase tracking-wider">History</span>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-[12px] text-[#6B6B6B] hover:text-[#171717]"
            >
              Close
            </button>
          </div>
          {sessions.length === 0 ? (
            <p className="text-[12px] text-[#6B6B6B] py-1">No previous conversations saved yet.</p>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setMessages(s.messages);
                  setShowHistory(false);
                }}
                className="w-full text-left px-3 py-2 rounded-md bg-white border border-[#E5E5E5] hover:border-[#171717] flex items-center justify-between gap-2 transition-colors"
              >
                <span className="text-[12px] font-medium text-[#171717] truncate">{s.title}</span>
                <span className="text-[11px] text-[#6B6B6B] shrink-0">{s.updatedAt}</span>
              </button>
            ))
          )}
        </div>
      )}

      {/* Messages or Minimal Editorial Welcome */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 bg-[#FFFFFF]">
        {messages.length === 0 ? (
          <div className="pt-4 space-y-6">
            <div className="space-y-1.5">
              <h3 className="font-heading text-[20px] font-semibold tracking-[-0.02em] text-[#171717]">
                What are you looking for?
              </h3>
              <p className="text-[13px] text-[#6B6B6B] leading-relaxed">
                Tell me what you need. I&apos;ll help you find the right products.
              </p>
            </div>

            <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
              {WELCOME_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSendMessage(prompt)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left text-[13px] font-medium text-[#171717] hover:text-[#087F8C] transition-colors group"
                >
                  <span>{prompt}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#6B6B6B] group-hover:text-[#087F8C] group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isSystem = msg.role === 'system';
            const isLastModel = !isUser && !isSystem && idx === messages.length - 1;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-lg bg-[#F6F6F4] px-3.5 py-2.5 text-[13px] text-[#171717] leading-relaxed">
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>
                </div>
              );
            }

            if (isSystem) {
              return (
                <div key={msg.id} className="py-2 px-3 rounded-md bg-[#F6F6F4] text-[12px] text-[#6B6B6B]">
                  {msg.text}
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-2">
                <div className="prose prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 text-[13px] text-[#171717] leading-relaxed">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      a: ({ href, children }) => {
                        const url = href || '';
                        if (url.match(/\.(jpeg|jpg|gif|png|webp)/i) || url.includes('rukminim') || url.includes('flixcart')) {
                          return (
                            <button
                              type="button"
                              onClick={() => setPopupImage(url)}
                              className="text-[#087F8C] hover:underline font-medium inline"
                            >
                              {children}
                            </button>
                          );
                        }
                        return (
                          <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#087F8C] hover:underline font-medium">
                            {children}
                          </a>
                        );
                      },
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-2 border border-[#E5E5E5] rounded-md">
                          <table className="min-w-full text-xs">{children}</table>
                        </div>
                      ),
                      th: ({ children }) => (
                        <th className="bg-[#F6F6F4] px-3 py-2 text-left font-semibold text-[#171717] border-b border-[#E5E5E5]">
                          {children}
                        </th>
                      ),
                      td: ({ children }) => (
                        <td className="px-3 py-2 border-b border-[#E5E5E5]">{children}</td>
                      ),
                    }}
                  >
                    {msg.text}
                  </ReactMarkdown>
                </div>

                {msg.negotiationOffer && (
                  <div className="pt-1">
                    <ChatOfferCard
                      offer={msg.negotiationOffer}
                      onCounteroffer={(prompt) => handleSendMessage(prompt)}
                    />
                  </div>
                )}

                {!msg.negotiationOffer && !msg.paymentLink && msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {msg.recommendedProducts.slice(0, 3).map((prod) => (
                      <ChatProductCard key={prod.id} product={prod} />
                    ))}

                    {(msg.recommendedProducts.length > 3 || msg.searchTerm) && onApplyGridFilter && (
                      <button
                        type="button"
                        onClick={() =>
                          onApplyGridFilter({
                            search: msg.searchTerm || undefined,
                            label: msg.searchTerm || 'AI recommendations',
                          })
                        }
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#087F8C] hover:underline pt-0.5"
                      >
                        <span>View all products</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {isLastModel && !isLoading && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {['Under ₹2,000', 'More options', 'Compare products'].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleSendMessage(chip)}
                            className="px-2.5 py-1 rounded-md border border-[#E5E5E5] hover:border-[#171717] bg-[#FFFFFF] text-[12px] text-[#171717] transition-colors"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {msg.imageUrl && (!msg.recommendedProducts || msg.recommendedProducts.length === 0) && (
                  <div className="rounded-md overflow-hidden border border-[#E5E5E5] bg-[#F6F6F4] max-w-[220px]">
                    <img
                      src={msg.imageUrl.startsWith('http://img') ? `https://images.weserv.nl/?url=${encodeURIComponent(msg.imageUrl)}` : msg.imageUrl}
                      alt="Product preview"
                      className="w-full max-h-44 object-contain p-2 cursor-pointer"
                      onClick={() => setPopupImage(msg.imageUrl!)}
                    />
                  </div>
                )}

                {msg.paymentLink && (
                  <div className="pt-1">
                    <PaymentLink
                      url={msg.paymentLink.url}
                      amount={msg.paymentLink.amount}
                      title={msg.paymentLink.title}
                    />
                  </div>
                )}

                {msg.approvalRequest && (
                  <div className="p-3.5 rounded-md bg-[#F6F6F4] border border-[#E5E5E5] space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-[#171717]">
                      <BadgeCheck className="w-4 h-4 text-[#087F8C]" />
                      <span>Confirm purchase</span>
                    </div>
                    <p className="text-[12px] text-[#6B6B6B]">
                      <strong className="text-[#171717] font-medium">{msg.approvalRequest.item}</strong> · ₹
                      {msg.approvalRequest.amount.toLocaleString('en-IN')}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleApprovePurchase(msg.approvalRequest!, msg.id)}
                        className="flex-1 py-2 px-3 bg-[#111827] hover:bg-black text-white text-[12px] font-medium rounded-md transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeclinePurchase(msg.id)}
                        className="py-2 px-3 bg-white hover:bg-[#F6F6F4] border border-[#E5E5E5] text-[#171717] text-[12px] font-medium rounded-md transition-colors"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                {msg.isStepUp && pendingTx && (
                  <div className="p-3.5 rounded-md bg-[#F2F1ED] border border-[#E5E5E5] space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-[#171717]">
                      <ShieldAlert className="w-4 h-4 text-[#B42318]" />
                      <span>Manual approval required</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleApproveOverage}
                      className="w-full py-2 px-3 bg-[#111827] hover:bg-black text-white text-[12px] font-medium rounded-md transition-colors"
                    >
                      Approve ₹{pendingTx.amount.toLocaleString('en-IN')} &amp; Pay
                    </button>
                  </div>
                )}

                {/* Minimal Action Links */}
                <div className="flex items-center gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(msg.id, msg.text)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#6B6B6B] hover:text-[#171717] transition-colors"
                  >
                    {copiedId === msg.id ? <Check className="w-3 h-3 text-[#15803D]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                  </button>
                  {isLastModel && !isLoading && (
                    <button
                      type="button"
                      onClick={handleRegenerate}
                      className="inline-flex items-center gap-1 text-[11px] text-[#6B6B6B] hover:text-[#171717] transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Regenerate</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {isLoading && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[12px] text-[#6B6B6B]">
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087F8C] animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#087F8C] animate-bounce [animation-delay:120ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#087F8C] animate-bounce [animation-delay:240ms]" />
              </span>
              <span>Finding products…</span>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-[9px] border border-[#E5E5E5] bg-white animate-pulse">
              <div className="w-20 h-20 rounded-md bg-[#F6F6F4] shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-3/4 bg-[#F6F6F4] rounded" />
                <div className="h-3.5 w-1/3 bg-[#F6F6F4] rounded" />
                <div className="h-7 w-24 bg-[#F6F6F4] rounded" />
              </div>
            </div>
          </div>
        )}

        {/* Single Clear Connection Error with Retry */}
        {lastError && (
          <div className="p-3.5 rounded-md bg-red-50/70 border border-red-200 text-[12px] text-[#B42318] space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Connection error</p>
                <p className="text-[#6B6B6B] mt-0.5 break-words">{lastError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {lastFailedText && (
                <button
                  type="button"
                  onClick={() => handleSendMessage(lastFailedText, true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#111827] hover:bg-black text-white font-medium transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => checkHealth(true)}
                className="px-3 py-1.5 rounded-md bg-white border border-[#E5E5E5] text-[#171717] font-medium hover:bg-[#F6F6F4] transition-colors"
              >
                Check connection
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Composer */}
      <form onSubmit={handleSubmit} className="p-3.5 border-t border-[#E5E5E5] bg-[#FFFFFF] shrink-0">
        <div className="flex items-end gap-2 bg-[#F6F6F4] border border-transparent focus-within:bg-[#FFFFFF] focus-within:border-[#171717] rounded-lg px-3 py-2 transition-colors">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask BuyBuddy anything..."
            className="flex-1 bg-transparent text-[13px] text-[#171717] placeholder:text-[#6B6B6B] focus:outline-none resize-none max-h-[110px] py-1"
            disabled={isLoading}
          />

          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            aria-label={isRecording ? 'Stop recording' : 'Voice input'}
            className={`p-1.5 rounded-md transition-colors shrink-0 ${
              isRecording ? 'bg-[#B42318] text-white animate-pulse' : 'text-[#6B6B6B] hover:text-[#171717]'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>

          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            aria-label="Send message"
            className="p-2 rounded-md bg-[#087F8C] hover:bg-[#066873] disabled:bg-neutral-200 disabled:text-neutral-400 text-white transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {/* Settings & Demo Panel */}
      {showSettings && (
        <div className="absolute inset-0 z-30 bg-white flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E5E5E5] flex items-center justify-between">
            <h3 className="font-heading text-[14px] font-semibold text-[#171717]">Settings</h3>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              aria-label="Close settings"
              className="p-1 text-[#6B6B6B] hover:text-[#171717]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <AgentSettings />
            <div className="p-6 border-t border-[#E5E5E5] bg-[#F6F6F4] space-y-2">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B6B6B]">
                Developer Demo
              </span>
              <p className="text-[12px] text-[#6B6B6B]">
                Trigger the 30-day consumable replenishment prompt in the assistant.
              </p>
              <button
                type="button"
                onClick={handleSimulate30Days}
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-md bg-white border border-[#E5E5E5] hover:border-[#171717] text-[12px] font-medium text-[#171717] flex items-center justify-center gap-2 transition-colors"
              >
                <FastForward className="w-3.5 h-3.5 text-[#087F8C]" />
                <span>Simulate 30 Days Later (Auto-Replenish)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Popup */}
      {popupImage && (
        <div
          className="fixed inset-0 z-50 bg-[#111827]/60 flex items-center justify-center p-4"
          onClick={() => setPopupImage(null)}
        >
          <div className="bg-white rounded-lg p-4 max-w-md w-full relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPopupImage(null)}
              aria-label="Close image preview"
              className="absolute top-3 right-3 p-1 text-[#6B6B6B] hover:text-[#171717]"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={popupImage || getImageUrl('Product', 400, 400)}
              alt="Product Preview"
              className="w-full max-h-80 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
