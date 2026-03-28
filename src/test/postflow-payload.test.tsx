import { describe, expect, it } from "vitest";
import { buildWebhookPayload, ensureAccountsArray } from "@/components/PostFlow/PostFlowForm";

describe("PostFlow payload", () => {
  it("always normalizes selected accounts into an array", () => {
    expect(ensureAccountsArray(["everyday"])) .toEqual(["everyday"]);
    expect(ensureAccountsArray("nkr")).toEqual(["nkr"]);
    expect(ensureAccountsArray(null)).toEqual([]);
  });

  it("manual upload puts base64 in mediaUrl and keeps accounts as array", () => {
    const payload = buildWebhookPayload({
      postType: "manual",
      selectedAccounts: ["everyday"],
      scheduleType: "now",
      scheduledAt: null,
      imageInstructions: "",
      submittedAt: "2026-03-26T00:00:00.000Z",
      topic: "Topic",
      content: "Content",
      mediaType: "image_url",
      mediaSource: "upload",
      mediaUrl: "",
      manualExternalLink: "",
      blogUrl: "",
      blogMediaType: "text_only",
      blogMediaSource: "upload",
      blogMediaUrl: "",
      blogExternalLink: "",
      youtubeUrl: "",
      summaryFocus: "",
      youtubeMediaType: "text_only",
      youtubeMediaSource: "upload",
      youtubeMediaUrl: "",
      externalLink: "",
      uploadedMediaBase64: "data:image/png;base64,QUJDREVGRw==",
    });

    expect(payload.accounts).toEqual(["everyday"]);
    expect(payload.mediaUrl).toBe("data:image/png;base64,QUJDREVGRw==");
    expect(payload).not.toHaveProperty("mediaFile");
    expect(payload).not.toHaveProperty("mediaFileName");
    expect(payload).not.toHaveProperty("mediaFileMimeType");
  });

  it("blog upload puts base64 in mediaUrl and keeps accounts as array", () => {
    const payload = buildWebhookPayload({
      postType: "blog",
      selectedAccounts: ["everyday"],
      scheduleType: "now",
      scheduledAt: null,
      imageInstructions: "",
      submittedAt: "2026-03-26T00:00:00.000Z",
      topic: "",
      content: "",
      mediaType: "text_only",
      mediaSource: "upload",
      mediaUrl: "",
      manualExternalLink: "",
      blogUrl: "https://example.com/post",
      blogMediaType: "image",
      blogMediaSource: "upload",
      blogMediaUrl: "",
      blogExternalLink: "",
      youtubeUrl: "",
      summaryFocus: "",
      youtubeMediaType: "text_only",
      youtubeMediaSource: "upload",
      youtubeMediaUrl: "",
      externalLink: "",
      uploadedMediaBase64: "data:image/jpeg;base64,QUJDREVGRw==",
    });

    expect(payload.accounts).toEqual(["everyday"]);
    expect(payload.mediaUrl).toBe("data:image/jpeg;base64,QUJDREVGRw==");
    expect(payload).not.toHaveProperty("mediaFile");
    expect(payload).not.toHaveProperty("mediaFileName");
    expect(payload).not.toHaveProperty("mediaFileMimeType");
  });

  it("youtube url keeps link in mediaUrl and keeps accounts as array", () => {
    const payload = buildWebhookPayload({
      postType: "youtube",
      selectedAccounts: ["everyday"],
      scheduleType: "now",
      scheduledAt: null,
      imageInstructions: "",
      submittedAt: "2026-03-26T00:00:00.000Z",
      topic: "",
      content: "",
      mediaType: "text_only",
      mediaSource: "upload",
      mediaUrl: "",
      manualExternalLink: "",
      blogUrl: "",
      blogMediaType: "text_only",
      blogMediaSource: "upload",
      blogMediaUrl: "",
      blogExternalLink: "",
      youtubeUrl: "",
      summaryFocus: "",
      youtubeMediaType: "image",
      youtubeMediaSource: "url",
      youtubeMediaUrl: "https://example.com/pic.jpg",
      externalLink: "",
      uploadedMediaBase64: "",
    });

    expect(payload.accounts).toEqual(["everyday"]);
    expect(payload.mediaUrl).toBe("https://example.com/pic.jpg");
    expect(payload).not.toHaveProperty("mediaFile");
    expect(payload).not.toHaveProperty("mediaFileName");
    expect(payload).not.toHaveProperty("mediaFileMimeType");
  });
});