window.__ModuleLoader__.load({
  id: 'prompt-polish',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } = React
    const useLayoutEffect = React.useLayoutEffect ?? useEffect
    const h = React.createElement

    const NS = 'prompt-polish'
    /** Compact controls before the composer submit action. */
    const SLOT = 'conversation.input.right'
    const API_CHANNEL = '/api'
    const ENDPOINT = 'prompt-polish/optimize'
    /** An informational note closes itself after this long. */
    const INFO_MS = 6000
    /** Mirrors the Host limits, to word their messages and to refuse early. */
    const MAX_DRAFT = 20_000
    const TIMEOUT_SECONDS = 120
    /** An upstream message is shown short in the note; the whole text stays in its tooltip. */
    const INLINE_LIMIT = 120
    /** Rendered until the note knows where the composer card is. */
    const UNPLACED = { position: 'fixed', right: '12px', bottom: '12px', visibility: 'hidden' }

    const zh = {
      'button.polish': '优化',
      'button.cancel': '取消',
      'button.cancelFull': '取消优化',
      'button.restore': '还原',
      'hint.ready': '用当前模型优化提示词',
      'hint.busy': '正在优化（最长 2 分钟），点击取消',
      'hint.empty': '请先输入内容',
      'hint.loading': '正在读取模型…',
      'hint.noModel': '当前会话还没有选择模型',
      'hint.modelUnavailable': '当前模型已不可用，请重新选择',
      'hint.locked': '消息正在发送，暂时不能优化',
      'hint.tooLong': '草稿超过 {max} 个字符，无法优化',
      'hint.restore': '还原优化前的提示词',
      'note.close': '关闭',
      'note.hint.title': '暂时无法优化',
      'note.error.title': '优化失败',
      'note.done.title': '已优化',
      'note.done.truncated': '模型输出达到长度上限，填入的内容可能不完整。',
      'note.done.references': '草稿里的 {count} 个引用（如 @文件）已变成普通文本，还原只能恢复文字，提交前请重新添加。',
      'note.unchanged.title': '无需修改',
      'note.unchanged.message': '模型返回了和原文一样的内容，草稿没有改动。',
      'note.cancelled.title': '已取消',
      'note.cancelled.message': '草稿没有改动。',
      'note.conflict.title': '草稿已变化',
      'note.conflict.message': '你改过草稿，所以没有自动替换。下面是优化结果，可以选择覆盖。',
      'note.conflict.replace': '用优化结果覆盖草稿',
      'note.conflict.discard': '保留我改过的草稿',
      'note.sent.title': '消息已发送',
      'note.sent.message': '优化结果没有填入草稿，可以复制下面的内容。',
      'note.result.label': '优化结果',
      'note.announce': '{title}：{message}',
      'error.unknown': '未知错误',
      'error.empty-draft': '草稿是空的。',
      'error.too-long': '草稿太长，超过 {max} 个字符。',
      'error.no-model': '当前会话没有选择模型。',
      'error.timeout': '模型在 {seconds} 秒内没有返回。',
      'error.aborted': '优化已取消。',
      'error.model-failed': '模型没有返回结果（{message}）。请检查模型或网络后重试。',
      'error.empty-answer': '模型没有返回内容。',
      'error.failed': '出了点问题：{message}',
      'error.transport': '与应用的连接中断了：{message}',
    }

    const en = {
      'button.polish': 'Polish',
      'button.cancel': 'Cancel',
      'button.cancelFull': 'Cancel polishing',
      'button.restore': 'Restore',
      'hint.ready': 'Polish the prompt with the current model',
      'hint.busy': 'Polishing (up to 2 minutes) — click to cancel',
      'hint.empty': 'Type something first',
      'hint.loading': 'Reading the model…',
      'hint.noModel': 'No model is selected for this session',
      'hint.modelUnavailable': 'The selected model is no longer available — pick another',
      'hint.locked': 'Polish is unavailable while a message is being sent',
      'hint.tooLong': 'The draft is longer than {max} characters, so it cannot be polished',
      'hint.restore': 'Restore the prompt from before polishing',
      'note.close': 'Close',
      'note.hint.title': "Can't polish yet",
      'note.error.title': 'Polish failed',
      'note.done.title': 'Polished',
      'note.done.truncated': 'The model hit its length limit, so what was filled in may be incomplete.',
      'note.done.references': 'The {count} reference(s) in your draft are now plain text — Restore brings back the words only, so re-add them before sending.',
      'note.unchanged.title': 'Nothing to change',
      'note.unchanged.message': 'The model returned the text unchanged, so the draft was left as it was.',
      'note.cancelled.title': 'Cancelled',
      'note.cancelled.message': 'The draft was left unchanged.',
      'note.conflict.title': 'The draft changed',
      'note.conflict.message': 'You edited the draft while polishing, so it was not replaced. The polished text is below.',
      'note.conflict.replace': 'Replace my draft with the polished text',
      'note.conflict.discard': 'Keep my edited draft',
      'note.sent.title': 'Your message was sent',
      'note.sent.message': 'The polished text was not filled in; you can copy it below.',
      'note.result.label': 'Polished text',
      'note.announce': '{title}: {message}',
      'error.unknown': 'Unknown error',
      'error.empty-draft': 'The draft is empty.',
      'error.too-long': 'The draft is longer than {max} characters.',
      'error.no-model': 'No model is selected for this session.',
      'error.timeout': 'The model did not answer within {seconds} seconds.',
      'error.aborted': 'Polishing was cancelled.',
      'error.model-failed': 'The model could not answer ({message}). Check the model or your connection, then try again.',
      'error.empty-answer': 'The model returned no text.',
      'error.failed': 'Something went wrong: {message}',
      'error.transport': 'Lost the connection to the app: {message}',
    }

    const ERROR_KEYS = new Set([
      'error.empty-draft', 'error.too-long', 'error.no-model', 'error.timeout', 'error.aborted',
      'error.model-failed', 'error.empty-answer', 'error.failed', 'error.transport',
    ])

    const CSS = `
.pp-root { display: inline-flex; align-items: center; gap: 4px; flex: none; }
.pp-button {
  display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px;
  border: none; border-radius: var(--dsw-radius-sm); background: transparent;
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px;
  white-space: nowrap; cursor: pointer;
}
.pp-button.pp-iconOnly {
  width: 28px; padding: 0; justify-content: center; border-radius: 50%;
  background: var(--dsw-specific-selector);
}
@media (hover: hover) {
  .pp-button:not([aria-disabled='true']):hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.pp-button:not([aria-disabled='true']):active { background: var(--dsw-alias-interactive-bg-active); }
.pp-button[aria-disabled='true'] { color: var(--dsw-alias-label-secondary); cursor: default; }
.pp-icon { flex: none; }
.pp-spin { animation: pp-spin 0.9s linear infinite; }
@keyframes pp-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .pp-spin { animation-duration: 2.4s; } }
.pp-live {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
  clip-path: inset(50%); white-space: nowrap; border: 0;
}
.pp-note {
  z-index: 1100; box-sizing: border-box; cursor: default;
  width: max-content; min-width: min(300px, calc(100vw - 24px)); max-width: min(400px, calc(100vw - 24px));
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  overflow-x: hidden; overflow-y: auto; padding: 16px;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  border-radius: var(--dsw-radius-lg); background: var(--dsw-specific-menu);
  backdrop-filter: var(--dsw-menu-backdrop-filter); box-shadow: var(--dsw-elevation-prominent);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
}
.pp-noteHead {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin-bottom: 6px; color: var(--dsw-alias-label-primary); font-weight: 500;
}
.pp-noteTitle { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.pp-note[data-tone='error'] .pp-noteTitle { color: var(--dsw-alias-state-error-primary); }
.pp-note[data-tone='warn'] .pp-noteTitle { color: var(--dsw-alias-state-warn-primary); }
.pp-close {
  display: grid; place-items: center; flex: none; width: 20px; height: 20px; padding: 0;
  border: none; border-radius: var(--dsw-radius-sm); background: transparent;
  color: var(--dsw-alias-label-tertiary); cursor: pointer;
}
@media (hover: hover) { .pp-close:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.pp-noteMessage { word-break: break-word; }
.pp-noteLabel { margin-top: 10px; color: var(--dsw-alias-label-tertiary); }
.pp-noteText {
  margin-top: 4px; max-height: 160px; overflow: auto; padding: 8px;
  border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1);
  white-space: pre-wrap; word-break: break-word;
}
.pp-noteActions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.pp-action {
  height: 26px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm); background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer;
}
.pp-action.pp-primary { color: var(--dsw-alias-label-primary); font-weight: 500; }
.pp-action[aria-disabled='true'] { color: var(--dsw-alias-label-tertiary); cursor: default; }
@media (hover: hover) { .pp-action:not([aria-disabled='true']):hover { background: var(--dsw-alias-interactive-bg-hover); } }
`

    const svg = (children, extra) => h('svg', Object.assign({
      viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, className: 'pp-icon',
    }, extra), children)

    const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }

    const ICONS = {
      sparkle: () => svg(h('path', Object.assign({ d: 'M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z' }, stroke))),
      undo: () => svg([
        h('path', Object.assign({ key: 'a', d: 'M6 3 3 6l3 3' }, stroke)),
        h('path', Object.assign({ key: 'b', d: 'M3 6h6.5a3.5 3.5 0 0 1 0 7H6' }, stroke)),
      ]),
      spinner: () => svg([
        h('circle', { key: 'a', cx: 8, cy: 8, r: 6, fill: 'none', stroke: 'currentColor', strokeOpacity: 0.3, strokeWidth: 2 }),
        h('path', { key: 'b', d: 'M8 2a6 6 0 0 1 6 6', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
      ], { className: 'pp-icon pp-spin' }),
      close: () => svg(h('path', { d: 'M4 4l8 8M12 4l-8 8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })),
      warning: () => svg([
        h('path', Object.assign({ key: 'a', d: 'M8 2.2 14.2 13H1.8Z' }, stroke)),
        h('path', Object.assign({ key: 'b', d: 'M8 6.3v3.2' }, stroke)),
        h('circle', { key: 'c', cx: 8, cy: 11.3, r: 0.8, fill: 'currentColor' }),
      ]),
    }

    /** Keep the caret in the composer: a pointer press on a control must not take the focus. */
    function keepFocus(event) {
      event.preventDefault()
    }

    /** The reported text of a failure, whatever shape or realm it arrives in. */
    function messageOf(error) {
      const text = typeof error === 'string' ? error : typeof error?.message === 'string' ? error.message : ''
      const trimmed = text.trim()
      return trimmed.length > 300 ? `${trimmed.slice(0, 300)}…` : trimmed
    }

    /**
     * Word one Host failure in the active language. The sentence stays short;
     * an upstream text too long for it is kept whole in `detail` for the tooltip.
     */
    function describe(error, t) {
      const code = typeof error?.code === 'string' ? error.code : ''
      const detail = messageOf(error)
      const key = `error.${code.replace(/^prompt-polish\//, '')}`
      const known = ERROR_KEYS.has(key)
      const params = { message: detail.length > INLINE_LIMIT ? `${detail.slice(0, INLINE_LIMIT)}…` : detail, max: MAX_DRAFT, seconds: TIMEOUT_SECONDS }
      if (known && detail) return { text: t(key, params), detail: detail.length > INLINE_LIMIT ? detail : '' }
      if (known) return { text: t(key, params), detail: '' }
      return { text: detail ? t('error.failed', params) : t('error.unknown'), detail: detail.length > INLINE_LIMIT ? detail : '' }
    }

    /**
     * A small portaled note above the composer card: a failure, a remark on
     * what was filled in, or the rewritten text when it could not be filled in.
     */
    function NotePopover({ note, anchorRef, panelRef, t, canReplace, onClose, onReplace }) {
      const titleId = useId()
      const messageId = useId()
      const [style, setStyle] = useState(UNPLACED)

      // Above the card, never over the draft the note talks about.
      useLayoutEffect(() => {
        const anchor = anchorRef.current
        const card = anchor?.closest?.('[data-composer-card]') ?? anchor
        const place = () => {
          if (!card) return
          const rect = card.getBoundingClientRect()
          const right = Math.max(12, window.innerWidth - rect.right)
          const bottom = Math.max(12, window.innerHeight - rect.top + 8)
          setStyle({ position: 'fixed', right: `${right}px`, bottom: `${bottom}px`, visibility: 'visible' })
        }
        place()
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        const observer = typeof ResizeObserver === 'function' && card ? new ResizeObserver(place) : null
        if (observer) observer.observe(card)
        return () => {
          window.removeEventListener('resize', place)
          window.removeEventListener('scroll', place, true)
          observer?.disconnect()
        }
      }, [anchorRef])

      useEffect(() => {
        const onKey = (event) => {
          const active = document.activeElement
          const inside = panelRef.current?.contains?.(active) === true
          const onTrigger = anchorRef.current?.contains?.(active) === true
          if (event.key === 'Escape') {
            if (inside || onTrigger) onClose()
            return
          }
          if (event.key !== 'Tab' || !inside || note.kind !== 'conflict') return
          const stops = Array.from(panelRef.current.querySelectorAll?.('button:not([aria-disabled="true"]), [tabindex="0"]') ?? [])
          if (stops.length === 0) return
          const first = stops[0]
          const last = stops[stops.length - 1]
          if (event.shiftKey && active === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && active === last) {
            event.preventDefault()
            first.focus()
          }
        }
        const onOutside = (event) => {
          // A result waiting for a decision must survive a click back into the draft.
          if (note.kind === 'conflict') return
          const target = event.target
          if (panelRef.current?.contains?.(target) || anchorRef.current?.contains?.(target)) return
          onClose()
        }
        document.addEventListener('keydown', onKey, true)
        document.addEventListener('pointerdown', onOutside, true)
        document.addEventListener('click', onOutside, true)
        return () => {
          document.removeEventListener('keydown', onKey, true)
          document.removeEventListener('pointerdown', onOutside, true)
          document.removeEventListener('click', onOutside, true)
        }
      }, [anchorRef, note.kind, onClose, panelRef])

      // A decision that waits for the user: a keyboard user gets the focus, a
      // mouse user who is typing keeps the caret.
      useEffect(() => {
        if (note.kind !== 'conflict') return
        if (anchorRef.current?.contains?.(document.activeElement) !== true) return
        panelRef.current?.focus?.()
      }, [anchorRef, note, panelRef])

      // Closing with the focus inside the note hands it back to the trigger.
      useEffect(() => {
        const panel = panelRef.current
        return () => {
          if (panel?.contains?.(document.activeElement) !== true) return
          anchorRef.current?.querySelector?.('button')?.focus?.()
        }
      }, [anchorRef, panelRef])

      const isConflict = note.kind === 'conflict'
      const tone = note.kind === 'error' ? 'error' : note.kind === 'warn' ? 'warn' : 'plain'
      const role = note.kind === 'error' ? 'alert' : isConflict ? 'dialog' : 'group'
      return h('div', {
        ref: panelRef, className: 'pp-note', role, 'data-tone': tone, style,
        tabIndex: isConflict ? -1 : undefined,
        'aria-modal': isConflict ? true : undefined,
        'aria-labelledby': titleId, 'aria-describedby': messageId,
      },
        h('div', { className: 'pp-noteHead' },
          h('span', { className: 'pp-noteTitle', id: titleId }, tone === 'plain' ? null : ICONS.warning(), note.title),
          h('button', {
            type: 'button', className: 'pp-close', 'aria-label': t('note.close'), title: t('note.close'),
            onMouseDown: keepFocus, onClick: onClose,
          }, ICONS.close())),
        h('div', { className: 'pp-noteMessage', id: messageId, title: note.detail || undefined }, note.message),
        note.text
          ? h(React.Fragment, null,
            h('div', { className: 'pp-noteLabel' }, t('note.result.label')),
            h('div', { className: 'pp-noteText', tabIndex: 0, 'aria-label': t('note.result.label') }, note.text))
          : null,
        isConflict
          ? h('div', { className: 'pp-noteActions' },
            h('button', {
              type: 'button', className: 'pp-action pp-primary', 'aria-disabled': canReplace ? undefined : true,
              onMouseDown: keepFocus, onClick: onReplace,
            }, t('note.conflict.replace')),
            h('button', { type: 'button', className: 'pp-action', onMouseDown: keepFocus, onClick: onClose }, t('note.conflict.discard')))
          : null)
    }

    function PolishButton({ call, fallbackT, t: seatT, directory, loadDirectory, sessionId, useInput, inputActions }) {
      const t = seatT ?? fallbackT
      const rootRef = useRef(null)
      const panelRef = useRef(null)
      const pending = useRef(null)
      const [busy, setBusy] = useState(false)
      const [previous, setPrevious] = useState(null)
      const [note, setNote] = useState(null)
      const noteDraft = useRef('')

      const catalog = useSyncExternalStore(
        useCallback((listener) => (directory ? directory.subscribe(listener) : () => {}), [directory]),
        useCallback(() => (directory ? directory.getSnapshot() : null), [directory]),
      )
      const selection = catalog?.current ?? null
      const input = typeof useInput === 'function' ? useInput((state) => state) : undefined
      const draft = input?.draft ?? ''
      const draftRev = input?.draftRev ?? 0
      const phase = input?.phase ?? 'plain'
      const references = input?.occurrences?.length ?? 0
      // What the composer holds right now, read when an answer comes back.
      const latest = useRef(null)
      latest.current = { draft, rev: draftRev, sessionId, phase }

      /** A remark belongs to the draft it describes, which may not be rendered yet. */
      const showNote = useCallback((next, belongsTo = latest.current.draft) => {
        noteDraft.current = belongsTo
        setNote(next)
      }, [])
      const closeNote = useCallback(() => setNote(null), [])

      /** After a keyboard action the caret would be stranded on a button: hand it back to the composer. */
      const handBackFocus = useCallback(() => {
        const root = rootRef.current
        const active = document.activeElement
        if (root?.contains?.(active) !== true && panelRef.current?.contains?.(active) !== true) return
        root.closest?.('[data-composer-card]')?.querySelector?.('[data-composer-input]')?.focus?.({ preventScroll: true })
      }, [])

      useEffect(() => { loadDirectory?.() }, [loadDirectory])

      // Unmount, or a different Session: the request no longer concerns this draft.
      useEffect(() => () => {
        const request = pending.current
        pending.current = null
        request?.controller.abort()
      }, [])
      useEffect(() => {
        const request = pending.current
        pending.current = null
        request?.controller.abort()
        setBusy(false)
        setPrevious(null)
        setNote(null)
      }, [sessionId])

      // A remark about what was just filled in goes away once the draft moves on.
      useEffect(() => {
        if (note?.kind === 'info' && draft !== noteDraft.current) setNote(null)
      }, [draft, note])
      useEffect(() => {
        if (note?.kind !== 'info') return
        const timer = setTimeout(closeNote, INFO_MS)
        return () => clearTimeout(timer)
      }, [note, closeNote])
      // A warning about lost references stays until it is closed or the draft is gone.
      useEffect(() => {
        if (note?.kind === 'warn' && draft === '') setNote(null)
      }, [draft, note])
      // A sent message leaves an empty draft: there is nothing left to restore.
      useEffect(() => { if (previous && draft === '') setPrevious(null) }, [draft, previous])

      const restorable = previous !== null && draft === previous.polished
      const hasText = draft.trim().length > 0
      const reading = catalog !== null && (catalog.status === 'idle' || catalog.status === 'loading')
      const unavailable = catalog?.routable === false
      const tooLong = draft.length > MAX_DRAFT
      const canPolish = hasText && selection !== null && !reading && !unavailable && phase === 'plain' && !tooLong

      const label = busy ? t('button.cancel') : t('button.polish')
      const name = busy ? t('button.cancelFull') : t('button.polish')
      const hint = busy ? t('hint.busy')
        : reading ? t('hint.loading')
          : selection === null ? t('hint.noModel')
            : unavailable ? t('hint.modelUnavailable')
              : phase !== 'plain' ? t('hint.locked')
                : !hasText ? t('hint.empty')
                  : tooLong ? t('hint.tooLong', { max: MAX_DRAFT }) : t('hint.ready')

      /** A press on a button that cannot act says why, instead of doing nothing. */
      const showHint = useCallback(() => {
        showNote({ kind: 'info', title: t('note.hint.title'), message: hint })
      }, [hint, showNote, t])

      const start = useCallback(async () => {
        if (pending.current !== null || !canPolish) return
        const controller = new AbortController()
        const request = { controller, sessionId: latest.current.sessionId, text: latest.current.draft, rev: latest.current.rev, references }
        pending.current = request
        setBusy(true)
        setNote(null)
        let outcome
        try {
          outcome = await call({ text: request.text, provider: selection.provider, model: selection.model }, controller.signal)
        } catch (error) {
          outcome = { ok: false, error: { code: 'prompt-polish/transport', message: messageOf(error) } }
        }
        // Cancelled, superseded, or answered for another Session: the result is stale.
        if (pending.current !== request) return
        pending.current = null
        setBusy(false)
        if (!outcome || outcome.ok !== true) {
          const failure = describe(outcome?.error, t)
          showNote({ kind: 'error', title: t('note.error.title'), message: failure.text, detail: failure.detail })
          return
        }
        const polished = outcome.value?.text ?? ''
        const current = latest.current
        const moved = current.sessionId !== request.sessionId || current.rev !== request.rev || current.draft !== request.text
        const locked = current.phase !== 'plain'
        if (moved || locked) {
          // Never write into a draft that moved on or is being sent.
          const sent = locked && current.draft === ''
          showNote({
            kind: 'conflict',
            title: t(sent ? 'note.sent.title' : 'note.conflict.title'),
            message: t(sent ? 'note.sent.message' : 'note.conflict.message'),
            text: polished,
            references: request.references,
          })
          return
        }
        if (polished === request.text) {
          showNote({ kind: 'info', title: t('note.unchanged.title'), message: t('note.unchanged.message') })
          return
        }
        inputActions.setDraft(polished)
        setPrevious({ original: request.text, polished })
        handBackFocus()
        const remarks = []
        if (outcome.value?.truncated) remarks.push(t('note.done.truncated'))
        if (request.references > 0) remarks.push(t('note.done.references', { count: request.references }))
        if (remarks.length > 0) showNote({ kind: 'warn', title: t('note.done.title'), message: remarks.join(' ') }, polished)
      }, [call, canPolish, handBackFocus, inputActions, references, selection, showNote, t])

      const cancel = useCallback(() => {
        const request = pending.current
        if (request === null) return
        pending.current = null
        request.controller.abort()
        setBusy(false)
        showNote({ kind: 'info', title: t('note.cancelled.title'), message: t('note.cancelled.message') })
      }, [showNote, t])

      const restore = useCallback(() => {
        if (previous === null || latest.current.draft !== previous.polished) return
        inputActions.setDraft(previous.original)
        setPrevious(null)
        closeNote()
        handBackFocus()
      }, [closeNote, handBackFocus, inputActions, previous])

      const replaceFromNote = useCallback(() => {
        if (note?.kind !== 'conflict' || !note.text || latest.current.phase !== 'plain') return
        const original = latest.current.draft
        const count = note.references ?? 0
        inputActions.setDraft(note.text)
        setPrevious({ original, polished: note.text })
        closeNote()
        handBackFocus()
        if (count > 0) showNote({ kind: 'warn', title: t('note.done.title'), message: t('note.done.references', { count }) }, note.text)
      }, [closeNote, handBackFocus, inputActions, note, showNote, t])

      if (!inputActions || typeof inputActions.setDraft !== 'function') return null

      const announcement = note && note.kind !== 'error' ? t('note.announce', { title: note.title, message: note.message }) : ''

      return h(React.Fragment, null,
        h('span', { className: 'pp-root', ref: rootRef, 'aria-busy': busy || undefined },
          h('button', {
            type: 'button', className: 'pp-button', 'aria-label': name, title: hint,
            'aria-disabled': !busy && !canPolish ? true : undefined,
            onMouseDown: keepFocus,
            onClick: busy ? cancel : canPolish ? start : showHint,
          }, busy ? ICONS.spinner() : ICONS.sparkle(), h('span', { className: 'pp-label' }, label)),
          restorable
            ? h('button', {
              type: 'button', className: 'pp-button pp-iconOnly', 'aria-label': t('button.restore'),
              title: t('hint.restore'), onMouseDown: keepFocus, onClick: restore,
            }, ICONS.undo())
            : null,
          h('span', { className: 'pp-live', role: 'status' }, announcement)),
        note
          ? createPortal(h(NotePopover, { note, anchorRef: rootRef, panelRef, t, canReplace: phase === 'plain', onClose: closeNote, onReplace: replaceFromNote }), document.body)
          : null)
    }

    function installStyle() {
      const style = document.createElement('style')
      style.setAttribute('data-prompt-polish', '')
      style.textContent = CSS
      document.head.appendChild(style)
      return () => style.remove()
    }

    return {
      inject: ['slots', 'locale', 'connection'],
      apply(ctx) {
        const fallbackT = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'prompt-polish: dictionaries')
        ctx.effect(installStyle, 'prompt-polish: style')
        const call = (payload, signal) => ctx.connection.rpc.call(API_CHANNEL, ENDPOINT, payload, signal)

        // The selected model comes from the same per-session directory the
        // composer selector reads; a session without one only loses the button.
        ctx.inject(['modelDirectories'], (scope) => {
          const seats = new Map()
          const seatFor = (sessionId) => {
            let directory = null
            try {
              directory = scope.modelDirectories.directoryFor(sessionId)
            } catch {
              directory = null
            }
            const store = directory?.store ?? null
            let seat = seats.get(sessionId)
            if (!seat || seat.directory !== store) {
              seat = {
                call,
                fallbackT,
                directory: store,
                loadDirectory: () => {
                  try {
                    const pending = directory?.load()
                    if (pending && typeof pending.catch === 'function') pending.catch(() => {})
                  } catch {
                    // A directory that refuses to load leaves the button without a model.
                  }
                },
              }
              seats.set(sessionId, seat)
              if (seats.size > 64) {
                seats.clear()
                seats.set(sessionId, seat)
              }
            }
            return seat
          }
          scope.slots.inject(SLOT, () => scope.slots.register(
            { name: SLOT, id: NS, order: 0, locale: NS, inject: (sessionId) => seatFor(sessionId) },
            PolishButton,
          ))
        })
      },
    }
  },
})
