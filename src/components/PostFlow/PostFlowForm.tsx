import { useState, useRef, useCallback, useMemo } from "react";
import { format, addMonths, startOfDay } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import SegmentedControl from "./SegmentedControl";
import ScheduleToggle from "./ScheduleToggle";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const WEBHOOK_URL = "https://n8n.srv971626.hstgr.cloud/webhook/fb_post";

type PostType = "manual" | "blog" | "youtube";
type MediaType = "text_only" | "image_url" | "video_url";
type MediaSource = "url" | "upload";
type BlogMediaType = "text_only" | "image" | "video";
type SocialAccount = "everyday" | "nkr" | "linkedin" | "Demo";

const PAGE_OPTIONS: { label: string; value: SocialAccount }[] = [
  { label: "📘 Everyday", value: "everyday" },
  { label: "⚡ Keto", value: "nkr" },
  { label: "🎯 Demo", value: "Demo" },
];

const LINKEDIN_OPTIONS: { label: string; value: string }[] = [
  { label: "💼 lnkd1", value: "lnkd1" },
  { label: "💼 lnkd2", value: "lnkd2" },
];

const POST_TYPES = [
  { label: "📝 Manual", value: "manual" },
  { label: "🔗 Blog", value: "blog" },
  { label: "🎬 YouTube", value: "youtube" },
];

const MEDIA_TYPES = [
  { label: "📄 Text Only", value: "text_only" },
  { label: "🖼️ Image", value: "image_url" },
  { label: "🎥 Video", value: "video_url" },
];

const BLOG_MEDIA_TYPES = [
  { label: "📄 Text Only", value: "text_only" },
  { label: "🖼️ Image", value: "image" },
];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const ampm = h < 12 ? "AM" : "PM";
  return {
    value: `${String(h).padStart(2, "0")}:${m}`,
    label: `${hour12}:${m} ${ampm}`,
  };
});

const fadeSlide = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.25 },
};

interface Errors {
  [key: string]: string;
}

type BuildWebhookPayloadParams = {
  postType: PostType;
  selectedAccounts: SocialAccount[] | SocialAccount | null | undefined;
  scheduleType: "scheduled" | "now";
  scheduledAt: string | null;
  imageInstructions: string;
  submittedAt: string;
  topic: string;
  content: string;
  mediaType: MediaType;
  mediaSource: MediaSource;
  mediaUrl: string;
  manualExternalLink: string;
  blogUrl: string;
  blogMediaType: BlogMediaType;
  blogMediaSource: MediaSource;
  blogMediaUrl: string;
  blogExternalLink: string;
  youtubeUrl: string;
  summaryFocus: string;
  youtubeMediaType: BlogMediaType;
  youtubeMediaSource: MediaSource;
  youtubeMediaUrl: string;
  externalLink: string;
  uploadedMediaBase64: string;
};

const VALID_SOCIAL_ACCOUNTS: SocialAccount[] = ["everyday", "nkr", "linkedin", "Demo"];

export const ensureAccountsArray = (
  selectedAccounts: SocialAccount[] | SocialAccount | null | undefined
): SocialAccount[] => {
  if (Array.isArray(selectedAccounts)) {
    return selectedAccounts.filter((account): account is SocialAccount =>
      VALID_SOCIAL_ACCOUNTS.includes(account as SocialAccount)
    );
  }

  if (selectedAccounts && VALID_SOCIAL_ACCOUNTS.includes(selectedAccounts as SocialAccount)) {
    return [selectedAccounts as SocialAccount];
  }

  return [];
};

export const buildWebhookPayload = (params: BuildWebhookPayloadParams): Record<string, unknown> => {
  const {
    postType,
    selectedAccounts,
    scheduleType,
    scheduledAt,
    imageInstructions,
    submittedAt,
    topic,
    content,
    mediaType,
    mediaSource,
    mediaUrl,
    manualExternalLink,
    blogUrl,
    blogMediaType,
    blogMediaSource,
    blogMediaUrl,
    blogExternalLink,
    youtubeUrl,
    summaryFocus,
    youtubeMediaType,
    youtubeMediaSource,
    youtubeMediaUrl,
    externalLink,
    uploadedMediaBase64,
  } = params;

  const base = {
    postType,
    accounts: ensureAccountsArray(selectedAccounts),
    scheduleType,
    scheduledAt,
    imageInstructions: imageInstructions.trim(),
    submittedAt,
  };

  if (postType === "manual") {
    const resolvedMediaUrl =
      mediaType === "text_only"
        ? ""
        : mediaSource === "url"
        ? mediaUrl.trim()
        : uploadedMediaBase64;

    return {
      ...base,
      topic: topic.trim(),
      content: content.trim(),
      mediaType,
      mediaUrl: resolvedMediaUrl,
      externalLink: manualExternalLink.trim(),
    };
  }

  if (postType === "blog") {
    const resolvedMediaUrl =
      blogMediaType === "text_only"
        ? ""
        : blogMediaSource === "url"
        ? blogMediaUrl.trim()
        : uploadedMediaBase64;

    const normalizedMediaType: MediaType =
      blogMediaType === "image" ? "image_url" : blogMediaType === "video" ? "video_url" : "text_only";

    return {
      ...base,
      blogUrl: blogUrl.trim(),
      mediaType: normalizedMediaType,
      mediaUrl: resolvedMediaUrl,
      externalLink: blogExternalLink.trim(),
    };
  }

  const resolvedMediaUrl =
    youtubeMediaType === "text_only"
      ? ""
      : youtubeMediaSource === "url"
      ? youtubeMediaUrl.trim()
      : uploadedMediaBase64;

  const normalizedMediaType: MediaType =
    youtubeMediaType === "image" ? "image_url" : youtubeMediaType === "video" ? "video_url" : "text_only";

  return {
    ...base,
    youtubeUrl: youtubeUrl.trim(),
    summaryFocus: summaryFocus.trim(),
    mediaType: normalizedMediaType,
    externalLink: externalLink.trim(),
    mediaUrl: resolvedMediaUrl,
  };
};

const INITIAL_LINK_OPTIONS = [
  { label: "🔗 https://example.com", value: "https://example.com" },
];

const PostFlowForm = () => {
  const [postType, setPostType] = useState<PostType>("manual");
  const [topic, setTopic] = useState("");
  const [content, setContent] = useState("");
  const [mediaType, setMediaType] = useState<MediaType>("text_only");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaSource, setMediaSource] = useState<MediaSource>("upload");
  const [blogMediaSource, setBlogMediaSource] = useState<MediaSource>("upload");
  const [blogMediaUrl, setBlogMediaUrl] = useState("");
  const [blogMediaFile, setBlogMediaFile] = useState<File | null>(null);
  const [blogMediaType, setBlogMediaType] = useState<BlogMediaType>("text_only");
  const [youtubeMediaSource, setYoutubeMediaSource] = useState<MediaSource>("upload");
  const [youtubeMediaUrl, setYoutubeMediaUrl] = useState("");
  const [youtubeMediaFile, setYoutubeMediaFile] = useState<File | null>(null);
  const [youtubeMediaType, setYoutubeMediaType] = useState<BlogMediaType>("text_only");
  const [imageInstructions, setImageInstructions] = useState("");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>();
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [blogUrl, setBlogUrl] = useState("");
  const [youtubeUrl] = useState("");
  const [summaryFocus, setSummaryFocus] = useState("");
  const [externalLink, setExternalLink] = useState("");
  const [manualExternalLink, setManualExternalLink] = useState("");
  const [blogExternalLink, setBlogExternalLink] = useState("");
  const [selectedPage, setSelectedPage] = useState<SocialAccount | "">("");
  const [selectedLinkedin, setSelectedLinkedin] = useState<string>("");
  const [aiToggle, setAiToggle] = useState<boolean>(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [linkOptions, setLinkOptions] = useState(INITIAL_LINK_OPTIONS);
  const [addingNewLink, setAddingNewLink] = useState<"manual" | "blog" | "youtube" | null>(null);
  const [newLinkValue, setNewLinkValue] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorBanner, setErrorBanner] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const formRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => startOfDay(new Date()), []);
  const maxDate = useMemo(() => addMonths(today, 1), [today]);

  const validate = useCallback((): Errors => {
    const e: Errors = {};

    if (postType === "manual") {
      if (!topic.trim()) e.topic = "Post topic is required";
      if (content.trim().length < 10) e.content = "Content must be at least 10 characters";
      if (mediaSource === "url") {
        if (mediaType === "image_url" && !mediaUrl.trim()) e.mediaUrl = "Image URL is required";
        if (mediaType === "video_url" && !mediaUrl.trim()) e.mediaUrl = "Video URL is required";
        if ((mediaType === "image_url" || mediaType === "video_url") && mediaUrl.trim() && !/^https?:\/\//i.test(mediaUrl.trim())) {
          e.mediaUrl = "Must start with http:// or https://";
        }
      } else {
        if ((mediaType === "image_url" || mediaType === "video_url") && !mediaFile) e.mediaFile = "Please upload a file";
      }
    }

    if (postType === "blog") {
      if (!blogUrl.trim()) e.blogUrl = "Blog URL is required";
      else if (!/^https?:\/\//i.test(blogUrl.trim())) e.blogUrl = "Must start with http:// or https://";
    }

    // YouTube no longer requires URL

    if (!selectedPage && !selectedLinkedin) e.accounts = "Select at least one account";
    if (!password.trim()) e.password = "Password is required";

    if ((postType === "manual" || postType === "youtube") && aiToggle === undefined) {
      e.aiToggle = "Please select AI option";
    }

    if (scheduleEnabled) {
      if (!scheduledDate || !scheduledTime) {
        e.schedule = "Please select a date and time";
      } else {
        const dateStr = format(scheduledDate, "yyyy-MM-dd");
        const dt = new Date(`${dateStr}T${scheduledTime}`);
        const minTime = new Date(Date.now() + 30 * 60 * 1000);
        if (dt < minTime) e.schedule = "Must be at least 30 minutes in the future";
      }
    }

    return e;
  }, [postType, topic, content, mediaType, mediaSource, mediaUrl, mediaFile, blogUrl, scheduleEnabled, scheduledDate, scheduledTime, selectedPage, selectedLinkedin, password]);

  const scrollToError = () => {
    const firstErr = formRef.current?.querySelector(".error-msg");
    firstErr?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const resetForm = () => {
    setTopic(""); setContent(""); setMediaType("text_only"); setMediaUrl("");
    setMediaFile(null); setMediaSource("upload"); setImageInstructions("");
    setScheduleEnabled(false);
    setScheduledDate(undefined); setScheduledTime("09:00"); setBlogUrl("");
    setSummaryFocus(""); setExternalLink(""); setManualExternalLink(""); setBlogExternalLink(""); setSelectedPage(""); setSelectedLinkedin("");
    setAiToggle(false);
    setPassword(""); setShowPassword(false);
    setBlogMediaSource("upload"); setBlogMediaUrl(""); setBlogMediaFile(null); setBlogMediaType("text_only");
    setYoutubeMediaSource("upload"); setYoutubeMediaUrl(""); setYoutubeMediaFile(null); setYoutubeMediaType("text_only");
    setErrors({});
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setMediaFile(file);
    if (file) setMediaUrl("");
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Keep full data URI (e.g. data:image/png;base64,iVBOR...)
        resolve(result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleSubmit = async () => {
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setTimeout(scrollToError, 100);
      return;
    }

    setLoading(true);
    setErrorBanner("");

    const scheduledAt = scheduleEnabled && scheduledDate && scheduledTime
      ? `${format(scheduledDate, "yyyy-MM-dd")}T${scheduledTime}:00`
      : null;

    try {
      const uploadFile = postType === "manual" && mediaSource === "upload" && mediaFile
        ? mediaFile
        : postType === "blog" && blogMediaType !== "text_only" && blogMediaSource === "upload" && blogMediaFile
        ? blogMediaFile
        : postType === "youtube" && youtubeMediaType !== "text_only" && youtubeMediaSource === "upload" && youtubeMediaFile
        ? youtubeMediaFile
        : null;

      const uploadedMediaBase64 = uploadFile ? await fileToBase64(uploadFile) : "";

      const selectedAccounts: SocialAccount[] = [
        ...(selectedPage ? [selectedPage as SocialAccount] : []),
        ...(selectedLinkedin ? [selectedLinkedin as SocialAccount] : []),
      ];

      const basePayload = buildWebhookPayload({
        postType,
        selectedAccounts,
        scheduleType: scheduleEnabled ? "scheduled" : "now",
        scheduledAt,
        imageInstructions,
        submittedAt: new Date().toISOString(),
        topic,
        content,
        mediaType,
        mediaSource,
        mediaUrl,
        manualExternalLink,
        blogUrl,
        blogMediaType,
        blogMediaSource,
        blogMediaUrl,
        blogExternalLink,
        youtubeUrl,
        summaryFocus,
        youtubeMediaType,
        youtubeMediaSource,
        youtubeMediaUrl,
        externalLink,
        uploadedMediaBase64,
      });

      const withAi = (postType === "manual" || postType === "youtube")
        ? { ...basePayload, aiGenerated: aiToggle }
        : basePayload;

      const payload = { ...withAi, password: password.trim() };

      const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Request failed");

      let msg = "✅ Post queued successfully!";
      if (scheduleEnabled && scheduledDate && scheduledTime) {
        const dt = new Date(`${format(scheduledDate, "yyyy-MM-dd")}T${scheduledTime}`);
        msg += ` 📅 Scheduled for ${dt.toLocaleDateString("en-US", { month: "long", day: "numeric" })}, ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
      }
      setSuccessMsg(msg);
      setSuccess(true);
      setTimeout(() => { setSuccess(false); resetForm(); }, 3000);
    } catch {
      setErrorBanner("❌ Failed to send. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const fieldCls = (key: string) => `input-field ${errors[key] ? "invalid" : ""}`;

  const renderError = (key: string) =>
    errors[key] ? <p className="text-xs mt-1 error-msg" style={{ color: "hsl(0, 72%, 51%)" }}>{errors[key]}</p> : null;

  const label = (text: string, required = true) => (
    <label className="text-xs font-medium block mb-1.5" style={{ color: "hsl(215, 28%, 75%)" }}>
      {text} {required ? <span style={{ color: "hsl(38, 92%, 50%)" }}>*</span> : <span className="text-muted-foreground">(optional)</span>}
    </label>
  );

  const addNewLink = (section: "manual" | "blog" | "youtube") => {
    const trimmed = newLinkValue.trim();
    if (!trimmed) return;
    if (!linkOptions.find((o) => o.value === trimmed)) {
      setLinkOptions((prev) => [...prev, { label: `🔗 ${trimmed}`, value: trimmed }]);
    }
    if (section === "manual") setManualExternalLink(trimmed);
    else if (section === "blog") setBlogExternalLink(trimmed);
    else setExternalLink(trimmed);
    setNewLinkValue("");
    setAddingNewLink(null);
  };

  const renderExternalLinkDropdown = (
    section: "manual" | "blog" | "youtube",
    value: string,
    setValue: (v: string) => void,
    errorKey: string
  ) => (
    <div>
      {label("External Link", false)}
      {addingNewLink === section ? (
        <div className="flex gap-2">
          <input
            className="input-field flex-1"
            placeholder="https://example.com/new-link"
            value={newLinkValue}
            onChange={(e) => setNewLinkValue(e.target.value)}
            disabled={loading}
            autoFocus
          />
          <button
            type="button"
            onClick={() => addNewLink(section)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary/15 border border-primary text-primary hover:bg-primary/25 transition-all"
            disabled={loading}
          >
            ✓ Add
          </button>
          <button
            type="button"
            onClick={() => { setAddingNewLink(null); setNewLinkValue(""); }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-card border border-border/20 text-muted-foreground hover:border-primary/40 transition-all"
            disabled={loading}
          >
            ✕
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <select
            className={cn("input-field flex-1", errors[errorKey] && "invalid")}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={loading}
          >
            <option value="">No external link</option>
            {linkOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setAddingNewLink(section)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary/15 border border-primary text-primary hover:bg-primary/25 transition-all whitespace-nowrap"
            disabled={loading}
          >
            ＋ New
          </button>
        </div>
      )}
      {renderError(errorKey)}
    </div>
  );

  const charCounter = (val: string, max: number) => (
    <p className="text-xs text-right mt-1" style={{ color: "hsl(220, 14%, 50%)" }}>{val.length} / {max}</p>
  );

  const sectionLabel = (text: string) => (
    <p className="section-label mb-3">{text}</p>
  );

  const renderImageInstructions = () => (
    <div>
      {label("Image Instructions", false)}
      <textarea
        className={fieldCls("imageInstructions")}
        rows={2}
        placeholder="Describe the image style you want..."
        value={imageInstructions}
        onChange={(e) => setImageInstructions(e.target.value)}
        disabled={loading}
      />
      {charCounter(imageInstructions, 500)}
    </div>
  );

  const renderMediaUpload = (
    mediaLabel: "Image" | "Video",
    source: MediaSource,
    setSource: (s: MediaSource) => void,
    url: string,
    setUrl: (v: string) => void,
    file: File | null,
    setFile: (f: File | null) => void,
    errorKeyUrl: string,
    errorKeyFile: string
  ) => (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {(["upload", "url"] as MediaSource[]).map((src) => (
          <button
            key={src}
            type="button"
            disabled={loading}
            onClick={() => { setSource(src); setUrl(""); setFile(null); }}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
              source === src
                ? "bg-primary/15 border-primary text-primary"
                : "bg-card border-border/20 text-muted-foreground hover:border-primary/40"
            )}
          >
            {src === "upload" ? "📁 Upload" : "🔗 URL"}
          </button>
        ))}
      </div>

      {source === "url" ? (
        <>
          {label(`${mediaLabel} URL`, false)}
          <input className={fieldCls(errorKeyUrl)} placeholder={`https://example.com/${mediaLabel.toLowerCase()}.${mediaLabel === "Image" ? "jpg" : "mp4"}`} value={url} onChange={(e) => setUrl(e.target.value)} disabled={loading} />
          {renderError(errorKeyUrl)}
        </>
      ) : (
        <>
          {label(`Upload ${mediaLabel}`, false)}
          <label className="upload-btn cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all" style={{ background: "hsla(38, 92%, 50%, 0.1)", color: "hsl(38, 92%, 50%)", border: "1px solid hsla(38, 92%, 50%, 0.3)" }}>
            📁 Choose {mediaLabel}
            <input type="file" accept={mediaLabel === "Image" ? "image/*" : "video/*"} className="hidden" onChange={(e) => { const f = e.target.files?.[0] || null; setFile(f); if (f) setUrl(""); }} disabled={loading} />
          </label>
          {file && <span className="text-xs text-muted-foreground truncate max-w-[200px]">{file.name}</span>}
          {renderError(errorKeyFile)}
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative">
      <div className="animated-bg fixed inset-0 z-0" />

      <div className="w-full max-w-2xl relative z-10">
        {/* Header */}
        <div className="flex items-center justify-center mb-10">
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
            Post<span className="text-primary">Flow</span>
            <span className="inline-block w-2.5 h-2.5 rounded-full ml-1.5 align-super bg-primary" />
          </h1>
        </div>

        {/* Main Card */}
        <div className="glass-card rounded-2xl p-6 sm:p-8" ref={formRef}>
          <AnimatePresence mode="wait">
            {success ? (
              <motion.div key="success" {...fadeSlide} className="text-center py-16">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className="w-20 h-20 rounded-full mx-auto mb-6 flex items-center justify-center text-4xl"
                  style={{ background: "hsla(142, 71%, 45%, 0.15)" }}
                >
                  ✅
                </motion.div>
                <p className="text-lg font-medium text-foreground">{successMsg}</p>
              </motion.div>
            ) : (
              <motion.div key="form" {...fadeSlide}>
                {errorBanner && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl px-4 py-3 mb-6 text-sm font-medium"
                    style={{ background: "hsla(0, 72%, 51%, 0.1)", color: "hsl(0, 72%, 60%)", border: "1px solid hsla(0, 72%, 51%, 0.3)" }}
                  >
                    {errorBanner}
                  </motion.div>
                )}

                {/* Type Selector */}
                <div className="mb-8">
                  {sectionLabel("Post Type")}
                  <SegmentedControl options={POST_TYPES} value={postType} onChange={(v) => setPostType(v as PostType)} disabled={loading} />
                </div>

                {/* Social Accounts */}
                <div className="mb-8">
                  {sectionLabel("Post To")}
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1">
                      {label("Page")}
                      <select
                        className={cn("input-field w-full", errors.accounts && !selectedPage && "invalid")}
                        value={selectedPage}
                        onChange={(e) => setSelectedPage(e.target.value as SocialAccount | "")}
                        disabled={loading}
                      >
                        <option value="">Select page...</option>
                        {PAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex-1">
                      {label("LinkedIn", false)}
                      <select
                        className="input-field w-full"
                        value={selectedLinkedin}
                        onChange={(e) => setSelectedLinkedin(e.target.value)}
                        disabled={loading}
                      >
                        <option value="">Select LinkedIn...</option>
                        {LINKEDIN_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {renderError("accounts")}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div key={postType} {...fadeSlide} className="flex flex-col gap-6">
                    {/* === MANUAL POST === */}
                    {postType === "manual" && (
                      <>
                        <div>
                          {sectionLabel("Content")}
                          <div className="flex flex-col gap-4">
                            <div>
                              {label("Post Topic")}
                              <input className={fieldCls("topic")} placeholder="Post topic" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={loading} />
                              {renderError("topic")}
                            </div>
                            <div>
                              {label("Post Content")}
                              <textarea className={fieldCls("content")} rows={4} placeholder="Post content..." value={content} onChange={(e) => setContent(e.target.value)} disabled={loading} />
                              {charCounter(content, 2200)}
                              {renderError("content")}
                            </div>
                          </div>
                        </div>

                        <div>
                          {sectionLabel("Media")}
                          <SegmentedControl options={MEDIA_TYPES} value={mediaType} onChange={(v) => setMediaType(v as MediaType)} disabled={loading} />
                          <AnimatePresence mode="wait">
                            {(mediaType === "image_url" || mediaType === "video_url") && (
                              <motion.div key={mediaType} {...fadeSlide} className="mt-4 flex flex-col gap-3">
                                {/* Source toggle */}
                                <div className="flex gap-2">
                                  {(["upload", "url"] as MediaSource[]).map((src) => (
                                    <button
                                      key={src}
                                      type="button"
                                      disabled={loading}
                                      onClick={() => { setMediaSource(src); setMediaUrl(""); setMediaFile(null); }}
                                      className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                                        mediaSource === src
                                          ? "bg-primary/15 border-primary text-primary"
                                          : "bg-card border-border/20 text-muted-foreground hover:border-primary/40"
                                      )}
                                    >
                                      {src === "upload" ? "📁 Upload" : "🔗 URL"}
                                    </button>
                                  ))}
                                </div>

                                {mediaSource === "url" ? (
                                  <>
                                    {label(mediaType === "image_url" ? "Image URL" : "Video URL")}
                                    <input className={fieldCls("mediaUrl")} placeholder={mediaType === "image_url" ? "Image URL" : "Video URL"} value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} disabled={loading} />
                                    {renderError("mediaUrl")}
                                  </>
                                ) : (
                                  <>
                                    {label(mediaType === "image_url" ? "Upload Image" : "Upload Video")}
                                    <label className="upload-btn cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all" style={{ background: "hsla(38, 92%, 50%, 0.1)", color: "hsl(38, 92%, 50%)", border: "1px solid hsla(38, 92%, 50%, 0.3)" }}>
                                      📁 Choose {mediaType === "image_url" ? "Image" : "Video"}
                                      <input type="file" accept={mediaType === "image_url" ? "image/*" : "video/*"} className="hidden" onChange={handleFileChange} disabled={loading} />
                                    </label>
                                    {mediaFile && <span className="text-xs text-muted-foreground truncate max-w-[200px]">{mediaFile.name}</span>}
                                    {renderError("mediaFile")}
                                  </>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {mediaType === "text_only" && (
                          <div>
                            {sectionLabel("Image Generation")}
                            {renderImageInstructions()}
                          </div>
                        )}
                        <div>
                          {sectionLabel("External Link")}
                          <div>
                            {label("External Link", false)}
                            <input className={fieldCls("manualExternalLink")} placeholder="External link" value={manualExternalLink} onChange={(e) => setManualExternalLink(e.target.value)} disabled={loading} />
                          </div>
                        </div>

                        <div>
                          {sectionLabel("AI Content")}
                          <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: "hsla(222, 30%, 14%, 0.6)", borderColor: "hsla(220, 14%, 30%, 0.4)" }}>
                            <div>
                              <p className="text-sm font-medium text-foreground">🤖 AI Generated</p>
                              <p className="text-xs text-muted-foreground">Let AI create or enhance your content</p>
                            </div>
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => setAiToggle(!aiToggle)}
                              className={cn(
                                "relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200",
                                aiToggle ? "bg-primary" : "bg-input"
                              )}
                            >
                              <span
                                className={cn(
                                  "pointer-events-none block h-6 w-6 rounded-full bg-background shadow-lg transition-transform duration-200",
                                  aiToggle ? "translate-x-5" : "translate-x-0"
                                )}
                              />
                            </button>
                          </div>
                        </div>
                      </>
                    )}

                    {/* === BLOG POST === */}
                    {postType === "blog" && (
                      <>
                        <div>
                          {sectionLabel("Blog Details")}
                          <div className="flex flex-col gap-4">
                            <div>
                              {label("Blog Post URL")}
                              <input className={fieldCls("blogUrl")} placeholder="Blog URL" value={blogUrl} onChange={(e) => setBlogUrl(e.target.value)} disabled={loading} />
                              <p className="text-xs mt-1.5 text-muted-foreground">🔍 We'll extract the content automatically</p>
                              {renderError("blogUrl")}
                            </div>
                          </div>
                        </div>

                        <div>
                          {sectionLabel("Media")}
                          <SegmentedControl options={BLOG_MEDIA_TYPES} value={blogMediaType} onChange={(v) => setBlogMediaType(v as BlogMediaType)} disabled={loading} />
                          <AnimatePresence mode="wait">
                            {blogMediaType !== "text_only" && (
                              <motion.div key={blogMediaType} {...fadeSlide} className="mt-4">
                                {renderMediaUpload(
                                  blogMediaType === "image" ? "Image" : "Video",
                                  blogMediaSource, setBlogMediaSource, blogMediaUrl, setBlogMediaUrl, blogMediaFile, setBlogMediaFile, "blogMediaUrl", "blogMediaFile"
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {blogMediaType === "text_only" && (
                          <div>
                            {sectionLabel("Image Generation")}
                            {renderImageInstructions()}
                          </div>
                        )}

                        <div>
                          {sectionLabel("External Link")}
                          <div>
                            {label("External Link", false)}
                            <input className={fieldCls("blogExternalLink")} placeholder="External link" value={blogExternalLink} onChange={(e) => setBlogExternalLink(e.target.value)} disabled={loading} />
                          </div>
                        </div>
                      </>
                    )}

                    {/* === YOUTUBE SUMMARY === */}
                    {postType === "youtube" && (
                      <>
                        <div>
                          {sectionLabel("YouTube Summary")}
                          <div>
                            {label("Summary / Focus", false)}
                            <textarea className={fieldCls("summaryFocus")} rows={3} placeholder="What should the summary focus on..." value={summaryFocus} onChange={(e) => setSummaryFocus(e.target.value)} disabled={loading} />
                            {charCounter(summaryFocus, 1000)}
                          </div>
                        </div>

                        <div>
                          {sectionLabel("Media")}
                          <SegmentedControl options={BLOG_MEDIA_TYPES} value={youtubeMediaType} onChange={(v) => setYoutubeMediaType(v as BlogMediaType)} disabled={loading} />
                          <AnimatePresence mode="wait">
                            {youtubeMediaType !== "text_only" && (
                              <motion.div key={youtubeMediaType} {...fadeSlide} className="mt-4">
                                {renderMediaUpload(
                                  youtubeMediaType === "image" ? "Image" : "Video",
                                  youtubeMediaSource, setYoutubeMediaSource, youtubeMediaUrl, setYoutubeMediaUrl, youtubeMediaFile, setYoutubeMediaFile, "youtubeMediaUrl", "youtubeMediaFile"
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {youtubeMediaType === "text_only" && (
                          <div>
                            {sectionLabel("Image Generation")}
                            {renderImageInstructions()}
                          </div>
                        )}

                        <div>
                          {sectionLabel("External Link")}
                          <div>
                            {label("External Link", false)}
                            <input className={fieldCls("externalLink")} placeholder="External link" value={externalLink} onChange={(e) => setExternalLink(e.target.value)} disabled={loading} />
                          </div>
                        </div>

                        <div>
                          {sectionLabel("AI Content")}
                          <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: "hsla(222, 30%, 14%, 0.6)", borderColor: "hsla(220, 14%, 30%, 0.4)" }}>
                            <div>
                              <p className="text-sm font-medium text-foreground">🤖 AI Generated</p>
                              <p className="text-xs text-muted-foreground">Let AI create or enhance your content</p>
                            </div>
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => setAiToggle(!aiToggle)}
                              className={cn(
                                "relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200",
                                aiToggle ? "bg-primary" : "bg-input"
                              )}
                            >
                              <span
                                className={cn(
                                  "pointer-events-none block h-6 w-6 rounded-full bg-background shadow-lg transition-transform duration-200",
                                  aiToggle ? "translate-x-5" : "translate-x-0"
                                )}
                              />
                            </button>
                          </div>
                        </div>
                      </>
                    )}

                    {/* === SCHEDULING === */}
                    <div>
                      {sectionLabel("Scheduling")}
                      <ScheduleToggle enabled={scheduleEnabled} onChange={setScheduleEnabled} disabled={loading} />
                      <AnimatePresence>
                        {scheduleEnabled && (
                          <motion.div {...fadeSlide} className="mt-4 flex gap-3">
                            <div className="flex-1">
                              {label("Date")}
                              <Popover>
                                <PopoverTrigger asChild>
                                  <button
                                    type="button"
                                    className={cn(
                                      "input-field flex items-center gap-2 text-left w-full",
                                      !scheduledDate && "text-muted-foreground",
                                      errors.schedule && "invalid"
                                    )}
                                    disabled={loading}
                                  >
                                    <CalendarIcon className="h-4 w-4 opacity-60" />
                                    {scheduledDate ? format(scheduledDate, "MMM d, yyyy") : "Pick a date"}
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0 bg-card border-border/20" align="start">
                                  <Calendar
                                    mode="single"
                                    selected={scheduledDate}
                                    onSelect={setScheduledDate}
                                    disabled={(date) => date < today || date > maxDate}
                                    initialFocus
                                    className={cn("p-3 pointer-events-auto")}
                                  />
                                </PopoverContent>
                              </Popover>
                            </div>
                            <div className="flex-1">
                              {label("Time")}
                              <select
                                className={cn("input-field w-full", errors.schedule && "invalid")}
                                value={scheduledTime}
                                onChange={(e) => setScheduledTime(e.target.value)}
                                disabled={loading}
                              >
                                {TIME_OPTIONS.map((t) => (
                                  <option key={t.value} value={t.value}>{t.label}</option>
                                ))}
                              </select>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {renderError("schedule")}
                    </div>

                    {/* === PASSWORD === */}
                    <div>
                      {sectionLabel("Authentication")}
                      <div>
                        {label("Password")}
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            className={fieldCls("password")}
                            placeholder="Enter password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={loading}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showPassword ? "🙈 Hide" : "👁️ Show"}
                          </button>
                        </div>
                        {renderError("password")}
                      </div>
                    </div>

                    {/* === SUBMIT === */}
                    <div className="pt-2">
                      <motion.button
                        type="button"
                        className="btn-gold"
                        onClick={handleSubmit}
                        disabled={loading}
                        whileHover={loading ? {} : { scale: 1.02, boxShadow: "0 10px 20px -5px hsla(38, 92%, 50%, 0.3)" }}
                        whileTap={loading ? {} : { scale: 0.98 }}
                      >
                        <AnimatePresence mode="wait">
                          {loading ? (
                            <motion.span key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center justify-center gap-2">
                              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                              Sending...
                            </motion.span>
                          ) : (
                            <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              {scheduleEnabled ? "📅 Schedule Post" : "🚀 Post Now"}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default PostFlowForm;
