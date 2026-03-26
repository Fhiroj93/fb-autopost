import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PostFlowForm from "@/components/PostFlow/PostFlowForm";

const createMockResponse = () =>
  Promise.resolve({
    ok: true,
  } as Response);

class MockFileReader {
  result: string | ArrayBuffer | null = null;
  onload: null | (() => void) = null;
  onerror: null | (() => void) = null;

  readAsDataURL() {
    this.result = "data:image/png;base64,QUJDREVGRw==";
    this.onload?.();
  }
}

describe("PostFlow payload", () => {
  const originalFetch = global.fetch;
  const originalFileReader = global.FileReader;

  beforeEach(() => {
    vi.useFakeTimers();
    global.fetch = vi.fn(() => createMockResponse()) as typeof fetch;
    global.FileReader = MockFileReader as unknown as typeof FileReader;
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    global.fetch = originalFetch;
    global.FileReader = originalFileReader;
    vi.restoreAllMocks();
  });

  it("manual upload sends accounts array and base64 in mediaUrl only", async () => {
    const { container } = render(<PostFlowForm />);

    fireEvent.click(screen.getByRole("button", { name: /Everyday/i }));
    fireEvent.change(screen.getByPlaceholderText("Post topic"), { target: { value: "Topic" } });
    fireEvent.change(screen.getByPlaceholderText("Post content..."), { target: { value: "This is long enough content." } });
    fireEvent.click(screen.getByRole("button", { name: /Image/i }));

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["fake"], "test.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.click(screen.getByRole("button", { name: /Post Now/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    const fetchBody = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string;
    const payload = JSON.parse(fetchBody);

    expect(payload.accounts).toEqual(["everyday"]);
    expect(payload.mediaUrl).toBe("QUJDREVGRw==");
    expect(payload.mediaFile).toBeUndefined();
    expect(payload.mediaFileName).toBeUndefined();
    expect(payload.mediaFileMimeType).toBeUndefined();
  });

  it("blog upload sends accounts array and base64 in mediaUrl only", async () => {
    const { container } = render(<PostFlowForm />);

    fireEvent.click(screen.getByRole("button", { name: /Blog/i }));
    fireEvent.click(screen.getByRole("button", { name: /Everyday/i }));
    fireEvent.change(screen.getByPlaceholderText("Blog URL"), { target: { value: "https://example.com/blog" } });
    fireEvent.click(screen.getByRole("button", { name: /Image/i }));

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["fake"], "test.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.click(screen.getByRole("button", { name: /Post Now/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    const fetchBody = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string;
    const payload = JSON.parse(fetchBody);

    expect(payload.accounts).toEqual(["everyday"]);
    expect(payload.mediaUrl).toBe("QUJDREVGRw==");
    expect(payload.mediaFile).toBeUndefined();
    expect(payload.mediaFileName).toBeUndefined();
    expect(payload.mediaFileMimeType).toBeUndefined();
  });

  it("youtube url sends accounts array and mediaUrl as provided link", async () => {
    render(<PostFlowForm />);

    fireEvent.click(screen.getByRole("button", { name: /YouTube/i }));
    fireEvent.click(screen.getByRole("button", { name: /Everyday/i }));
    fireEvent.click(screen.getByRole("button", { name: /Image/i }));
    fireEvent.click(screen.getByRole("button", { name: /URL/i }));
    fireEvent.change(screen.getByPlaceholderText("https://example.com/image.jpg"), { target: { value: "https://example.com/pic.jpg" } });

    fireEvent.click(screen.getByRole("button", { name: /Post Now/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    const fetchBody = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string;
    const payload = JSON.parse(fetchBody);

    expect(payload.accounts).toEqual(["everyday"]);
    expect(payload.mediaUrl).toBe("https://example.com/pic.jpg");
    expect(payload.mediaFile).toBeUndefined();
    expect(payload.mediaFileName).toBeUndefined();
    expect(payload.mediaFileMimeType).toBeUndefined();
  });
});