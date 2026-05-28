/**
 * WebSocket client for CIV session monitoring
 * Handles auto-reconnect with exponential backoff
 */

export interface WsMessage {
  type: "risk_update" | "mfa_challenge" | "session_terminated" | "alert" | "attack_guess";
  session_id: string;
  risk_score?: number;
  action?: string;
  guessed_attack?: string;
}

interface ReconnectOptions {
  maxRetries?: number;
  initialDelay?: number;
  maxDelay?: number;
}

/**
 * Connect to WebSocket and set up auto-reconnect
 * Returns a disconnect function
 */
export function connect(
  url: string,
  onMessage: (msg: WsMessage) => void,
  options: ReconnectOptions = {}
): () => void {
  const { maxRetries = Infinity, initialDelay = 1000, maxDelay = 5000 } =
    options;

  let ws: WebSocket | null = null;
  let retryCount = 0;
  let isManualClose = false;
  let reconnectTimer: NodeJS.Timeout | null = null;

  const calculateBackoff = (): number => {
    if (retryCount >= maxRetries) return 0;
    const delay = Math.min(initialDelay * Math.pow(2, retryCount), maxDelay);
    return delay;
  };

  const attemptConnect = () => {
    if (isManualClose) return;

    try {
      ws = new WebSocket(url);

      ws.onopen = () => {
        retryCount = 0; // Reset on successful connection
        console.log("[WS] Connected");
      };

      ws.onmessage = (event) => {
        try {
          const msg: WsMessage = JSON.parse(event.data);
          onMessage(msg);
        } catch (err) {
          console.error("[WS] Failed to parse message:", err);
        }
      };

      ws.onerror = (err) => {
        console.error("[WS] Error:", err);
      };

      ws.onclose = () => {
        console.log("[WS] Closed");
        if (isManualClose) return;

        // Attempt reconnect with exponential backoff
        if (retryCount < maxRetries) {
          retryCount++;
          const delay = calculateBackoff();
          console.log(
            `[WS] Reconnecting in ${delay}ms (attempt ${retryCount})`
          );
          reconnectTimer = setTimeout(attemptConnect, delay);
        }
      };
    } catch (err) {
      console.error("[WS] Connection failed:", err);
      if (!isManualClose && retryCount < maxRetries) {
        retryCount++;
        const delay = calculateBackoff();
        reconnectTimer = setTimeout(attemptConnect, delay);
      }
    }
  };

  // Initial connection attempt
  attemptConnect();

  // Return disconnect function
  return () => {
    isManualClose = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ws) {
      ws.close();
      ws = null;
    }
  };
}

/**
 * Singleton WebSocket store for shared connection across app
 * Allows multiple listeners/subscribers without managing separate connections
 */
export class WsStore {
  private listeners: Set<(msg: WsMessage) => void> = new Set();
  private disconnectFn: (() => void) | null = null;
  private token: string | null = null;

  /**
   * Connect to WebSocket with the given token
   * Allows multiple subscribers to the same connection
   */
  connect(token: string): void {
    if (this.disconnectFn) {
      // Already connected — just update token for future reconnects
      this.token = token;
      return;
    }

    this.token = token;

    // Construct WS URL
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const host = window.location.host;
    const wsUrl = `${proto}://${host}/ws/sessions?token=${encodeURIComponent(
      token
    )}`;

    this.disconnectFn = connect(wsUrl, (msg) => {
      // Broadcast to all listeners
      this.listeners.forEach((listener) => listener(msg));
    });
  }

  /**
   * Subscribe to WebSocket messages
   * Returns unsubscribe function
   */
  subscribe(listener: (msg: WsMessage) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Disconnect from WebSocket
   */
  disconnect(): void {
    if (this.disconnectFn) {
      this.disconnectFn();
      this.disconnectFn = null;
    }
  }
}

// Singleton instance
let _wsStore: WsStore | null = null;

/**
 * Get the shared WebSocket store instance
 */
export function getWsStore(): WsStore {
  if (!_wsStore) {
    _wsStore = new WsStore();
  }
  return _wsStore;
}
