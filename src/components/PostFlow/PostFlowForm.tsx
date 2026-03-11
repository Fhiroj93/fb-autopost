import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import SegmentedControl from "./SegmentedControl";
import ScheduleToggle from "./ScheduleToggle";

const WEBHOOK_URL = "https://n8n.srv971626.hstgr.cloud/webhook/fb_post";

type PostType = "manual" | "blog" | "youtube";
type MediaType = "text_only" | "image_url" | "video_url";
type ImageStyle = "auto" | "sports_action" | "news_graphic" | "infographic" | "cinematic" | "minimal";

const IMAGE_STYLES: { label: string; value: ImageStyle }[] = [
  { label: "Auto (AI decides)", value: "auto" },
  { label: "Sports Action Shot", value: "sports_action" },
  { label: "News Graphic", value: "news_graphic" },
  { label: "Infographic Style", value: "infographic" },
  { label: "Cinematic Dramatic", value: "cinematic" },
  { label: "Minimal Clean", value: "minimal" },
];

const POST_TYPES = [
  { label: "📝 Manual Post", value: "manual" },
  { label: "🔗 Blog Post", value: "blog" },
  { label: "🎬 YouTube Summary", value: "youtube" },
];

const MEDIA_TYPES = [
  { label: "📄 Text Only", value: "text_only" },
  { label: "🖼️ Image URL", value: "image_url" },
  { label: "🎥 Video URL", value: "video_url" },
];

const fadeSlide = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.25 },
};

interface Errors {
  [key: string]: string;
}

const PostFlowForm = () => {
  const [postType, setPostType] = useState<PostType>("manual");
  const [topic, setTopic] = useState("");
  const [content, setContent] = useState("");
  const [mediaType, setMediaType] = useState<MediaType>("text_only");
  const [mediaUrl, setMediaUrl] = useState("");
  const [imageStyle, setImageStyle] = useState<ImageStyle>("auto");
  const [callToAction, setCta] = useState("");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [blogUrl, setBlogUrl] = useState("");
  const [customCaption, setCustomCaption] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [summaryFocus, setSummaryFocus] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorBanner, setErrorBanner] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const formRef = useRef<HTMLDivElement>(null);

  const validate = useCallback((): Errors => {
    const e: Errors = {};

    if (postType === "manual") {
      if (!topic.trim()) e.topic = "Post topic is required";
      if (content.trim().length < 10) e.content = "Content must be at least 10 characters";
      if (mediaType === "image_url" && !mediaUrl.trim()) e.mediaUrl = "Image URL is required";
      if (mediaType === "video_url" && !mediaUrl.trim()) e.mediaUrl = "Video URL is required";
      if ((mediaType === "image_url" || mediaType === "video_url") && mediaUrl.trim() && !/^https?:\/\//i.test(mediaUrl.trim())) {
        e.mediaUrl = "Must start with http:// or https://";
      }
    }

    if (postType === "blog") {
      if (!blogUrl.trim()) e.blogUrl = "Blog URL is required";
      else if (!/^https?:\/\//i.test(blogUrl.trim())) e.blogUrl = "Must start with http:// or https://";
    }

    if (postType === "youtube") {
      if (!youtubeUrl.trim()) e.youtubeUrl = "YouTube URL is required";
      else if (!/^https?:\/\//i.test(youtubeUrl.trim())) e.youtubeUrl = "Must start with http:// or https://";
      else if (!/youtube\.com|youtu\.be/i.test(youtubeUrl.trim())) e.youtubeUrl = "Must be a valid YouTube URL";
    }

    if (scheduleEnabled) {
      if (!scheduledDate || !scheduledTime) {
        e.schedule = "Please select a date and time";
      } else {
        const dt = new Date(`${scheduledDate}T${scheduledTime}`);
        const minTime = new Date(Date.now() + 30 * 60 * 1000);
        if (dt < minTime) e.schedule = "Must be at least 30 minutes in the future";
      }
    }

    return e;
  }, [postType, topic, content, mediaType, mediaUrl, blogUrl, youtubeUrl, scheduleEnabled, scheduledDate, scheduledTime]);

  const scrollToError = () => {
    const firstErr = formRef.current?.querySelector(".error-msg");
    firstErr?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const resetForm = () => {
    setTopic(""); setContent(""); setMediaType("text_only"); setMediaUrl("");
    setImageStyle("auto"); setCta(""); setScheduleEnabled(false);
    setScheduledDate(""); setScheduledTime(""); setBlogUrl("");
    setCustomCaption(""); setYoutubeUrl(""); setSummaryFocus("");
    setErrors({});
  };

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
      ? `${scheduledDate}T${scheduledTime}:00`
      : null;

    const base = {
      postType,
      scheduleType: scheduleEnabled ? "scheduled" : "now",
      scheduledAt,
      imageStyle,
      callToAction: callToAction.trim(),
      submittedAt: new Date().toISOString(),
    };

    let payload: Record<string, unknown> = base;

    if (postType === "manual") {
      payload = { ...base, topic: topic.trim(), content: content.trim(), mediaType, mediaUrl: mediaUrl.trim() };
    } else if (postType === "blog") {
      payload = { ...base, blogUrl: blogUrl.trim(), customCaption: customCaption.trim() };
    } else {
      payload = { ...base, youtubeUrl: youtubeUrl.trim(), summaryFocus: summaryFocus.trim() };
    }

    try {
      const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Request failed");

      let msg = "✅ Post queued successfully!";
      if (scheduleEnabled && scheduledDate && scheduledTime) {
        const dt = new Date(`${scheduledDate}T${scheduledTime}`);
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

  const charCounter = (val: string, max: number) => (
    <p className="text-xs text-right mt-1" style={{ color: "hsl(220, 14%, 50%)" }}>{val.length} / {max}</p>
  );

  const sectionLabel = (text: string) => (
    <p className="section-label mb-3">{text}</p>
  );

  const showImageStyle = postType !== "manual" || mediaType === "text_only" || mediaType === "image_url";

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative">
      <div className="animated-bg fixed inset-0 z-0" />

      <div className="w-full max-w-2xl relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Post<span style={{ color: "hsl(38, 92%, 50%)" }}>Flow</span>
            <span className="inline-block w-2 h-2 rounded-full ml-1 align-super" style={{ background: "hsl(38, 92%, 50%)" }} />
          </h1>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium" style={{ background: "hsla(142, 71%, 45%, 0.1)", color: "hsl(142, 71%, 45%)" }}>
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: "hsl(142, 71%, 45%)" }} />
            Connected to n8n ✓
          </div>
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
                  className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center text-3xl"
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
                    className="rounded-lg px-4 py-3 mb-6 text-sm font-medium"
                    style={{ background: "hsla(0, 72%, 51%, 0.1)", color: "hsl(0, 72%, 60%)", border: "1px solid hsla(0, 72%, 51%, 0.3)" }}
                  >
                    {errorBanner}
                  </motion.div>
                )}

                {/* Type Selector */}
                <div className="mb-6">
                  {sectionLabel("Post Type")}
                  <SegmentedControl options={POST_TYPES} value={postType} onChange={(v) => setPostType(v as PostType)} disabled={loading} />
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
                              <input className={fieldCls("topic")} placeholder="What's this post about?" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={loading} />
                              {renderError("topic")}
                            </div>
                            <div>
                              {label("Post Content")}
                              <textarea className={fieldCls("content")} rows={4} placeholder="Write your content here..." value={content} onChange={(e) => setContent(e.target.value)} disabled={loading} />
                              {charCounter(content, 2200)}
                              {renderError("content")}
                            </div>
                          </div>
                        </div>

                        <div>
                          {sectionLabel("Media")}
                          <SegmentedControl options={MEDIA_TYPES} value={mediaType} onChange={(v) => setMediaType(v as MediaType)} disabled={loading} />
                          <AnimatePresence mode="wait">
                            {mediaType === "image_url" && (
                              <motion.div key="img" {...fadeSlide} className="mt-4">
                                {label("Image URL")}
                                <input className={fieldCls("mediaUrl")} placeholder="https://example.com/image.jpg" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} disabled={loading} />
                                {renderError("mediaUrl")}
                              </motion.div>
                            )}
                            {mediaType === "video_url" && (
                              <motion.div key="vid" {...fadeSlide} className="mt-4">
                                {label("Video URL")}
                                <input className={fieldCls("mediaUrl")} placeholder="https://example.com/video.mp4" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} disabled={loading} />
                                {renderError("mediaUrl")}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </>
                    )}

                    {/* === BLOG POST === */}
                    {postType === "blog" && (
                      <div>
                        {sectionLabel("Blog Details")}
                        <div className="flex flex-col gap-4">
                          <div>
                            {label("Blog Post URL")}
                            <input className={fieldCls("blogUrl")} placeholder="Paste the full blog URL..." value={blogUrl} onChange={(e) => setBlogUrl(e.target.value)} disabled={loading} />
                            <p className="text-xs mt-1.5" style={{ color: "hsl(220, 14%, 50%)" }}>🔍 We'll extract the content automatically</p>
                            {renderError("blogUrl")}
                          </div>
                          <div>
                            {label("Custom Caption Override", false)}
                            <textarea className={fieldCls("customCaption")} rows={3} placeholder="Leave blank to auto-generate from article" value={customCaption} onChange={(e) => setCustomCaption(e.target.value)} disabled={loading} />
                            {charCounter(customCaption, 2200)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* === YOUTUBE SUMMARY === */}
                    {postType === "youtube" && (
                      <div>
                        {sectionLabel("YouTube Details")}
                        <div className="flex flex-col gap-4">
                          <div>
                            {label("YouTube URL")}
                            <input className={fieldCls("youtubeUrl")} placeholder="Paste YouTube video link..." value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} disabled={loading} />
                            <p className="text-xs mt-1.5" style={{ color: "hsl(220, 14%, 50%)" }}>🎬 We'll fetch the transcript and summarize automatically</p>
                            {renderError("youtubeUrl")}
                          </div>
                          <div>
                            {label("Summary Focus", false)}
                            <textarea className={fieldCls("summaryFocus")} rows={2} placeholder="Any specific angle or key points to highlight?" value={summaryFocus} onChange={(e) => setSummaryFocus(e.target.value)} disabled={loading} />
                            {charCounter(summaryFocus, 500)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Shared fields */}
                    {showImageStyle && (
                      <div>
                        {sectionLabel("Image Style")}
                        {label("Image Style")}
                        <select
                          className={fieldCls("imageStyle")}
                          value={imageStyle}
                          onChange={(e) => setImageStyle(e.target.value as ImageStyle)}
                          disabled={loading}
                          style={{ cursor: "pointer" }}
                        >
                          {IMAGE_STYLES.map((s) => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      {sectionLabel("Engagement")}
                      {label("Call to Action", false)}
                      <input className={fieldCls("cta")} placeholder="e.g. Visit our website, Learn more..." value={callToAction} onChange={(e) => setCta(e.target.value)} disabled={loading} />
                    </div>

                    <div>
                      {sectionLabel("Scheduling")}
                      <ScheduleToggle enabled={scheduleEnabled} onChange={setScheduleEnabled} disabled={loading} />
                      <AnimatePresence>
                        {scheduleEnabled && (
                          <motion.div {...fadeSlide} className="mt-4 flex gap-3">
                            <div className="flex-1">
                              {label("Date")}
                              <input type="date" className={fieldCls("schedule")} value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} disabled={loading} />
                            </div>
                            <div className="flex-1">
                              {label("Time")}
                              <input type="time" className={fieldCls("schedule")} value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} disabled={loading} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {renderError("schedule")}
                    </div>

                    <div className="pt-2">
                      <p className="text-xs mb-4" style={{ color: "hsl(220, 14%, 50%)" }}>
                        📘 Facebook Page: <span className="text-foreground font-medium">Connected Page</span> (read-only)
                      </p>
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
                              Sending to n8n...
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
