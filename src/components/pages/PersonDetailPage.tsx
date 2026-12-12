import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { wahApi } from '../../services/api';
import { LocalPerson } from '../../types';
import { getOptimizedVideoPoster, getOptimizedVideoUrl } from '../../utils/cloudinaryMedia';
import { getYouTubeVideoId } from '../../utils/youtube';
import { PersonEditorModal } from './PersonEditorModal';
import { PageNavigationBar } from '../layout/PageNavigationBar';
import { updatePageSEO, generatePersonSchema } from '../../utils/seo';
import {
  MapPin,
  ArrowLeft,
  Share2,
  Sparkles,
  Scroll,
  Film,
  Pencil,
} from 'lucide-react';

const PersonVideoArchive: React.FC<{ person: LocalPerson }> = ({ person }) => {
  const videos = useMemo(
    () => Array.from(new Set([
      ...(person.videoUrl ? [person.videoUrl] : []),
      ...(person.videos || [])
    ].filter(Boolean))),
    [person.videoUrl, person.videos]
  );
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [youtubeTitles, setYoutubeTitles] = useState<Record<string, string>>({});
  const [failedYoutubeTitles, setFailedYoutubeTitles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!selectedVideo || !videos.includes(selectedVideo)) {
      setSelectedVideo(videos[0] || null);
    }
  }, [selectedVideo, videos]);

  useEffect(() => {
    const controller = new AbortController();
    const youtubeVideos = videos.filter((videoUrl) => Boolean(getYouTubeVideoId(videoUrl)));

    setYoutubeTitles({});
    setFailedYoutubeTitles({});

    const loadYoutubeTitles = async () => {
      const results = await Promise.all(youtubeVideos.map(async (videoUrl) => {
        try {
          const query = new URLSearchParams({ url: videoUrl, format: 'json' });
          const response = await fetch(`https://www.youtube.com/oembed?${query}`, {
            signal: controller.signal
          });
          if (!response.ok) throw new Error(`YouTube title request failed (${response.status})`);

          const metadata: unknown = await response.json();
          if (
            typeof metadata !== 'object' ||
            metadata === null ||
            !('title' in metadata) ||
            typeof metadata.title !== 'string' ||
            !metadata.title.trim()
          ) {
            throw new Error('YouTube returned no video title');
          }

          return { videoUrl, title: metadata.title.trim() };
        } catch (error) {
          if (controller.signal.aborted) return null;
          console.warn('Could not load YouTube video title:', error);
          return { videoUrl, title: null };
        }
      }));

      if (controller.signal.aborted) return;

      const titles: Record<string, string> = {};
      const failures: Record<string, boolean> = {};
      results.forEach((result) => {
        if (!result) return;
        if (result.title) titles[result.videoUrl] = result.title;
        else failures[result.videoUrl] = true;
      });
      setYoutubeTitles(titles);
      setFailedYoutubeTitles(failures);
    };

    void loadYoutubeTitles();
    return () => controller.abort();
  }, [videos]);

  if (videos.length === 0) return null;

  const selectedYouTubeVideoId = selectedVideo ? getYouTubeVideoId(selectedVideo) : null;

  return (
    <section className="relative border-t border-stone-200 py-16 transition-colors duration-500 dark:border-white/[0.06] sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1200px] min-w-0 px-4 sm:px-8 lg:px-12">
        <div className="mb-10">
          <div className="mb-2 text-[10px] font-black uppercase tracking-[0.4em] text-amber-700 dark:text-amber-500">
            VIDEO ARCHIVE
          </div>
          <h2 className="break-words text-[clamp(1.7rem,6vw,3rem)] font-black text-stone-900 dark:text-white">
            فيديوهات عن {person.name}
          </h2>
        </div>

        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] lg:gap-8">
          <div className="w-full min-w-0">
            <div className="aspect-video w-full min-w-0 overflow-hidden rounded-2xl border border-stone-300 bg-black shadow-xl dark:border-white/10 sm:rounded-3xl">
              {selectedVideo && selectedYouTubeVideoId ? (
                <iframe
                  key={selectedVideo}
                  src={`https://www.youtube-nocookie.com/embed/${selectedYouTubeVideoId}`}
                  title={`فيديو عن ${person.name}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="h-full w-full border-0"
                />
              ) : selectedVideo ? (
                <video
                  key={selectedVideo}
                  src={getOptimizedVideoUrl(selectedVideo, { maxDimension: 1080 })}
                  controls
                  playsInline
                  preload="metadata"
                  poster={getOptimizedVideoPoster(selectedVideo, undefined, 800)}
                  onError={(event) => {
                    if (event.currentTarget.src !== selectedVideo) {
                      event.currentTarget.src = selectedVideo;
                      event.currentTarget.load();
                    }
                  }}
                  className="h-full w-full object-contain"
                />
              ) : null}
            </div>
            
          </div>

          <div className="w-full min-w-0 space-y-3">
            <h3 className="px-1 text-sm font-bold text-amber-800 dark:text-amber-400">
              المقاطع المتاحة ({videos.length})
            </h3>
            {videos.map((videoUrl, index) => {
              const isSelected = videoUrl === selectedVideo;
              const isYouTube = Boolean(getYouTubeVideoId(videoUrl));
              const videoTitle = isYouTube
                ? youtubeTitles[videoUrl] || (failedYoutubeTitles[videoUrl] ? 'تعذر تحميل اسم الفيديو' : 'جارٍ تحميل اسم الفيديو...')
                : `فيديو مرفوع #${index + 1}`;

              return (
                <button
                  key={`${videoUrl}-${index}`}
                  type="button"
                  onClick={() => setSelectedVideo(videoUrl)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-right transition ${
                    isSelected
                      ? 'border-amber-600 bg-amber-600/10 dark:border-amber-400/50 dark:bg-amber-400/10'
                      : 'border-stone-200 bg-white/70 hover:border-amber-500/40 dark:border-white/10 dark:bg-white/[0.03]'
                  }`}
                >
                  <Film size={18} className="shrink-0 text-amber-700 dark:text-amber-400" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-stone-800 dark:text-white">
                      {videoTitle}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-white/50">
                      انقر للتشغيل
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export const PersonDetailPage: React.FC = () => {
  const {
    selectedPersonSlug,
    navigateToGovernorate,
    navigateToCraft,
    navigateToPerson,
    setActivePage,
    addToast,
    currentRole,
    currentUser
  } = useApp();

  const [person, setPerson] = useState<LocalPerson | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditingPerson, setIsEditingPerson] = useState(false);
  const [isSavingPerson, setIsSavingPerson] = useState(false);
  const isAdmin = currentRole === 'admin' || currentUser?.role === 'admin';

  const slug =
    selectedPersonSlug ||
    (typeof window !== 'undefined' && window.location.pathname.startsWith('/people/')
      ? decodeURIComponent(window.location.pathname.split('/')[2] || '')
      : null) ||
    'yahya-taher-abdullah-luxor';

  useEffect(() => {
    const fetchPerson = async () => {
      setIsLoading(true);
      try {
        const data = await wahApi.getPersonBySlug(slug);
        if (data) {
          setPerson(data);
        }
      } catch (err) {
        console.warn('Could not load person details:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPerson();
  }, [slug]);

  useEffect(() => {
    if (!person?.name) return;
    const canonicalPath = `/people/${encodeURIComponent(person.slug || slug)}`;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://waaaaah.vercel.app';
    updatePageSEO({
      title: person.titleOrRole ? `${person.name} — ${person.titleOrRole}` : person.name,
      description:
        person.bio ||
        person.biography ||
        `سيرة ومسيرة ${person.name} ضمن أعلام وشخصيات صعيد مصر على منصة وه.`,
      image: person.photoUrl || person.avatarUrl || person.imageUrl,
      canonicalPath,
      type: 'article',
      schema: generatePersonSchema({
        name: person.name,
        description: person.bio || person.biography,
        image: person.photoUrl || person.avatarUrl || person.imageUrl,
        jobTitle: person.titleOrRole,
        governorate: person.governorateName,
        url: `${origin}${canonicalPath}`
      })
    });
  }, [person, slug]);

  const handleShare = () => {
    const url = `${window.location.origin}/people/${encodeURIComponent(slug)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      addToast('تم نسخ الرابط', 'تم نسخ رابط ملف شيخ الصنعة بنجاح', 'success');
    }
  };

  const savePersonChanges = async (updates: Partial<LocalPerson>): Promise<boolean> => {
    if (!person || !isAdmin) return false;

    setIsSavingPerson(true);
    try {
      const savedPerson = await wahApi.updatePerson(person.id, updates, {
        id: currentUser?.id,
        role: 'admin'
      });
      setPerson(savedPerson);
      setIsEditingPerson(false);
      if (savedPerson.slug && savedPerson.slug !== slug) {
        navigateToPerson(savedPerson.slug);
      }
      addToast('تم حفظ التعديلات', 'تم تحديث بيانات الشخصية بنجاح', 'success');
      return true;
    } catch (error) {
      addToast(
        'فشل تعديل بيانات الشخصية',
        error instanceof Error ? error.message : 'تعذر حفظ التعديلات، حاول مرة أخرى',
        'error'
      );
      return false;
    } finally {
      setIsSavingPerson(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FFF9EE] dark:bg-[#1B1009] text-stone-900 dark:text-white flex items-center justify-center p-6 relative overflow-hidden transition-colors duration-500 font-cairo">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent" />
        <div className="relative text-center z-10 space-y-4">
          <div className="w-16 h-16 border-2 border-amber-600/30 border-t-amber-600 dark:border-t-amber-500 rounded-full animate-spin mx-auto" />
          <p className="text-xs font-black tracking-[0.4em] uppercase text-amber-700 dark:text-amber-500/80">
            Archiving History / جاري فتح الأرشيف
          </p>
        </div>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="min-h-screen bg-[#FFF9EE] dark:bg-[#1B1009] text-stone-900 dark:text-white flex items-center justify-center p-6 text-center transition-colors duration-500 font-cairo">
        <div className="max-w-md">
          <h2 className="text-3xl font-main font-black mb-3 text-stone-800 dark:text-amber-100">سيرة لم تكتمل</h2>
          <p className="text-xs text-stone-500 dark:text-white/50 mb-8 font-light">تعذّر الوصول إلى ملف الشخصية في سجلات التراث الصعيدي</p>
          <button
            onClick={() => setActivePage('people')}
            className="px-8 py-3.5 rounded-full border border-amber-600/30 dark:border-amber-500/30 bg-amber-500/10 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 dark:hover:text-black transition-all text-xs font-bold tracking-widest uppercase cursor-pointer"
          >
            العودة إلى سجل الشخصيات
          </button>
        </div>
      </div>
    );
  }

  const roleTitle = person.craftTitle || (person as any).craftOrSkill || (person as any).titleOrRole || 'شيخ صنعة وتراث';

  const getPersonPhoto = (p: any) => {
    if (!p) return 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1200';
    const candidates = [
      p.avatarUrl,
      p.photoUrl,
      p.imageUrl,
      p.image,
      p.photo,
      p.coverImage
    ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0);

    const custom = candidates.find((u) => !u.includes('images.unsplash.com') && !u.includes('placeholder'));
    return custom || candidates[0] || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1200';
  };

  const avatarImage = getPersonPhoto(person);
  const bioText = person.bio || (person as any).biography || '';

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#FFF9EE] dark:bg-[#1B1009] text-stone-800 dark:text-[#FFF9EE] selection:bg-amber-600 selection:text-white font-cairo antialiased relative overflow-x-hidden transition-colors duration-500"
    >
      {/* 1. Cinematic Noise & Film Vignette */}
      <div
        className="pointer-events-none fixed inset-0 z-50 opacity-[0.035] dark:opacity-[0.045] mix-blend-multiply dark:mix-blend-screen"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`
        }}
      />
      <div className="pointer-events-none fixed inset-0 z-40 shadow-[inset_0_0_80px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_0_130px_rgba(0,0,0,0.9)]" />

      {/* 2. Cinema Letterbox Strips */}
      <div className="fixed top-0 inset-x-0 h-2 sm:h-3 bg-stone-950 z-50 border-b border-white/5" />
      <div className="fixed bottom-0 inset-x-0 h-2 sm:h-3 bg-stone-950 z-50 border-t border-white/5" />

      <PageNavigationBar
        backLabel="سجل ناس الصعيد"
        onBack={() => setActivePage('people')}
        title="حكاية شخصية"
      >
        <span className="flex items-center gap-2 text-[10px] font-black tracking-[0.3em] text-stone-500 dark:text-white/40">
          <span className="h-2 w-2 shrink-0 rounded-full bg-red-600 animate-pulse" aria-hidden="true" />
          <span className="hidden sm:inline">DOCUMENTARY 24FPS</span>
        </span>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setIsEditingPerson(true)}
            className="group flex items-center gap-2 rounded-full border border-amber-600/30 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-600 hover:text-white dark:border-amber-400/30 dark:text-amber-300 dark:hover:bg-amber-400 dark:hover:text-black"
          >
            <Pencil size={14} />
            <span>تعديل البيانات</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleShare}
          className="group flex items-center gap-2.5 rounded-full border border-stone-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.03] px-5 py-2.5 text-xs font-medium backdrop-blur-md hover:border-amber-500/40 hover:bg-amber-500/10 text-stone-700 dark:text-white/80 hover:text-amber-700 dark:hover:text-amber-300 transition-all cursor-pointer shadow-sm"
        >
          <span className="hidden sm:inline">نشر القصة</span>
          <Share2 size={14} className="transition-transform group-hover:scale-110" />
        </button>
      </PageNavigationBar>



      {/* =====================================================
          CINEMATIC HERO (Widescreen Spotlight - Always Dramatic)
      ===================================================== */}
      <section className="relative flex min-h-[85svh] items-end justify-center overflow-hidden bg-[#1B1009] pb-28 pt-16 text-white sm:min-h-[90vh] sm:pb-20">

        {/* Background Image & Dramatic Light */}
        <div className="absolute inset-0 z-0">
          <img
            src={avatarImage}
            alt={person.name}
            className="h-full w-full object-cover object-center filter contrast-125 brightness-[0.7] saturate-[0.85] scale-100 transition-transform duration-[4000ms] hover:scale-105"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-[#1B1009] via-[#1B1009]/75 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1B1009] via-transparent to-[#1B1009]/80" />
          <div className="absolute -top-40 right-0 h-[650px] w-[650px] rounded-full bg-amber-600/20 blur-[160px] pointer-events-none" />
        </div>

        {/* Viewfinder Frame Guides */}
        <div className="pointer-events-none absolute inset-4 rounded-2xl border border-white/10 sm:inset-8 sm:rounded-[2rem] lg:inset-14 lg:rounded-[2.5rem]">
          <span className="absolute top-4 left-4 text-[9px] font-black text-white/30 tracking-widest">CAM 01 • ARCHIVE REEL</span>
          <span className="absolute bottom-4 right-4 text-[9px] font-black text-white/30 tracking-widest">+24.00 EXP</span>
        </div>

        {/* Hero Details */}
        <div className="relative z-10 mx-auto w-full max-w-[1400px] px-4 sm:px-8 lg:px-16">
          <div className="max-w-4xl space-y-5 sm:space-y-6">

            <div className="flex flex-wrap items-center gap-2 text-xs sm:gap-3">
              {person.governorateName && (
                <button
                  type="button"
                  onClick={() => navigateToGovernorate(person.governorateId || 'qena')}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 backdrop-blur-md transition-all hover:bg-amber-500 hover:text-black sm:px-4"
                >
                  <MapPin size={12} />
                  <span>{person.governorateName}</span>
                </button>
              )}

              {roleTitle && (
                <span className="rounded-full border border-white/15 bg-black/40 px-4 py-1.5 text-white/80 font-medium backdrop-blur-md">
                  {roleTitle}
                </span>
              )}

              {person.originVillage && (
                <span className="text-white/50 text-xs flex items-center gap-1 font-black">
                  • {person.originVillage}
                </span>
              )}
            </div>

            <h1 className="break-words text-[clamp(2rem,8vw,3.2rem)] font-main font-black leading-tight tracking-tight text-white drop-shadow-[0_15px_35px_rgba(0,0,0,0.95)] sm:text-5xl lg:text-6xl">
              {person.name}
            </h1>

            {bioText && (
              <p className="max-w-2xl break-words text-base font-light leading-relaxed text-white/80 sm:text-lg">
                {bioText}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-white/15 pt-4 sm:gap-x-8">
              {person.yearsOfExperience && (
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-amber-400">سنوات العطاء</div>
                  <div className="text-2xl font-bold text-white sm:text-3xl">+{person.yearsOfExperience} عام</div>
                </div>
              )}
              {person.sourceName && (
                <div className="min-w-0 max-w-full border-r border-white/15 pr-4 sm:pr-8">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/60">المصدر التوثيقي</div>
                  <div className="break-words text-sm font-medium text-white/90 sm:text-base">{person.sourceName}</div>
                </div>
              )}
            </div>

          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-60">
          <span className="text-[8px] font-black tracking-[0.4em] text-white/70 uppercase">انزل إلى السيرة</span>
          <div className="h-6 w-px bg-gradient-to-b from-amber-400 to-transparent animate-bounce" />
        </div>
      </section>

      {/* =====================================================
          CHAPTER 01: BIOGRAPHY MONOLOGUE
      ===================================================== */}
      <section className="relative border-y border-stone-200 bg-[#F5F1EB] py-16 transition-colors duration-500 dark:border-white/[0.06] dark:bg-[#09090D] sm:py-24 lg:py-28">
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 lg:px-12">
          <div className="grid items-start gap-8 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-12">

            <div className="space-y-2">
              <div className="text-[10px] font-black tracking-[0.4em] text-amber-700 dark:text-amber-500 uppercase">CHAPTER 01</div>
              <h2 className="text-lg font-main font-bold text-stone-900 dark:text-white/90">سيرة المكان والإنسان</h2>
            </div>

            <div className="relative">
              <span className="absolute -top-12 -right-8 text-8xl font-main text-amber-600/15 dark:text-amber-500/10 select-none">“</span>
              <p className="break-words text-lg font-normal leading-loose text-stone-800 dark:text-white/90 sm:text-2xl lg:text-3xl">
                {bioText}
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* =====================================================
          CHAPTER 02: FILM REEL TIMELINE
      ===================================================== */}
      {person.keyMilestones && person.keyMilestones.length > 0 && (
        <section className="relative py-16 sm:py-24 lg:py-32">
          <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 lg:px-12">

            <div className="mb-10 flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 dark:border-white/[0.08] sm:mb-14 sm:flex-row sm:items-end sm:pb-8 lg:mb-20">
              <div>
                <div className="text-[10px] font-black tracking-[0.4em] text-amber-700 dark:text-amber-500 uppercase mb-2">CHAPTER 02</div>
                <h2 className="text-3xl sm:text-5xl font-main font-black text-stone-900 dark:text-white">محطات المسيرة</h2>
              </div>
              <div className="text-[10px] font-black tracking-widest text-stone-500 dark:text-white/55 sm:text-xs">
                TIMELINE ARCHIVE / {person.keyMilestones.length} ENTRIES
              </div>
            </div>

            <div className="relative">
              <div className="absolute right-4 md:right-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-amber-600/40 dark:from-amber-500/50 via-stone-300 dark:via-white/10 to-transparent md:-translate-x-1/2" />

              <div className="space-y-10 sm:space-y-16">
                {person.keyMilestones.map((milestone, idx) => {
                  const isEven = idx % 2 === 0;
                  return (
                    <div
                      key={idx}
                      className={`relative flex flex-col md:flex-row gap-8 items-start ${isEven ? 'md:flex-row-reverse' : ''
                        }`}
                    >
                      {/* Central Node */}
                      <div className="absolute right-4 md:right-1/2 w-3 h-3 rounded-full bg-amber-600 dark:bg-amber-500 shadow-[0_0_15px_rgba(217,119,6,0.6)] dark:shadow-[0_0_15px_rgba(245,158,11,0.8)] -translate-x-1/2 mt-6 hidden md:block" />

                      <div className="w-full min-w-0 pr-8 sm:pr-10 md:w-1/2 md:pr-0 md:px-10">
                        <div className="group relative min-w-0 rounded-2xl border border-stone-200 bg-white/80 p-5 shadow-md backdrop-blur-xl transition-all duration-500 hover:-translate-y-1 hover:border-amber-500/40 hover:bg-white dark:border-white/10 dark:bg-white/[0.02] dark:shadow-none dark:hover:bg-white/[0.04] sm:rounded-3xl sm:p-8">

                          {milestone.year && (
                            <div className="font-black text-xs font-black text-amber-700 dark:text-amber-400 mb-3 tracking-widest">
                              {milestone.year}
                            </div>
                          )}

                          <h3 className="break-words text-lg font-bold text-stone-900 transition-colors group-hover:text-amber-700 dark:text-white dark:group-hover:text-amber-200 sm:text-xl">
                            {milestone.title}
                          </h3>

                          <p className="mt-3 text-sm text-stone-600 dark:text-white/60 leading-relaxed font-light">
                            {milestone.description}
                          </p>

                          <div className="absolute top-4 left-4 text-[9px] font-black text-stone-300 dark:text-white/10 group-hover:text-stone-400 dark:group-hover:text-white/30 transition-colors">
                            #{String(idx + 1).padStart(2, '0')}
                          </div>
                        </div>
                      </div>

                      <div className="hidden md:block w-1/2" />
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        </section>
      )}

      {/* =====================================================
          CHAPTER 03: WORKS & LEGACY (Negative Film Style)
      ===================================================== */}
      {person.famousWorksOrActs && person.famousWorksOrActs.length > 0 && (
        <section className="relative border-t border-stone-200 bg-[#F5F1EB] py-16 transition-colors duration-500 dark:border-white/[0.06] dark:bg-[#09090D] sm:py-24 lg:py-28">
          <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 lg:px-12">

            <div className="mb-10 sm:mb-16">
              <div className="text-[10px] font-black tracking-[0.4em] text-amber-700 dark:text-amber-500 uppercase mb-2">CHAPTER 03</div>
              <h2 className="text-3xl sm:text-5xl font-main font-black text-stone-900 dark:text-white">إرث الصنعة والأثر</h2>
            </div>

            <div className="grid min-w-0 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {person.famousWorksOrActs.map((work, idx) => (
                <div
                  key={idx}
                  className="group relative flex min-w-0 flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-all duration-500 hover:border-amber-500/40 hover:shadow-xl dark:border-white/10 dark:bg-[#0c0c11] dark:shadow-none sm:p-8"
                >
                  <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-4 mb-6">
                    <span className="font-black text-xs text-amber-700 dark:text-amber-400/90 font-bold">FRAME {String(idx + 1).padStart(2, '0')}</span>
                    <Film size={14} className="text-stone-400 dark:text-white/20 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors" />
                  </div>

                  <p className="text-base text-stone-800 dark:text-white/80 font-medium leading-relaxed mb-6">
                    {work}
                  </p>

                  <div className="text-[10px] font-black text-stone-400 dark:text-white/30 tracking-wider">
                    DOCUMENTED LEGACY
                  </div>
                </div>
              ))}
            </div>

          </div>
        </section>
      )}

      <PersonVideoArchive person={person} />

      {/* =====================================================
          CHAPTER 04: ANECDOTE & IMPACT
      ===================================================== */}
      {(person.famousAnecdote || person.localImpact) && (
        <section className="relative overflow-hidden py-16 sm:py-24 lg:py-32">
          <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 lg:px-12">

            <div className="mb-10 sm:mb-16">
              <div className="text-[10px] font-black tracking-[0.4em] text-amber-700 dark:text-amber-500 uppercase mb-2">CHAPTER 04</div>
              <h2 className="text-3xl sm:text-5xl font-main font-black text-stone-900 dark:text-white">رواية حية لا تموت</h2>
            </div>

            <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-2 lg:gap-8">
              {person.famousAnecdote && (
                <div className="relative min-w-0 rounded-2xl border border-amber-600/20 bg-gradient-to-br from-amber-50/70 to-amber-100/30 p-6 shadow-md backdrop-blur-xl dark:border-amber-500/20 dark:from-amber-950/20 dark:to-black/60 dark:shadow-none sm:rounded-3xl sm:p-10">
                  <Scroll size={24} className="mb-5 text-amber-700 dark:text-amber-400 sm:mb-6" />
                  <div className="text-[10px] font-black tracking-widest text-amber-800 dark:text-amber-400/60 uppercase mb-3">حكاية يتوارثها أهل البلد</div>
                  <h3 className="text-2xl font-cairo font-bold text-stone-900 dark:text-white mb-4">موقف من الذاكرة</h3>
                  <p className="break-words text-base font-light leading-loose text-stone-700 dark:text-white/70">
                    {person.famousAnecdote}
                  </p>
                </div>
              )}

              {person.localImpact && (
                <div className="relative min-w-0 rounded-2xl border border-stone-200 bg-white p-6 shadow-md backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.02] dark:shadow-none sm:rounded-3xl sm:p-10">
                  <Sparkles size={24} className="mb-5 text-amber-700 dark:text-amber-400 sm:mb-6" />
                  <div className="text-[10px] font-black tracking-widest text-stone-400 dark:text-white/40 uppercase mb-3">البصمة الحقيقية</div>
                  <h3 className="text-2xl font-cairo font-bold text-stone-900 dark:text-white mb-4">الأثر الباقي</h3>
                  <p className="break-words text-base font-light leading-loose text-stone-700 dark:text-white/70">
                    {person.localImpact}
                  </p>
                </div>
              )}
            </div>

          </div>
        </section>
      )}

      {/* =====================================================
          CINEMATIC QUOTE (Golden Spotlight)
      ===================================================== */}
      {person.quote && (
        <section className="relative overflow-hidden border-y border-stone-800 bg-stone-900 py-20 text-center text-white dark:border-white/[0.08] dark:bg-black sm:py-28 lg:py-36">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-600/15 via-transparent to-transparent pointer-events-none" />

          <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6">
            <span className="mb-4 block text-5xl font-main leading-none text-amber-400/50 sm:mb-6 sm:text-6xl">“</span>
            <blockquote className="break-words text-[clamp(1.7rem,5vw,3rem)] font-medium leading-relaxed text-amber-100 sm:text-5xl">
              {person.quote}
            </blockquote>
            <div className="h-0.5 w-12 bg-amber-500 mx-auto my-8" />
            <div className="font-cairo text-base text-white/60 tracking-wider">{person.name}</div>
          </div>
        </section>
      )}

      {/* =====================================================
          CREDITS & RETURN (End Screen)
      ===================================================== */}
      <footer className="relative border-t border-stone-200 bg-[#EFEBE3] py-16 text-center transition-colors duration-500 dark:border-white/5 dark:bg-[#050507] sm:py-24">
        <div className="mx-auto max-w-xl space-y-5 px-4 sm:space-y-6 sm:px-6">
          <div className="text-[10px] font-black tracking-[0.5em] text-amber-700 dark:text-amber-500 uppercase">END OF ARCHIVE</div>
          <h2 className="break-words text-2xl font-main font-black text-stone-900 dark:text-white sm:text-3xl">لكل صنعة شيخ، ولكل قرية حكاية</h2>
          <p className="text-sm text-stone-600 dark:text-white/50 leading-relaxed">
            وثائق تراث الصعيد تظل حيّة بمشاركتكم وتدوين أسماء هؤلاء المبدعين.
          </p>
          <button
            onClick={() => setActivePage('people')}
            className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-stone-900 px-5 py-3 text-sm font-bold tracking-wider text-white shadow-lg transition-all hover:bg-amber-700 dark:bg-amber-500 dark:text-black dark:shadow-[0_0_40px_rgba(245,158,11,0.2)] dark:hover:bg-amber-400 sm:px-8"
          >
            <span>استكشاف باقي روايات الصعيد</span>
            <ArrowLeft size={14} />
          </button>
        </div>
      </footer>

      {isAdmin && isEditingPerson && (
        <PersonEditorModal
          key={person.id}
          person={person}
          isSaving={isSavingPerson}
          onClose={() => setIsEditingPerson(false)}
          onSave={savePersonChanges}
        />
      )}

    </div>
  );
};

export default PersonDetailPage;