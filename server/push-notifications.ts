export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
}

export interface ExpoPushTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

export interface PushSenderDeps {
  getPushTokensForUser: (userId: string) => Promise<Array<{ token: string }>>;
  deletePushToken: (userId: string, token: string) => Promise<void>;
  fetchImpl?: typeof fetch;
}

const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";
const MAX_BATCH_SIZE = 100;

export function isValidExpoPushToken(token: string): boolean {
  return /^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9\-_]+\]$/.test(token.trim());
}

export async function sendExpoPushMessages(
  messages: ExpoPushMessage[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ tickets: ExpoPushTicket[]; invalidTokens: string[] }> {
  const validMessages = messages.filter((m) => isValidExpoPushToken(m.to));
  if (validMessages.length === 0) {
    return { tickets: [], invalidTokens: [] };
  }

  const tickets: ExpoPushTicket[] = [];
  const invalidTokens: string[] = [];

  for (let i = 0; i < validMessages.length; i += MAX_BATCH_SIZE) {
    const chunk = validMessages.slice(i, i + MAX_BATCH_SIZE);
    const res = await fetchImpl(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(chunk),
    });

    if (!res.ok) {
      throw new Error(`Expo Push API responded with HTTP ${res.status}`);
    }

    const json = (await res.json()) as { data?: ExpoPushTicket[] };
    const chunkTickets = Array.isArray(json.data) ? json.data : [];

    chunkTickets.forEach((ticket, idx) => {
      tickets.push(ticket);
      if (ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered") {
        const failedToken = chunk[idx]?.to;
        if (failedToken) invalidTokens.push(failedToken);
      }
    });
  }

  return { tickets, invalidTokens };
}

export async function sendPushToUser(
  deps: PushSenderDeps,
  userId: string,
  payload: { title: string; body: string; data?: Record<string, unknown> },
): Promise<{ sent: number; removed: number }> {
  const tokens = await deps.getPushTokensForUser(userId);
  const messages: ExpoPushMessage[] = tokens
    .map((t) => t.token)
    .filter(isValidExpoPushToken)
    .map((to) => ({
      to,
      title: payload.title,
      body: payload.body,
      data: payload.data,
      sound: "default",
    }));

  if (messages.length === 0) {
    return { sent: 0, removed: 0 };
  }

  const { tickets, invalidTokens } = await sendExpoPushMessages(messages, deps.fetchImpl);

  for (const stale of invalidTokens) {
    await deps.deletePushToken(userId, stale);
  }

  return {
    sent: tickets.filter((t) => t.status === "ok").length,
    removed: invalidTokens.length,
  };
}
