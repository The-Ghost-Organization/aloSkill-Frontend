"use client";

import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  FileText,
  Loader,
  Lock,
  Pause,
  Play,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "../../../../lib/api/client";
import { getFileIdFromUrl } from "../../../../lib/course/utils";
import { useSessionContext } from "../../../contexts/SessionContext";
import type { CourseDetailsPrivate, PrivateLesson } from "../../courses/allCourses.types";
import AttachFileTab from "./AttachFileTab";
import LessonAssessments from "@/components/assessments/LessonAssessments";
import BunnyVideoPlayer from "./BunnyVideoPlayer";
import YouTubeVideoPlayer from "./YouTubeVideoPlayer";
import CommentsTab from "./CommentsTab";
import CourseCertificateBar from "./CourseCertificateBar";
import DescriptionTab from "./DescriptionTab";
import LectureNotesTab from "./LectureNotesTab";
import { useRightClickProtection } from "./Userightclickprotection.ts";
import VideoProtectionWrapper from "./Videoprotectionwrapper.tsx";

export default function CoursePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("description");
  const [expandedSections, setExpandedSections] = useState<number[]>([1]);
  const [isLoading, setIsLoading] = useState(true);
  const [course, setCourse] = useState<CourseDetailsPrivate | undefined>(undefined);
  const [activeContent, setActiveContent] = useState<PrivateLesson | null>(null);
  const [videoData, setVideoData] = useState<{
    provider: "BUNNY" | "YOUTUBE";
    libraryId?: string;
    token?: string;
    expiresAt?: number;
    videoId: string;
  } | null>(null);
  const { id } = useParams();
  const { user } = useSessionContext();
  const userId: string | undefined = user?.id;
  const [navigationError, setNavigationError] = useState("");
  const curriculum = useMemo(() => [...(course?.modules ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap(module => [...module.lessons].sort((a, b) => a.position - b.position)
      .map(lesson => ({ modulePosition: module.position, lesson }))), [course?.modules]);
  const currentIndex = curriculum.findIndex(item => item.lesson.id === activeContent?.id);
  const previousLecture = currentIndex > 0 ? curriculum[currentIndex - 1] : undefined;
  const nextLecture = currentIndex >= 0 ? curriculum[currentIndex + 1] : undefined;
  const canContinue = Boolean(curriculum[currentIndex]?.lesson.lessonProgress[0]?.completed);

  const handleSuspiciousActivity = useCallback(
    async (action: string) => {
      // Fire-and-forget — don't await so it doesn't block the user
      apiClient
        .post("/course/security-event", {
          userId: user?.id,
          courseId: id,
          lessonId: activeContent?.id,
          action,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
        })
        .catch(() => {}); // silently swallow — never break the player for this
    },
    [user?.id, id, activeContent?.id]
  );

  const handleSetActiveContents = useCallback(
    (moduleId = 1, lessonId = 1) => {
      const targetLesson = course?.modules
        .find(m => m.position === moduleId)
        ?.lessons.find(l => l.position === lessonId);

      if (!targetLesson) {
        setActiveContent(null);
        return;
      }

      const allLessons = curriculum.map(item => item.lesson);

      const targetIndex = allLessons?.findIndex(l => l.id === targetLesson.id);
      const previousLesson =
        targetIndex !== undefined && targetIndex > 0 ? allLessons?.[targetIndex - 1] : undefined;

      const isPrevCompleted = previousLesson?.lessonProgress[0]?.completed;

      if (targetIndex === 0 || isPrevCompleted) {
        setNavigationError("");
        setActiveContent(targetLesson);
        setExpandedSections(previous => previous.includes(moduleId) ? previous : [...previous, moduleId]);
      } else {
        setNavigationError("Finish the previous lesson before opening this lecture.");
      }
    },
    [course?.modules, curriculum]
  );

  useEffect(() => {
    setIsLoading(true);
    setActiveContent(null);
    setVideoData(null);
    setCourse(undefined);
    if (!id || !userId) return;
    let stale = false;
    const fetchCourses = async () => {
      try {
        const response = await apiClient.get<CourseDetailsPrivate>(
          `/course/private/viewCourse/${id}/${userId}`
        );
        if (!stale) setCourse(response.data);
      } catch (error) {
        console.error("Failed to fetch Course", error);
      } finally {
        if (!stale) setIsLoading(false);
      }
    };
    fetchCourses();
    return () => { stale = true; };
    // Session refreshes on tab focus; only a different course or user should reload the player.
  }, [id, userId]);

  const handleUpdateProgress = useCallback(
    async (updateData: {
      lessonId: string;
      lastPosition: number;
      progressValue: number;
      isFinished: boolean;
    }) => {
      if (typeof updateData.lessonId !== "string" || !updateData.lessonId) {
        console.error("Invalid lessonId provided");
        return;
      }
      const updateModule = course?.modules.find(m =>
        m.lessons.find(l => l.id === updateData.lessonId)
      );
      if (!updateModule) {
        console.warn(`Module not found for lessonId: ${updateData.lessonId}`);
        return;
      }
      const updatingLesson = updateModule.lessons.find(l => l.id === updateData.lessonId);
      if (!updatingLesson) {
        console.warn(`Lesson not found for lessonId: ${updateData.lessonId}`);
        return;
      }
      if (updatingLesson.lessonProgress[0]?.completed) return;

      const updateLesson = await apiClient.patch(`/course/update-lesson/${user?.id}`, {
        courseId: id,
        lessonId: updateData?.lessonId,
        progressValue: updateData?.progressValue,
        isFinished: updateData?.isFinished,
        lastPosition: updateData?.lastPosition,
      });

      if (updateLesson.success) {
        setCourse(prev => {
          if (!prev) return prev;

          return {
            ...prev,
            modules: prev.modules.map(mod => ({
              ...mod,
              lessons: mod.lessons.map(less => {
                if (less.id === updateLesson?.data) {
                  return {
                    ...less,
                    lessonProgress: [
                      {
                        ...(less.lessonProgress[0] || {
                          progressValue: 0,
                          lastPosition: 0,
                          lastViewedAt: null,
                          completedAt: null,
                          completed: false,
                        }),
                        completed: updateData?.isFinished ?? false,
                        completedAt: updateData?.isFinished ? new Date().toISOString() : null,
                        progressValue: updateData?.progressValue ?? 0,
                        lastPosition: updateData?.lastPosition ?? 0,
                      },
                    ],
                  };
                }
                return less;
              }),
            })),
          };
        });
      }
    },
    [id, user, course?.modules]
  );

  const [playbackError, setPlaybackError] = useState("");
  const [playbackAttempt, setPlaybackAttempt] = useState(0);
  useEffect(() => {
    let stale = false;
    setVideoData(null); setPlaybackError("");
    if (!activeContent?.id || activeContent.type !== "VIDEO") return;
    void apiClient.post<NonNullable<typeof videoData>>("/course/video/playback", { lessonId: activeContent.id }).then(response => {
      if (stale) return;
      if (response.success && response.data) setVideoData(response.data);
      else setPlaybackError(response.message ?? "This lesson is unavailable.");
    }).catch(() => { if (!stale) setPlaybackError("The lesson could not load. Check your connection and try again."); });
    return () => { stale = true; };
  }, [activeContent?.id, activeContent?.type, playbackAttempt]);

  useEffect(() => {
    if (activeContent) return;
    const first = curriculum[0];
    if (first) handleSetActiveContents(first.modulePosition, first.lesson.position);
  }, [handleSetActiveContents, activeContent, curriculum]);

  const toggleSection = (sectionId: number) => {
    setExpandedSections(prev =>
      prev.includes(sectionId) ? prev.filter(id => id !== sectionId) : [...prev, sectionId]
    );
  };
  useRightClickProtection({
    disabled: process.env.NODE_ENV === "development", // remove this line in prod if you want it always on
    onAttempt: e => {
      // Optional: log to backend for abuse monitoring
      // apiClient.post("/course/security-event", {
      //   userId: user?.id,
      //   courseId: id,
      //   action: "right-click",
      //   timestamp: new Date().toISOString(),
      // }).catch(() => {});
    },
  });
  const progressCount = () => {
    if (course) {
      const allLessons = course.modules.flatMap(m => m.lessons);
      const total = allLessons.length;
      const completed = allLessons.filter(l => l.lessonProgress[0]?.completed).length;
      const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
      return percentage;
    }
    return 0;
  };

  const refreshAssessmentProgress = useCallback(async () => {
    const response = await apiClient.get<CourseDetailsPrivate>(`/course/private/viewCourse/${id}/${user?.id}`);
    if (response.success && response.data) setCourse(response.data);
  }, [id, user?.id]);
  const hasAssessments = Boolean(activeContent?.quiz || activeContent?.assignment);
  useEffect(() => { setActiveTab('description'); }, [activeContent?.id]);
  const tabs = [
    { id: "description", label: "Description", component: DescriptionTab },
    { id: "lectures", label: "Notes", component: LectureNotesTab },
    { id: "attach", label: "Attach File", component: AttachFileTab },
    { id: "comments", label: "Q&A", component: CommentsTab },
  ];

  const ActiveTabComponent = tabs.find(tab => tab.id === activeTab)?.component;

  if (isLoading) {
    return (
      <div className='min-h-screen flex gap-3 items-center justify-center'>
        <Loader className='w-8 h-8 text-muted animate-spin' />
        <p className='text-muted'>Loading course details...</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className='min-h-screen flex gap-3 items-center justify-center'>
        <p className='text-muted'>
          You are not Enrolled in this course or No course available with this request
        </p>
      </div>
    );
  }

  return (
    <div
      className='min-h-screen bg-slate-50 py-6'
      onContextMenu={e => e.preventDefault()}
      style={{ userSelect: "none" }}
    >
      {/* <DevToolsBlocker
        // disabled={process.env.NODE_ENV === "development"}
        onDetected={() =>
          apiClient
            .post("/course/security-event", {
              userId: user?.id,
              courseId: id,
              action: "devtools-opened",
            })
            .catch(() => {})
        }
      /> */}
      {/* Header */}
      <header className='bg-transparent shadow-md'>
        <div className='max-w-[90%]  mx-auto px-3 sm:px-4 lg:px-6 py-2.5'>
          <div className='flex flex-wrap items-center justify-between gap-4'>
            <div className='flex items-center space-x-4'>
              <button
                className='cursor-pointer'
                onClick={() => router.back()}
              >
                <ChevronLeft className='w-5 h-5 text-navy' />
              </button>
              <div>
                <h1 className='text-base sm:text-lg mb-2 font-semibold text-navy'>
                  {course?.title || "Loading Course Title..."}
                </h1>
                <div className='flex items-center space-x-4 mt-1 text-sm text-muted'>
                  <span className='flex items-center space-x-1'>
                    <FileText className='w-4 h-4' />
                    <span>{course?.modules.length} Modules</span>
                  </span>
                  <span className='flex items-center space-x-1'>
                    <Play className='w-4 h-4' />
                    <span>{course?.content.totalLessons} Lectures</span>
                  </span>
                  <span className='flex items-center space-x-1'>
                    <Clock className='w-4 h-4' />
                    <span>{course?.content.totalDuration}</span>
                  </span>
                </div>
              </div>
            </div>
            <div className='flex items-center space-x-3'>
              <button className='px-3 py-1.5 text-orange font-medium hover:bg-orange-100 rounded transition-colors duration-750'>
                Write A Review
              </button>
              <button type='button' disabled={!previousLecture}
                onClick={() => previousLecture && handleSetActiveContents(previousLecture.modulePosition, previousLecture.lesson.position)}
                className='rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-40'>Previous</button>
              <button type='button' disabled={!nextLecture || !canContinue}
                title={!nextLecture ? 'You reached the last lecture' : !canContinue ? 'Finish this lesson before continuing' : nextLecture.lesson.title}
                onClick={() => nextLecture && handleSetActiveContents(nextLecture.modulePosition, nextLecture.lesson.position)}
                className='px-3 py-1.5 bg-orange text-white font-medium rounded hover:bg-orange-500 transition-colors duration-500 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'>
                Next Lecture
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className='max-w-[90%] mx-auto px-3 sm:px-4 lg:px-6 py-6'>
        {navigationError && <p role='alert' className='mb-4 rounded bg-orange-50 p-3 text-sm text-orange-800'>{navigationError}</p>}
        <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
          {/* Main Content */}
          <div className='lg:col-span-2'>
            {/* Video/Image Player */}
            <div className='bg-white overflow-hidden'>
              {activeContent?.type === 'QUIZ' ? <div className='p-4 sm:p-6'><LessonAssessments key={activeContent.id} lessonId={activeContent.id} onPassed={refreshAssessmentProgress} /></div> : activeContent?.type === 'ARTICLE' ? <article className='p-5 sm:p-8' style={{userSelect:'text'}}><p className='mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-700'>Reading lesson</p><h2 className='text-2xl font-bold'>{activeContent.title}</h2><p className='mt-5 whitespace-pre-wrap text-base leading-8 text-gray-700'>{activeContent.description || activeContent.notes || 'Read the lesson materials below.'}</p><button type='button' className='mt-6 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50' disabled={canContinue} onClick={() => void handleUpdateProgress({lessonId:activeContent.id,lastPosition:0,progressValue:100,isFinished:true})}>{canContinue?'Lesson completed':'Mark reading complete'}</button></article> : <div className={videoData?.provider === 'YOUTUBE' ? 'bg-black' : 'aspect-video bg-black'}>
                {videoData?.provider === "YOUTUBE" ? (
                  <YouTubeVideoPlayer key={activeContent?.id} videoId={videoData.videoId}
                    lessonId={activeContent?.id as string} lastPosition={activeContent?.lessonProgress[0]?.lastPosition ?? 0}
                    handleUpdateProgress={handleUpdateProgress} />
                ) : playbackError ? <div role='alert' className='bg-white p-4 text-red-700'><p>{playbackError}</p><button type='button' className='mt-3 rounded border px-3 py-2 text-sm' onClick={() => setPlaybackAttempt(value => value + 1)}>Retry lesson</button></div> : (
                <VideoProtectionWrapper
                  watermarkText={user?.email ?? user?.id} // ties the watermark to the enrolled user
                  onSuspiciousActivity={handleSuspiciousActivity}
                  disableDevToolsDetection={false} // set true in dev to avoid annoyance
                >
                  {videoData ? (
                    <BunnyVideoPlayer
                      key={activeContent?.id}
                      videoUrl={`https://iframe.mediadelivery.net/embed/${videoData.libraryId}/${videoData.videoId}?token=${videoData.token}&expires=${videoData.expiresAt}&autoplay=false&api=true&enableStats=true`}
                      lessonId={activeContent?.id as string}
                      lastPosition={activeContent?.lessonProgress[0]?.lastPosition as number}
                      handleUpdateProgress={handleUpdateProgress}
                      watermarkText={user?.email}
                      // disableProtection={process.env.NODE_ENV === "development"}
                    />
                  ) : (
                    <div className='h-full min-h-[200px] flex gap-3 items-center justify-center text-white'>
                      <Loader className='w-8 h-8 text-gray-500 animate-spin' />
                      <p className='text-gray-500'>Loading Lesson Video.</p>
                    </div>
                  )}
                </VideoProtectionWrapper>
                )}
              </div>}
            </div>
            {/* <div className='space-y-2'>
              <div className='flex justify-between text-sm'>
                <span>Progress: {progress.toFixed(1)}%</span>
                {isCompleted && (
                  <span className='text-green-600 font-medium'>✔ Lesson Completed</span>
                )}
              </div>

              <div className='h-2 w-full rounded bg-gray-200'>
                <div
                  className='h-full rounded bg-blue-600 transition-all'
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div> */}
            {typeof id === "string" && (
              <CourseCertificateBar
                courseId={id}
                completedLessons={course.modules.reduce(
                  (sum, mod) => sum + mod.lessons.filter(lesson => lesson.lessonProgress[0]?.completed).length,
                  0,
                )}
              />
            )}
            {/* Lecture Title */}
            <div className='bg-transparent border-b border-gray-300 mt-4 pb-4'>
              <h2 className='text-lg font-bold text-navy'>{activeContent?.title}</h2>
              <span className='text-sm text-muted'>
                Last updated:{" "}
                {new Date(course.updatedAt).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>

            {/* Tabs */}
            <div className='bg-transparent overflow-hidden'>
              <div className='border-b border-gray-300'>
                <div className='flex gap-2 overflow-x-auto sm:gap-5'>
                  {hasAssessments && activeContent?.type !== 'QUIZ' && <button type='button' onClick={() => setActiveTab('assessments')} className={`shrink-0 border-b-2 p-4 text-sm font-semibold ${activeTab==='assessments'?'border-emerald-700 text-emerald-800':'border-transparent text-gray-600'}`}>Assessments</button>}
                  {tabs.map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`p-4 font-medium text-sm relative ${
                        activeTab === tab.id
                          ? "text-orange-dark"
                          : "text-muted hover:text-navy"
                      }`}
                    >
                      <span className='flex items-center space-x-2'>
                        <span>{tab.label}</span>
                        {tab.id === "attach" && (
                          <span className='px-2 py-0.5 bg-orange-500 text-white text-xs rounded-full'>
                            {activeContent?.files?.length}
                          </span>
                        )}
                      </span>
                      {activeTab === tab.id && (
                        <div className='absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500' />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className='py-6'>
                {activeTab !== 'assessments' && ActiveTabComponent && <ActiveTabComponent content={activeContent} />}
                {hasAssessments && activeContent && activeContent.type !== 'QUIZ' && <div hidden={activeTab !== 'assessments'}><LessonAssessments key={activeContent.id} lessonId={activeContent.id} onPassed={refreshAssessmentProgress} /></div>}
              </div>
            </div>
          </div>

          {/* Sidebar - Course Contents */}
          <div className='lg:col-span-1'>
            <div className='bg-white rounded py-6 pb-0 sticky top-22'>
              <div className='pb-6 mb-3 border-b border-gray-200'>
                <div className='px-4 flex items-center justify-between mb-3'>
                  <h3 className='text-base font-semibold text-navy'>Course Contents</h3>
                  <span className='text-sm font-semibold text-orange'>
                    {progressCount()}% Completed
                  </span>
                </div>
                <div className='px-4'>
                  <div className='w-full h-1 bg-gray-200 rounded-full'>
                    <div
                      className={`h-full bg-orange rounded-full`}
                      style={{ width: `${progressCount()}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className='max-h-[calc(100vh-250px)] overflow-y-auto'>
                {course?.modules.map(section => (
                  <div
                    key={section.position}
                    className='border border-gray-200 overflow-hidden'
                  >
                    <button
                      onClick={() => toggleSection(section.position)}
                      className='w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors'
                    >
                      <div className='flex items-center space-x-3'>
                        {expandedSections.includes(section.position) ? (
                          <ChevronUp className='w-5 h-5 text-orange-dark' />
                        ) : (
                          <ChevronDown className='w-5 h-5 text-muted' />
                        )}
                        <div className='text-left'>
                          <h4 className='font-semibold text-navy text-sm'>{section.title}</h4>
                          <div className='flex items-center space-x-3 mt-1 text-xs text-muted'>
                            <span className='flex items-center space-x-1'>
                              <Play className='w-3 h-3' />
                              <span>{section.lessons.length} lectures</span>
                            </span>
                            <span className='flex items-center space-x-1'>
                              <Clock className='w-3 h-3' />
                              <span>{section.moduleDuration}</span>
                            </span>
                            <span className='flex items-center space-x-1'>
                              <CheckCircle2 className='w-3 h-3 text-green-500' />
                              {(() => {
                                const completedCount =
                                  section?.lessons.reduce(
                                    (acc, lesson) =>
                                      lesson.lessonProgress[0]?.completed ? acc + 1 : acc,
                                    0
                                  ) || 0;

                                const totalLessons = section?.lessons.length || 0;
                                const percentage =
                                  totalLessons > 0
                                    ? Math.floor((completedCount / totalLessons) * 100)
                                    : 0;

                                return (
                                  <span>
                                    {percentage}% finished ({completedCount}/{totalLessons})
                                  </span>
                                );
                              })()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    {expandedSections.includes(section.position) && section.lessons.length > 0 && (
                      <div className='border-t border-gray-200'>
                        {section.lessons.map(lesson => (
                          <div
                            key={lesson.position}
                            onClick={() =>
                              handleSetActiveContents(section.position, lesson.position)
                            }
                            className={`flex items-center justify-between p-3 hover:bg-gray-50 transition-colors cursor-pointer ${
                              activeContent?.id === lesson.id ? "bg-orange-50" : ""
                            }`}
                          >
                            <div className='flex items-center space-x-3'>
                              {lesson.lessonProgress[0]?.completed ? (
                                <CheckCircle2 className='w-4 h-4 text-orange-dark' />
                              ) : (
                                <Lock className='w-4 h-4 text-muted' />
                              )}
                              <span className='text-sm text-navy'>{lesson.title}</span>
                            </div>
                            <div className='flex items-center space-x-2'>
                              <span className='text-xs text-muted'>{lesson.duration}</span>
                              {activeContent?.id === lesson.id ? (
                                <Pause className='w-4 h-4 text-navy' />
                              ) : (
                                <Play className='w-4 h-4 text-muted' />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
