'use client'

import React, { useMemo } from 'react'

type Token =
  | { type: 'text'; value: string }
  | { type: 'link'; value: string; href: string }

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`
  return `https://${trimmed}`
}

function tokenize(input: string): Token[] {
  // Basic, fast URL detection for http(s):// and www.* and bare domains.
  // Intentionally conservative: avoids matching emails.
  const urlRe =
    /\b((https?:\/\/[^\s<]+)|(www\.[^\s<]+)|([a-z0-9.-]+\.[a-z]{2,}(\/[^\s<]*)?))\b/gi

  const tokens: Token[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = urlRe.exec(input)) !== null) {
    const raw = match[0]
    const start = match.index
    const end = start + raw.length

    if (start > lastIndex) {
      tokens.push({ type: 'text', value: input.slice(lastIndex, start) })
    }

    // Skip email-like matches (e.g. name@example.com)
    const before = input[start - 1] ?? ''
    const after = input[end] ?? ''
    const looksLikeEmail = raw.includes('@') || before === '@' || after === '@'
    if (looksLikeEmail) {
      tokens.push({ type: 'text', value: raw })
    } else {
      const href = normalizeUrl(raw.replace(/[),.;!?]+$/, ''))
      tokens.push({ type: 'link', value: raw, href })
    }

    lastIndex = end
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', value: input.slice(lastIndex) })
  }

  return tokens
}

export function LinkifiedText({
  text,
  className,
}: {
  text?: string | null
  className?: string
}) {
  const safeText = text?.trim() ? text : ''
  const tokens = useMemo(() => tokenize(safeText), [safeText])

  if (!safeText) return null

  return (
    <span className={className}>
      {tokens.map((t, idx) => {
        if (t.type === 'text') return <React.Fragment key={idx}>{t.value}</React.Fragment>
        return (
          <a
            key={idx}
            href={t.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2 hover:opacity-90 break-words"
            onClick={(e) => e.stopPropagation()}
          >
            {t.value}
          </a>
        )
      })}
    </span>
  )
}

