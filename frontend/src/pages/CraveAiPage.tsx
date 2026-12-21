import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Sparkles,
  Send,
  Trash2,
  Flame,
  Dumbbell,
  Star,
  Clock,
  Users,
  Plus,
  Cpu,
  Plug,
} from 'lucide-react'
import { api } from '../api/client'
import { AiRecommendation, ChatMessage } from '../types'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/McpContext'
import { useToast } from '../context/ToastContext'
import { FoodImage } from '../components/FoodImage'

export const CraveAiPage: React.FC = () => {
  const { user } = useAuth()
  const { openDropDrawer, setPanelOpen, status, bumpDataVersion } = useApp()
  const { notify } = useToast()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [quickPrompts, setQuickPrompts] = useState<string[]>([])
  const [providerLabel, setProviderLabel] = useState<string>('Checking AI engine…')
  const [isLlmLive, setIsLlmLive] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.getCraveAiMeta()
      .then((m) => {
        setQuickPrompts(m.quick_prompts || [])
        setProviderLabel(m.provider_label)
        setIsLlmLive(m.is_llm_live)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!user) return
    api.getChatHistory(user.id)
      .then(setMessages)
      .catch(() => {})
  }, [user])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const sendMessage = async (text: string) => {
    const clean = text.trim()
    if (!clean || !user || sending) return
    setInput('')
    setSending(true)

    const tempUserMsg: ChatMessage = {
      id: Date.now(),
      user_id: user.id,
      role: 'user',
      content: clean,
      meta: {},
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])

    try {
      const res = await api.sendCraveAiMessage(user.id, clean)
      const assistantMsg: ChatMessage = {
        id: res.message_id,
        user_id: user.id,
        role: 'assistant',
        content: res.reply,
        meta: {
          mode: res.mode,
          mode_label: res.mode_label,
          data_source: res.data_source,
          extracted_intent: res.extracted_intent,
          recommendations: res.recommendations,
          mcp_trace: res.mcp_trace,
          disclaimer: res.disclaimer,
        },
        created_at: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (err: any) {
      notify('Crave AI error', err?.message || 'Could not process request.', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleClear = async () => {
    if (!user) return
    await api.clearChatHistory(user.id)
    setMessages([])
    notify('Conversation cleared', 'Start a fresh craving query.', 'info')
  }

  const handleAddToCart = async (rec: AiRecommendation) => {
    if (rec.compatible_drop_id) {
      openDropDrawer(rec.compatible_drop_id)
      notify(`Opening ${rec.restaurant_name} Drop`, `Add "${rec.dish_name}" inside your group cart.`, 'info')
      return
    }
    if (!user) return
    try {
      const order = await api.quickOrder(user.id, rec.restaurant_id, [
        { food_item_id: rec.food_item_id, name: rec.dish_name, price: rec.price, qty: 1, is_veg: rec.is_veg },
      ])
      bumpDataVersion()
      notify('Demo order simulated', `Added ${rec.dish_name} (Order #${order.id}).`)
    } catch (err: any) {
      notify('Could not add item', err?.message, 'error')
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] lg:h-[calc(100vh-6rem)] max-w-5xl mx-auto">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-borderSoft shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-swiggy-500 to-orange-600 text-white flex items-center justify-center shadow-orangeGlow">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-ink tracking-tight">Crave AI</h1>
            <p className="text-xs text-muted">
              Context-aware campus food discovery paired with Campus Drops matching
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`pill border ${
              isLlmLive
                ? 'bg-savings-50 text-savings-700 border-savings-200'
                : 'bg-stone-100 text-charcoal border-borderSoft'
            }`}
          >
            <Cpu className="h-3 w-3" />
            {providerLabel}
          </span>
          <button
            onClick={() => setPanelOpen(true)}
            className={`pill border cursor-pointer ${
              status?.color === 'green'
                ? 'bg-savings-50 text-savings-700 border-savings-200'
                : 'bg-swiggy-50 text-swiggy-700 border-swiggy-200'
            }`}
          >
            <Plug className="h-3 w-3" />
            MCP: {status?.label || 'Demo Mode'}
          </button>
          {messages.length > 0 && (
            <button onClick={handleClear} className="btn-secondary !py-1.5 !px-2.5 !text-xs" title="Clear chat">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-6 text-center space-y-5">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-swiggy-50 border border-swiggy-100 text-swiggy-500 flex items-center justify-center">
              <Sparkles className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-ink">What are you craving at Bennett today?</h2>
              <p className="text-xs md:text-sm text-muted leading-relaxed">
                Tell me your budget, spice level, protein target, or group size. I’ll rank dishes from{' '}
                {status?.status === 'connected' ? 'live Swiggy Food MCP results' : 'our labelled Demo Mode catalog'}{' '}
                and link matching Campus Drops automatically.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 text-left">
              {quickPrompts.map((p) => (
                <button
                  key={p}
                  onClick={() => sendMessage(p)}
                  className="rounded-xl border border-borderSoft bg-white hover:border-swiggy-300 hover:bg-swiggy-50/40 px-3.5 py-2.5 text-xs font-semibold text-charcoal transition-all flex items-center justify-between gap-2"
                >
                  <span>“{p}”</span>
                  <Send className="h-3.5 w-3.5 text-swiggy-500 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user'
            const recs: AiRecommendation[] = msg.meta?.recommendations || []
            const intent = msg.meta?.extracted_intent

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[96%] md:max-w-[90%] space-y-3 ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
                  {/* Bubble */}
                  <div
                    className={
                      isUser
                        ? 'rounded-2xl rounded-br-sm bg-charcoal text-white px-4 py-3 text-sm font-medium shadow-sm'
                        : 'rounded-2xl rounded-bl-sm bg-white border border-borderSoft px-4 py-3.5 text-sm text-ink shadow-card w-full'
                    }
                  >
                    {!isUser && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-swiggy-600">
                          <Sparkles className="h-3 w-3" /> Crave AI
                        </span>
                        <span className="pill !py-0.5 !px-2 text-[10px] bg-stone-100 text-charcoal">
                          {msg.meta?.mode === 'local_fallback' ? 'Local Rule-Based Fallback' : msg.meta?.mode_label || 'Assistant'}
                        </span>
                        <span className="pill !py-0.5 !px-2 text-[10px] bg-swiggy-50 text-swiggy-700">
                          {msg.meta?.data_source === 'swiggy_mcp_live' ? 'Live Swiggy MCP' : 'Demo Catalog'}
                        </span>
                      </div>
                    )}
                    <p className="leading-relaxed">{msg.content}</p>

                    {/* Extracted Intent Pills */}
                    {!isUser && intent && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {intent.budget && (
                          <span className="rounded-md bg-stone-50 border border-borderSoft px-2 py-0.5 text-[10px] font-semibold text-muted">
                            Budget ≤ ₹{intent.budget}
                          </span>
                        )}
                        {intent.spicy && (
                          <span className="rounded-md bg-red-50 border border-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-600">
                            Spicy
                          </span>
                        )}
                        {intent.high_protein && (
                          <span className="rounded-md bg-savings-50 border border-savings-100 px-2 py-0.5 text-[10px] font-semibold text-savings-700">
                            High Protein
                          </span>
                        )}
                        {intent.is_veg === true && (
                          <span className="rounded-md bg-savings-50 border border-savings-100 px-2 py-0.5 text-[10px] font-semibold text-savings-700">
                            Vegetarian
                          </span>
                        )}
                        {intent.late_night && (
                          <span className="rounded-md bg-indigo-50 border border-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            Late Night
                          </span>
                        )}
                        {intent.group_size > 1 && (
                          <span className="rounded-md bg-swiggy-50 border border-swiggy-100 px-2 py-0.5 text-[10px] font-semibold text-swiggy-700">
                            Group of {intent.group_size}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Swiggy MCP Tool Trace */}
                    {!isUser && Array.isArray(msg.meta?.mcp_trace) && msg.meta.mcp_trace.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-borderSoft flex flex-wrap items-center gap-1.5">
                        {msg.meta.mcp_trace.map((tr: any, idx: number) => (
                          <button
                            key={idx}
                            onClick={() => setPanelOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-50 hover:bg-swiggy-50 border border-borderSoft hover:border-swiggy-200 px-2.5 py-1 text-[10px] font-semibold text-charcoal transition-colors"
                            title="Inspect Swiggy Food MCP trace & OAuth 2.1 status"
                          >
                            <Plug className="h-3 w-3 text-swiggy-500" />
                            <code className="font-mono">{tr.tool}</code>
                            <span className="text-muted">→</span>
                            <span className={tr.ok ? 'text-savings-700' : 'text-swiggy-700'}>
                              {tr.ok ? 'Live MCP' : 'Demo Fallback'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recommendation Cards */}
                  {!isUser && recs.length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-3 w-full">
                      {recs.map((rec) => (
                        <div
                          key={`${msg.id}-${rec.food_item_id}`}
                          className="card-hover overflow-hidden flex flex-col"
                        >
                          <div className="flex gap-3 p-3.5">
                            <FoodImage
                              src={rec.image_url}
                              alt={rec.dish_name}
                              category={rec.category}
                              className="h-24 w-24 rounded-xl shrink-0"
                            />
                            <div className="flex-1 min-w-0 flex flex-col">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-swiggy-600 truncate">
                                  {rec.restaurant_name}
                                </span>
                                <span className="pill !px-1.5 !py-0.5 bg-savings-50 text-savings-700 text-[10px] shrink-0">
                                  {rec.estimated_value_score}% Value
                                </span>
                              </div>
                              <h4 className="font-bold text-sm text-ink leading-snug mt-0.5 line-clamp-1">
                                {rec.dish_name}
                              </h4>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted mt-1">
                                <span className="inline-flex items-center gap-0.5 font-semibold text-savings-700">
                                  <Star className="h-2.5 w-2.5 fill-savings-600" /> {rec.rating}
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Clock className="h-2.5 w-2.5" /> {rec.prep_time_mins}m
                                </span>
                                {rec.is_spicy && (
                                  <span className="inline-flex items-center gap-0.5 text-red-600 font-semibold">
                                    <Flame className="h-2.5 w-2.5" /> Spicy
                                  </span>
                                )}
                                {rec.is_high_protein && (
                                  <span className="inline-flex items-center gap-0.5 text-savings-700 font-semibold">
                                    <Dumbbell className="h-2.5 w-2.5" /> {rec.protein_g}g
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-muted mt-1.5 line-clamp-2 leading-snug">
                                {rec.reason}
                              </p>
                            </div>
                          </div>

                          <div className="px-3.5 py-2.5 bg-stone-50 border-t border-borderSoft flex items-center justify-between gap-2 mt-auto">
                            <div>
                              <span className="text-base font-extrabold text-ink tabular-nums">
                                ₹{Math.round(rec.price)}
                              </span>
                              {rec.estimated_group_savings && (
                                <span className="block text-[10px] font-semibold text-savings-700 tabular-nums">
                                  Est. −₹{Math.round(rec.estimated_group_savings)}* in drop
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleAddToCart(rec)}
                                className="btn-secondary !py-1.5 !px-2.5 !text-[11px]"
                              >
                                <Plus className="h-3 w-3" /> Add
                              </button>
                              {rec.compatible_drop_id && (
                                <button
                                  onClick={() => openDropDrawer(rec.compatible_drop_id!)}
                                  className="btn-primary !py-1.5 !px-2.5 !text-[11px]"
                                >
                                  <Users className="h-3 w-3" />
                                  Join Drop ({rec.compatible_drop_participants}/{rec.compatible_drop_target})
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!isUser && msg.meta?.disclaimer && (
                    <p className="text-[10px] text-stone-400 px-1">{msg.meta.disclaimer}</p>
                  )}
                </div>
              </motion.div>
            )
          })
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-white border border-borderSoft px-4 py-3 text-xs text-muted flex items-center gap-2 shadow-card">
              <div className="h-4 w-4 rounded-full border-2 border-swiggy-500 border-t-transparent animate-spin" />
              Analyzing preferences & checking active Campus Drops…
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <div className="pt-3 border-t border-borderSoft shrink-0 space-y-2">
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {quickPrompts.slice(0, 4).map((p) => (
              <button
                key={p}
                onClick={() => sendMessage(p)}
                className="whitespace-nowrap rounded-full bg-white border border-borderSoft hover:border-swiggy-300 px-3 py-1 text-[11px] font-semibold text-charcoal shrink-0"
              >
                {p}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage(input)
          }}
          className="flex items-center gap-2 bg-white rounded-2xl border border-borderSoft p-2 shadow-card focus-within:border-swiggy-400 focus-within:ring-2 focus-within:ring-swiggy-100 transition-all"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try: "Find me something filling under ₹200. I prefer spicy food."'
            className="flex-1 bg-transparent px-3 py-1.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-primary !py-2.5 !px-4"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </div>
  )
}
