import { describe, it, expect, vi } from "vitest";
import {
  isValidExpoPushToken,
  sendExpoPushMessages,
  sendPushToUser,
} from "../server/push-notifications";

describe("push-notifications", () => {
  it("validates Expo push token format", () => {
    expect(isValidExpoPushToken("ExponentPushToken[abc-123_XYZ]")).toBe(true);
    expect(isValidExpoPushToken("ExpoPushToken[token_123]")).toBe(true);
    expect(isValidExpoPushToken("")).toBe(false);
    expect(isValidExpoPushToken("fcm-raw-token")).toBe(false);
    expect(isValidExpoPushToken("ExponentPushToken[]")).toBe(false);
  });

  it("skips HTTP call when no valid tokens are supplied", async () => {
    const fetchMock = vi.fn();
    const res = await sendExpoPushMessages(
      [{ to: "invalid-token", title: "Hi", body: "World" }],
      fetchMock as unknown as typeof fetch,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res).toEqual({ tickets: [], invalidTokens: [] });
  });

  it("chunks large batches into groups of 100 and tracks DeviceNotRegistered tokens", async () => {
    const calls: number[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Array<{ to: string }>;
      calls.push(body.length);
      return new Response(
        JSON.stringify({
          data: body.map((_, i) =>
            calls.length === 1 && i === 0
              ? { status: "error", details: { error: "DeviceNotRegistered" } }
              : { status: "ok", id: `id-${i}` },
          ),
        }),
        { status: 200 },
      );
    });

    const messages = Array.from({ length: 105 }, (_, i) => ({
      to: `ExponentPushToken[token_${i}]`,
      title: "Reminder",
      body: "Service due",
    }));

    const result = await sendExpoPushMessages(messages, fetchMock as unknown as typeof fetch);
    expect(calls).toEqual([100, 5]);
    expect(result.tickets).toHaveLength(105);
    expect(result.invalidTokens).toEqual(["ExponentPushToken[token_0]"]);
  });

  it("throws when Expo Push API returns non-OK HTTP status", async () => {
    const fetchMock = vi.fn(async () => new Response("fail", { status: 503 }));
    await expect(
      sendExpoPushMessages(
        [{ to: "ExponentPushToken[ok_1]", title: "T", body: "B" }],
        fetchMock as unknown as typeof fetch,
      ),
    ).rejects.toThrow(/503/);
  });

  it("sendPushToUser sends valid tokens and deletes stale DeviceNotRegistered tokens", async () => {
    const deletePushToken = vi.fn(async () => {});
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: [
            { status: "ok", id: "1" },
            { status: "error", details: { error: "DeviceNotRegistered" } },
          ],
        }),
        { status: 200 },
      ),
    );

    const summary = await sendPushToUser(
      {
        getPushTokensForUser: async () => [
          { token: "ExponentPushToken[good_1]" },
          { token: "ExponentPushToken[stale_2]" },
          { token: "not-a-valid-token" },
        ],
        deletePushToken,
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
      "user-1",
      { title: "Shared", body: "Car shared", data: { vehicleId: "v1" } },
    );

    expect(summary).toEqual({ sent: 1, removed: 1 });
    expect(deletePushToken).toHaveBeenCalledWith("user-1", "ExponentPushToken[stale_2]");
  });

  it("sendPushToUser returns zeroes cleanly when user has no valid tokens", async () => {
    const fetchMock = vi.fn();
    const summary = await sendPushToUser(
      {
        getPushTokensForUser: async () => [],
        deletePushToken: async () => {},
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
      "user-1",
      { title: "Shared", body: "Car shared" },
    );
    expect(summary).toEqual({ sent: 0, removed: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles missing data array gracefully from Expo Push API", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 }));
    const res = await sendExpoPushMessages(
      [{ to: "ExponentPushToken[ok_2]", title: "T", body: "B" }],
      fetchMock as unknown as typeof fetch,
    );
    expect(res).toEqual({ tickets: [], invalidTokens: [] });
  });
});
