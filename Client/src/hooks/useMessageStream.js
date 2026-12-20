import { useEffect, useRef } from 'react';

/**
 * Opens an SSE connection to /api/inquiries/stream while `enabled` is true.
 * Calls `onMessage(payload)` for each "message" event. Reconnects with backoff.
 */
export function useMessageStream({ enabled, onMessage, onTyping, onMessageEdited, onMessageDeleted }) {
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onTypingRef = useRef(onTyping);
  onTypingRef.current = onTyping;
  const onMessageEditedRef = useRef(onMessageEdited);
  onMessageEditedRef.current = onMessageEdited;
  const onMessageDeletedRef = useRef(onMessageDeleted);
  onMessageDeletedRef.current = onMessageDeleted;

  useEffect(() => {
    if (!enabled) return undefined;

    let source = null;
    let reconnectTimer = null;
    let backoff = 1000;
    let closed = false;

    const connect = () => {
      if (closed) return;
      source = new EventSource('/api/inquiries/stream', { withCredentials: true });

      source.addEventListener('message', (event) => {
        backoff = 1000;
        try {
          const payload = JSON.parse(event.data);
          onMessageRef.current?.(payload);
        } catch {
          // ignore malformed
        }
      });

      source.addEventListener('typing', (event) => {
        backoff = 1000;
        try {
          const payload = JSON.parse(event.data);
          onTypingRef.current?.(payload);
        } catch {
          // ignore malformed
        }
      });

      source.addEventListener('message_edited', (event) => {
        backoff = 1000;
        try {
          const payload = JSON.parse(event.data);
          onMessageEditedRef.current?.(payload);
        } catch {
          // ignore malformed
        }
      });

      source.addEventListener('message_deleted', (event) => {
        backoff = 1000;
        try {
          const payload = JSON.parse(event.data);
          onMessageDeletedRef.current?.(payload);
        } catch {
          // ignore malformed
        }
      });

      source.onerror = () => {
        if (source) {
          source.close();
          source = null;
        }
        if (closed) return;
        reconnectTimer = window.setTimeout(() => {
          backoff = Math.min(backoff * 2, 30000);
          connect();
        }, backoff);
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (source) source.close();
    };
  }, [enabled]);
}
