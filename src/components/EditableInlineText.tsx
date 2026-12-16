import React, { useEffect, useRef } from 'react';
import type { BlockType } from '../types/blog';
import { sanitizeInlineHtml } from '../lib/sanitizeAndMarkdown';

interface EditableInlineTextProps {
  blockId: string;
  html: string;
  placeholder?: string;
  className?: string;
  autoFocusToken?: number;
  allowMarkdownShortcuts?: boolean;
  onChange: (cleanHtml: string) => void;
  onEnter: () => void;
  onBackspaceEmpty: () => void;
  onArrowUpEdge?: () => void;
  onArrowDownEdge?: () => void;
  onTransformBlock?: (newType: BlockType, strippedHtml: string) => void;
  onSlashTrigger?: () => void;
  onRequestShortcut?: (cmd: 'bold' | 'italic' | 'code') => void;
  onFocusBlock?: () => void;
}

export const EditableInlineText: React.FC<EditableInlineTextProps> = ({
  blockId,
  html,
  placeholder = '',
  className = '',
  autoFocusToken,
  allowMarkdownShortcuts = false,
  onChange,
  onEnter,
  onBackspaceEmpty,
  onArrowUpEdge,
  onArrowDownEdge,
  onTransformBlock,
  onSlashTrigger,
  onRequestShortcut,
  onFocusBlock,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastFocusedBlockRef = useRef<string>('');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el || lastFocusedBlockRef.current !== blockId) {
      if (el.innerHTML !== html) {
        el.innerHTML = html;
      }
      lastFocusedBlockRef.current = blockId;
    }
  }, [blockId, html]);

  useEffect(() => {
    if (!autoFocusToken) return;
    const el = ref.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [autoFocusToken]);

  const emitChange = () => {
    const el = ref.current;
    if (!el) return;
    const raw = el.innerHTML === '<br>' ? '' : el.innerHTML;
    const sanitized = sanitizeInlineHtml(raw);
    onChange(sanitized);
  };

  const handleInput = () => {
    const el = ref.current;
    if (!el) return;
    const text = el.textContent || '';

    if (text === '/' && onSlashTrigger) {
      onSlashTrigger();
    }

    if (allowMarkdownShortcuts && onTransformBlock) {
      const normalized = text.replace(/\u00a0/g, ' ');
      const shortcuts: Array<{ prefix: string; type: BlockType }> = [
        { prefix: '### ', type: 'heading3' },
        { prefix: '## ', type: 'heading2' },
        { prefix: '# ', type: 'heading2' },
        { prefix: '> ', type: 'quote' },
        { prefix: '- ', type: 'bulletList' },
        { prefix: '* ', type: 'bulletList' },
        { prefix: '1. ', type: 'numberedList' },
        { prefix: '```', type: 'code' },
        { prefix: '---', type: 'divider' },
      ];

      for (const sc of shortcuts) {
        if (normalized === sc.prefix) {
          el.innerHTML = '';
          onTransformBlock(sc.type, '');
          return;
        }
      }
    }

    emitChange();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;

    if ((e.metaKey || e.ctrlKey) && !e.shiftKey) {
      const k = e.key.toLowerCase();
      if (k === 'b' && onRequestShortcut) {
        e.preventDefault();
        onRequestShortcut('bold');
        return;
      }
      if (k === 'i' && onRequestShortcut) {
        e.preventDefault();
        onRequestShortcut('italic');
        return;
      }
      if (k === 'e' && onRequestShortcut) {
        e.preventDefault();
        onRequestShortcut('code');
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      emitChange();
      onEnter();
      return;
    }

    if (e.key === 'Backspace') {
      const text = (el.textContent || '').trim();
      const sel = window.getSelection();
      const atStart = sel && sel.isCollapsed && sel.anchorOffset === 0;
      if (text.length === 0 || (atStart && el.innerHTML === '<br>')) {
        e.preventDefault();
        onBackspaceEmpty();
        return;
      }
    }

    if (e.key === 'ArrowUp' && onArrowUpEdge) {
      const sel = window.getSelection();
      if (sel && sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        const preRange = range.cloneRange();
        preRange.selectNodeContents(el);
        preRange.setEnd(range.startContainer, range.startOffset);
        if (preRange.toString().length === 0) {
          e.preventDefault();
          onArrowUpEdge();
        }
      }
    }

    if (e.key === 'ArrowDown' && onArrowDownEdge) {
      const sel = window.getSelection();
      if (sel && sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        const postRange = range.cloneRange();
        postRange.selectNodeContents(el);
        postRange.setStart(range.endContainer, range.endOffset);
        if (postRange.toString().length === 0) {
          e.preventDefault();
          onArrowDownEdge();
        }
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const htmlClip = e.clipboardData.getData('text/html');
    const textClip = e.clipboardData.getData('text/plain');
    const clean = htmlClip ? sanitizeInlineHtml(htmlClip) : textClip;

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    range.deleteContents();
    if (htmlClip) {
      const frag = range.createContextualFragment(clean);
      range.insertNode(frag);
    } else {
      const node = document.createTextNode(textClip);
      range.insertNode(node);
    }
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    emitChange();
  };

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      data-rich-editable="true"
      data-block-id={blockId}
      data-placeholder={placeholder}
      onInput={handleInput}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      onFocus={onFocusBlock}
      onBlur={emitChange}
      className={`prose-inline outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-zinc-400 dark:empty:before:text-zinc-600 empty:before:pointer-events-none ${className}`}
    />
  );
};
