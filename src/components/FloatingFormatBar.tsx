import React, { useEffect, useRef, useState } from 'react';
import { Bold, Code, Highlighter, Italic, Link2, Strikethrough, Check, X } from 'lucide-react';
import { isSafeUrl } from '../lib/sanitizeAndMarkdown';

interface FloatingFormatBarProps {
  onApplyFormat: (command: 'bold' | 'italic' | 'strike' | 'code' | 'highlight' | 'link', url?: string) => void;
}

export const FloatingFormatBar: React.FC<FloatingFormatBarProps> = ({ onApplyFormat }) => {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const savedRangeRef = useRef<Range | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateSelection = () => {
      if (showLinkInput) return;

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setPosition(null);
        return;
      }

      const text = sel.toString().trim();
      if (!text) {
        setPosition(null);
        return;
      }

      const range = sel.getRangeAt(0);
      const anchorEl =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;

      if (!anchorEl || !anchorEl.closest('[data-rich-editable="true"]')) {
        setPosition(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPosition(null);
        return;
      }

      const centerX = rect.left + rect.width / 2;
      const clampedLeft = Math.max(140, Math.min(window.innerWidth - 140, centerX));
      const top = Math.max(12, rect.top - 52);

      savedRangeRef.current = range.cloneRange();
      setPosition({ top, left: clampedLeft });
    };

    document.addEventListener('selectionchange', updateSelection);
    window.addEventListener('scroll', updateSelection, true);
    return () => {
      document.removeEventListener('selectionchange', updateSelection);
      window.removeEventListener('scroll', updateSelection, true);
    };
  }, [showLinkInput]);

  const restoreRange = () => {
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const handleAction = (
    e: React.MouseEvent,
    cmd: 'bold' | 'italic' | 'strike' | 'code' | 'highlight'
  ) => {
    e.preventDefault();
    restoreRange();
    onApplyFormat(cmd);
  };

  const openLinkPrompt = (e: React.MouseEvent) => {
    e.preventDefault();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl('https://');
    setShowLinkInput(true);
  };

  const submitLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (trimmed && isSafeUrl(trimmed)) {
      restoreRange();
      onApplyFormat('link', trimmed);
    }
    setShowLinkInput(false);
    setPosition(null);
  };

  const cancelLink = () => {
    setShowLinkInput(false);
    restoreRange();
  };

  if (!position) return null;

  return (
    <div
      ref={barRef}
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        transform: 'translateX(-50%)',
      }}
      className="fixed z-50 flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-lg border border-zinc-800 dark:border-zinc-200 transition-opacity duration-150"
    >
      {showLinkInput ? (
        <form onSubmit={submitLink} className="flex items-center gap-1.5 px-1">
          <input
            type="url"
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com"
            aria-label="Link URL"
            className="w-52 bg-transparent text-xs text-white dark:text-zinc-900 placeholder-zinc-400 focus:outline-none px-1.5 py-1"
          />
          <button
            type="submit"
            aria-label="Apply link"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 text-emerald-400 dark:text-emerald-700"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={cancelLink}
            aria-label="Cancel link"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 text-zinc-400 dark:text-zinc-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      ) : (
        <>
          <button
            type="button"
            onMouseDown={(e) => handleAction(e, 'bold')}
            title="Bold (Ctrl/Cmd + B)"
            aria-label="Bold"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => handleAction(e, 'italic')}
            title="Italic (Ctrl/Cmd + I)"
            aria-label="Italic"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => handleAction(e, 'strike')}
            title="Strikethrough"
            aria-label="Strikethrough"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-zinc-700 dark:bg-zinc-300 mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onMouseDown={(e) => handleAction(e, 'code')}
            title="Inline Code (Ctrl/Cmd + E)"
            aria-label="Inline Code"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <Code className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => handleAction(e, 'highlight')}
            title="Highlight"
            aria-label="Highlight"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={openLinkPrompt}
            title="Add Link (Ctrl/Cmd + K)"
            aria-label="Add Link"
            className="p-1.5 rounded hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
};
