import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Collapse,
  Divider,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Spin,
  Switch,
  Tabs,
  Tag,
  TimePicker,
  Tooltip,
  Typography,
  Upload,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  LockOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  TeamOutlined,
  UploadOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/context/SessionContext";
import {
  useAdminRemoveEnrollment,
  useCourseCurriculum,
  useCourseEnrollments,
  useCreateTrainingCategory,
  useMyCourseEnrollments,
  useSelfEnrollCourse,
  useTrainingCategories,
} from "@/hooks/training/useTraining";
import {
  addQuizQuestion,
  createLesson,
  createModule,
  deleteCourse,
  deleteLesson,
  deleteModule,
  deleteQuizQuestion,
  fetchCourseById,
  fetchCoursePlayerData,
  updateCourse,
  updateLesson,
  updateModule,
  uploadLessonFile,
  upsertAccessPolicy,
} from "@/service/training.service";
import { TrainingLesson, TrainingModule } from "@/types/training";
import CourseEnrollModal from "@/components/Training/CourseEnrollModal";

const { Title, Text } = Typography;

const DAYS_OPTIONS = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
];

const QUILL_MODULES = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link", "blockquote", "code-block"],
    ["clean"],
  ],
};

const CourseDetailPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile } = useSession();

  const roleName = (profile?.role?.name || "").toLowerCase().trim();
  const isAdmin = ["superuser", "superadmin", "administrator", "admin"].includes(roleName);
  const isTeacher = isAdmin || ["manager", "projectmanager"].includes(roleName);

  const [activeTab, setActiveTab] = useState<string>("curriculum");

  const [moduleForm] = Form.useForm();
  const [lessonForm] = Form.useForm();
  const [policyForm] = Form.useForm();
  const [quizForm] = Form.useForm();
  const [settingsForm] = Form.useForm();

  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<TrainingModule | null>(null);

  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<TrainingLesson | null>(null);
  const [lessonRichText, setLessonRichText] = useState<string>("");
  const [pendingLessonFile, setPendingLessonFile] = useState<File | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

  const [quizLesson, setQuizLesson] = useState<TrainingLesson | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingLessonId, setUploadingLessonId] = useState<string | null>(null);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const { data: course, isLoading: courseLoading } = useQuery({
    queryKey: ["training-course-detail", courseId],
    queryFn: () => fetchCourseById(courseId!),
    enabled: Boolean(courseId),
  });

  const { data: authorCurriculum } = useCourseCurriculum(
    isTeacher && courseId ? courseId : null
  );
  const { data: enrollments = [] } = useCourseEnrollments(
    isTeacher && courseId ? courseId : null
  );
  const { data: categories = [] } = useTrainingCategories();
  const { mutateAsync: createCategory, isPending: creatingCategory } =
    useCreateTrainingCategory();
  const { mutateAsync: removeEnrollment } = useAdminRemoveEnrollment();
  const { data: myEnrollments = [] } = useMyCourseEnrollments();
  const { mutate: selfEnroll, isPending: selfEnrolling } = useSelfEnrollCourse();

  const myEnrollment = myEnrollments.find(
    (e: any) => (e.courseId || e.course?.id) === courseId
  );

  const { data: playerPreview } = useQuery({
    queryKey: ["training-player", courseId],
    queryFn: () => fetchCoursePlayerData(courseId!),
    enabled: Boolean(courseId && (myEnrollment || isTeacher)),
  });

  const lessonContentType = Form.useWatch("contentType", lessonForm);
  const policyMode = Form.useWatch("mode", policyForm);

  useEffect(() => {
    const p = authorCurriculum?.accessPolicy || course?.accessPolicy;
    if (!p && !course) return;
    const existingRules =
      Array.isArray(p?.rules) && p.rules.length > 0
        ? p.rules.map((r) => ({
            id: r.id,
            mode: r.mode,
            allowedDays: r.allowedDays || [0, 1, 2, 3, 4, 5, 6],
            timeRange: [
              dayjs(r.startTime || "09:00", "HH:mm"),
              dayjs(r.endTime || "18:00", "HH:mm"),
            ],
            label: r.label || "",
          }))
        : p && p.mode !== "always"
        ? [
            {
              id: "default-1",
              mode: p.mode as "allow_window" | "ban_window",
              allowedDays: p.allowedDays || [0, 1, 2, 3, 4, 5, 6],
              timeRange: [
                dayjs(p.startTime || "09:00", "HH:mm"),
                dayjs(p.endTime || "18:00", "HH:mm"),
              ],
              label: "",
            },
          ]
        : [];

    policyForm.setFieldsValue({
      mode: p?.mode === "always" || !p ? "always" : "custom_rules",
      rules: existingRules,
      validFromDate: p?.validFromDate || undefined,
      validUntilDate: p?.validUntilDate || undefined,
      policyNote: p?.policyNote || undefined,
    });
  }, [authorCurriculum, course, policyForm]);

  useEffect(() => {
    if (!course) return;
    settingsForm.setFieldsValue({
      code: course.code,
      title: course.title,
      category: course.category,
      level: course.level,
      durationMinutes: course.durationMinutes,
      passingScore: course.passingScore ?? 70,
      cpdHours: course.cpdHours ?? 0,
      status: course.status,
      allowSelfEnrollment: Boolean(course.allowSelfEnrollment),
      strictSystemOnly: course.strictSystemOnly !== false,
      sequentialLock: Boolean(course.sequentialLock),
      description: course.description || "",
    });
  }, [course, settingsForm]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["training-course-detail", courseId] });
    queryClient.invalidateQueries({ queryKey: ["training-curriculum", courseId] });
    queryClient.invalidateQueries({ queryKey: ["training-player", courseId] });
    queryClient.invalidateQueries({ queryKey: ["training-courses"] });
    queryClient.invalidateQueries({ queryKey: ["course-enrollments", courseId] });
  };

  // Module handlers
  const openAddModuleModal = () => {
    setEditingModule(null);
    moduleForm.resetFields();
    setModuleModalOpen(true);
  };

  const openEditModuleModal = (mod: TrainingModule) => {
    setEditingModule(mod);
    moduleForm.setFieldsValue({
      title: mod.title,
      description: mod.description || "",
      sortOrder: mod.sortOrder,
    });
    setModuleModalOpen(true);
  };

  const handleSaveModule = async (values: any) => {
    if (!courseId) return;
    try {
      if (editingModule) {
        await updateModule(editingModule.id, values);
        message.success("Module updated");
      } else {
        await createModule(courseId, values);
        message.success("Module added");
      }
      setModuleModalOpen(false);
      moduleForm.resetFields();
      refreshAll();
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to save module");
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    try {
      await deleteModule(moduleId);
      refreshAll();
      message.success("Module deleted");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to delete module");
    }
  };

  // Lesson handlers
  const openAddLessonModal = (moduleId: string) => {
    setEditingLesson(null);
    setTargetModuleId(moduleId);
    setLessonRichText("");
    setPendingLessonFile(null);
    lessonForm.resetFields();
    lessonForm.setFieldsValue({
      contentType: "rich_text",
      durationMinutes: 15,
      isRequired: true,
      externalUrl: "",
    });
    setLessonModalOpen(true);
  };

  const openEditLessonModal = (lesson: TrainingLesson) => {
    setEditingLesson(lesson);
    setTargetModuleId(lesson.moduleId);
    setLessonRichText(lesson.richTextContent || "");
    setPendingLessonFile(null);
    lessonForm.setFieldsValue({
      title: lesson.title,
      contentType: lesson.contentType,
      durationMinutes: lesson.durationMinutes,
      sortOrder: lesson.sortOrder,
      isRequired: lesson.isRequired,
      description: lesson.description || "",
      externalUrl: lesson.externalUrl || "",
    });
    setLessonModalOpen(true);
  };

  const handleSaveLesson = async (values: any) => {
    const isFileOrLinkType =
      values.contentType === "video" ||
      values.contentType === "pdf" ||
      values.contentType === "document";
    const payload = {
      ...values,
      richTextContent:
        values.contentType !== "quiz" ? lessonRichText : undefined,
      externalUrl: isFileOrLinkType
        ? values.externalUrl?.trim() || null
        : null,
    };
    setSavingLesson(true);
    try {
      let savedLessonId = editingLesson?.id;
      if (editingLesson) {
        await updateLesson(editingLesson.id, payload);
      } else if (targetModuleId) {
        const created = await createLesson(targetModuleId, payload);
        savedLessonId = created?.id;
      }

      if (pendingLessonFile && savedLessonId && isFileOrLinkType) {
        await uploadLessonFile(savedLessonId, pendingLessonFile);
        message.success(
          editingLesson
            ? "Lesson updated and file uploaded"
            : "Lesson added and file uploaded"
        );
      } else {
        message.success(editingLesson ? "Lesson updated" : "Lesson added");
      }

      setLessonModalOpen(false);
      lessonForm.resetFields();
      setLessonRichText("");
      setPendingLessonFile(null);
      refreshAll();
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to save lesson");
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    try {
      await deleteLesson(lessonId);
      refreshAll();
      message.success("Lesson deleted");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to delete lesson");
    }
  };

  const handleFileUpload = async (lessonId: string, file: File) => {
    setUploadingLessonId(lessonId);
    try {
      await uploadLessonFile(lessonId, file);
      refreshAll();
      message.success("Content uploaded to private LMS storage");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Upload failed");
    } finally {
      setUploadingLessonId(null);
    }
  };

  // Timing Policy handler
  const handleSavePolicy = async (values: any) => {
    if (!courseId) return;
    setSavingPolicy(true);
    try {
      const rulesPayload =
        values.mode === "always"
          ? []
          : (values.rules || []).map((r: any, idx: number) => ({
              id: r.id || `rule-${Date.now()}-${idx}`,
              mode: r.mode || "allow_window",
              allowedDays: r.allowedDays || [0, 1, 2, 3, 4, 5, 6],
              startTime: r.timeRange?.[0]?.format("HH:mm") || "09:00",
              endTime: r.timeRange?.[1]?.format("HH:mm") || "18:00",
              label: r.label || undefined,
            }));

      await upsertAccessPolicy(courseId, {
        mode: values.mode === "always" ? "always" : "custom_rules",
        rules: rulesPayload,
        allowedDays: rulesPayload[0]?.allowedDays || [0, 1, 2, 3, 4, 5, 6],
        startTime: rulesPayload[0]?.startTime,
        endTime: rulesPayload[0]?.endTime,
        timezone: "Asia/Kathmandu",
        validFromDate: values.validFromDate || null,
        validUntilDate: values.validUntilDate || null,
        policyNote: values.policyNote || null,
      });
      refreshAll();
      message.success("Timing policy saved");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to save timing policy");
    } finally {
      setSavingPolicy(false);
    }
  };

  // Course Settings handler
  const handleSaveSettings = async (values: any) => {
    if (!courseId) return;
    setSavingSettings(true);
    try {
      await updateCourse(courseId, values);
      refreshAll();
      message.success("Course settings updated");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to update course");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!courseId) return;
    try {
      await deleteCourse(courseId);
      message.success("Course deleted");
      queryClient.invalidateQueries({ queryKey: ["training-courses"] });
      navigate("/training");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to delete course");
    }
  };

  const handleAddCategoryInline = async (e: React.MouseEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    try {
      const created = await createCategory({ name: trimmed });
      setNewCategoryName("");
      settingsForm.setFieldValue("category", created.name);
      message.success(`Category "${created.name}" added`);
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to add category");
    }
  };

  const handleAddQuizQuestion = async (values: any) => {
    if (!quizLesson) return;
    const options = [
      { id: "a", text: values.optionA, isCorrect: values.correct === "a" },
      { id: "b", text: values.optionB, isCorrect: values.correct === "b" },
      ...(values.optionC
        ? [{ id: "c", text: values.optionC, isCorrect: values.correct === "c" }]
        : []),
      ...(values.optionD
        ? [{ id: "d", text: values.optionD, isCorrect: values.correct === "d" }]
        : []),
    ];
    try {
      await addQuizQuestion(quizLesson.id, {
        questionText: values.questionText,
        questionType: "single",
        options,
        points: values.points || 1,
      });
      quizForm.resetFields();
      refreshAll();
      message.success("Question added");
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to add question");
    }
  };

  const getContentIcon = (type: string) => {
    switch (type) {
      case "video":
        return <VideoCameraOutlined className="text-blue-600" />;
      case "pdf":
      case "document":
        return <FilePdfOutlined className="text-red-500" />;
      case "quiz":
        return <QuestionCircleOutlined className="text-purple-600" />;
      default:
        return <FileTextOutlined className="text-emerald-600" />;
    }
  };

  if (courseLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-20">
        <Spin size="large" />
        <span className="text-xs text-slate-500">Loading course details...</span>
      </div>
    );
  }

  if (!course) {
    return (
      <Card>
        <Empty description="Course not found" />
        <div className="text-center mt-3">
          <Button onClick={() => navigate("/training")}>Back to Training</Button>
        </div>
      </Card>
    );
  }

  const modules =
    (isTeacher ? authorCurriculum?.modules : playerPreview?.modules) ||
    course.modules ||
    [];

  const totalCourseMinutes = modules.reduce(
    (sum: number, m: any) =>
      sum +
      (m.lessons || []).reduce(
        (lSum: number, l: any) => lSum + Number(l.durationMinutes || 0),
        0
      ),
    0
  );

  return (
    <div className="w-full space-y-2">
      {/* Course Header */}
      <Card styles={{ body: { padding: "10px 14px" } }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Tooltip title="Back to Training">
              <Button
                type="text"
                icon={<ArrowLeftOutlined />}
                aria-label="Back"
                onClick={() => navigate("/training")}
                className="shrink-0"
              />
            </Tooltip>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <Title level={4} style={{ margin: 0 }}>
                  {course.title}
                </Title>
                <Tag color="cyan" className="m-0 font-semibold">
                  {course.code}
                </Tag>
                <Tag color="blue" className="m-0 capitalize">
                  {course.level}
                </Tag>
                {course.strictSystemOnly && (
                  <Tag icon={<LockOutlined />} className="m-0">
                    System-Only
                  </Tag>
                )}
                {course.accessPolicy && course.accessPolicy.mode !== "always" && (
                  <Tag
                    color="geekblue"
                    icon={<ClockCircleOutlined />}
                    className="m-0 cursor-pointer"
                    onClick={() => isTeacher && setActiveTab("timing")}
                  >
                    {course.accessPolicy.rules && course.accessPolicy.rules.length > 0
                      ? `Timed (${course.accessPolicy.rules.length} ${
                          course.accessPolicy.rules.length === 1 ? "rule" : "rules"
                        })`
                      : course.accessPolicy.mode === "allow_window"
                      ? `Allowed ${course.accessPolicy.startTime}–${course.accessPolicy.endTime}`
                      : `Restricted ${course.accessPolicy.startTime}–${course.accessPolicy.endTime}`}
                  </Tag>
                )}
              </div>
              <Text type="secondary" className="text-xs block">
                {course.category}
                {course.instructor?.name ? ` • Instructor: ${course.instructor.name}` : ""}
                {` • ${totalCourseMinutes} mins`}
              </Text>
              {course.description && (
                <div className="text-sm text-slate-600">{course.description}</div>
              )}
            </div>
          </div>

          <Space wrap>
            {(myEnrollment || isTeacher) && (
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                onClick={() => navigate(`/training/learn/${course.id}`)}
              >
                {myEnrollment
                  ? myEnrollment.status === "completed"
                    ? "Review Course"
                    : `Continue (${Math.round(Number(myEnrollment.progressPercent || 0))}%)`
                  : "Preview Course"}
              </Button>
            )}
            {!myEnrollment && !isAdmin && course.allowSelfEnrollment && (
              <Button
                type="primary"
                loading={selfEnrolling}
                onClick={() => selfEnroll(course.id)}
              >
                Enroll Now
              </Button>
            )}
            {isAdmin && (
              <Button icon={<TeamOutlined />} onClick={() => setEnrollOpen(true)}>
                Enroll Students
              </Button>
            )}
          </Space>
        </div>
      </Card>

      {/* Body */}
      <Card styles={{ body: { padding: "14px 18px" } }}>
        {isTeacher ? (
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: "curriculum",
                label: `Modules & Content (${modules.length})`,
                children: (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Text type="secondary" className="text-xs">
                        Organize your course into modules and lessons (videos, PDFs, rich-text with links, or quizzes).
                      </Text>
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={openAddModuleModal}
                      >
                        Add Module
                      </Button>
                    </div>

                    {modules.length === 0 ? (
                      <Empty description="No modules yet. Click 'Add Module' to get started." />
                    ) : (
                      <Collapse
                        defaultActiveKey={modules.map((m) => m.id)}
                        items={modules.map((mod) => ({
                          key: mod.id,
                          label: (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{mod.title}</span>
                              <Tag className="m-0">{mod.lessons?.length || 0} lessons</Tag>
                              <Tag color="blue" className="m-0">
                                {(mod.lessons || []).reduce(
                                  (s: number, l: any) => s + Number(l.durationMinutes || 0),
                                  0
                                )}{" "}
                                mins
                              </Tag>
                            </div>
                          ),
                          extra: (
                            <Space onClick={(e) => e.stopPropagation()}>
                              <Button
                                size="small"
                                type="primary"
                                ghost
                                icon={<PlusOutlined />}
                                onClick={() => openAddLessonModal(mod.id)}
                              >
                                Add Lesson
                              </Button>
                              <Tooltip title="Edit Module">
                                <Button
                                  size="small"
                                  icon={<EditOutlined />}
                                  onClick={() => openEditModuleModal(mod)}
                                />
                              </Tooltip>
                              <Popconfirm
                                title="Delete module and all its lessons?"
                                onConfirm={() => handleDeleteModule(mod.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />} />
                              </Popconfirm>
                            </Space>
                          ),
                          children: (
                            <div className="space-y-2">
                              {(mod.lessons || []).length === 0 ? (
                                <Text type="secondary" className="text-xs">
                                  No lessons in this module yet.
                                </Text>
                              ) : (
                                (mod.lessons || []).map((lesson: any) => (
                                  <div
                                    key={lesson.id}
                                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      {getContentIcon(lesson.contentType)}
                                      <div>
                                        <div className="font-medium text-sm text-slate-900">
                                          {lesson.title}
                                        </div>
                                        <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                                          <span>{lesson.contentType.toUpperCase()}</span>
                                          <span>• {lesson.durationMinutes} min</span>
                                          {lesson.originalFileName && (
                                            <Tag color="green" className="m-0 text-[11px]">
                                              File: {lesson.originalFileName}
                                            </Tag>
                                          )}
                                          {lesson.externalUrl && (
                                            <Tag color="blue" className="m-0 text-[11px]">
                                              Link attached
                                            </Tag>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <Space size="small">
                                      <Tooltip title="Preview Lesson Material">
                                        <Button
                                          size="small"
                                          icon={<PlayCircleOutlined />}
                                          onClick={() =>
                                            navigate(
                                              `/training/learn/${course.id}?lessonId=${lesson.id}`
                                            )
                                          }
                                        >
                                          Preview
                                        </Button>
                                      </Tooltip>
                                      {(lesson.contentType === "video" ||
                                        lesson.contentType === "pdf" ||
                                        lesson.contentType === "document") && (
                                        <Upload
                                          showUploadList={false}
                                          beforeUpload={(file) => {
                                            handleFileUpload(lesson.id, file);
                                            return false;
                                          }}
                                        >
                                          <Button
                                            size="small"
                                            icon={<UploadOutlined />}
                                            loading={uploadingLessonId === lesson.id}
                                          >
                                            {lesson.hasFile ? "Replace File" : "Upload File"}
                                          </Button>
                                        </Upload>
                                      )}
                                      {lesson.contentType === "quiz" && (
                                        <Button
                                          size="small"
                                          icon={<QuestionCircleOutlined />}
                                          onClick={() => setQuizLesson(lesson)}
                                        >
                                          Questions ({lesson.quizQuestions?.length || 0})
                                        </Button>
                                      )}
                                      <Tooltip title="Edit Lesson">
                                        <Button
                                          size="small"
                                          icon={<EditOutlined />}
                                          onClick={() => openEditLessonModal(lesson)}
                                        />
                                      </Tooltip>
                                      <Popconfirm
                                        title="Delete this lesson?"
                                        onConfirm={() => handleDeleteLesson(lesson.id)}
                                      >
                                        <Button size="small" danger icon={<DeleteOutlined />} />
                                      </Popconfirm>
                                    </Space>
                                  </div>
                                ))
                              )}
                            </div>
                          ),
                        }))}
                      />
                    )}
                  </div>
                ),
              },
              {
                key: "timing",
                label: (
                  <span>
                    <ClockCircleOutlined className="mr-1" />
                    Timing Policy
                  </span>
                ),
                children: (
                  <Form
                    form={policyForm}
                    layout="vertical"
                    onFinish={handleSavePolicy}
                    className="max-w-3xl"
                  >
                    <Form.Item name="mode" label="Access Schedule Mode">
                      <Select
                        options={[
                          { label: "Always Accessible (24/7)", value: "always" },
                          {
                            label: "Custom Schedule Rules (Multiple Day/Time Rules)",
                            value: "custom_rules",
                          },
                        ]}
                      />
                    </Form.Item>

                    {policyMode && policyMode !== "always" && (
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center justify-between">
                          <Text strong className="text-sm">
                            Schedule Rules (Asia/Kathmandu)
                          </Text>
                        </div>
                        <Form.List name="rules">
                          {(fields, { add, remove }) => (
                            <div className="space-y-3">
                              {fields.map(({ key, name, ...restField }, idx) => (
                                <Card
                                  key={key}
                                  size="small"
                                  title={`Rule ${idx + 1}`}
                                  extra={
                                    <Button
                                      size="small"
                                      danger
                                      icon={<DeleteOutlined />}
                                      onClick={() => remove(name)}
                                    >
                                      Remove
                                    </Button>
                                  }
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <Form.Item
                                      {...restField}
                                      name={[name, "mode"]}
                                      label="Rule Type"
                                      rules={[{ required: true }]}
                                    >
                                      <Select
                                        options={[
                                          { label: "Allow Only During Window", value: "allow_window" },
                                          { label: "Ban / Block During Window", value: "ban_window" },
                                        ]}
                                      />
                                    </Form.Item>
                                    <Form.Item
                                      {...restField}
                                      name={[name, "timeRange"]}
                                      label="Time Window"
                                      rules={[{ required: true, message: "Select start & end time" }]}
                                    >
                                      <TimePicker.RangePicker format="HH:mm" className="w-full" />
                                    </Form.Item>
                                  </div>
                                  <Form.Item
                                    {...restField}
                                    name={[name, "allowedDays"]}
                                    label="Applicable Days"
                                    className="mb-0"
                                  >
                                    <Checkbox.Group options={DAYS_OPTIONS} />
                                  </Form.Item>
                                </Card>
                              ))}
                              <Button
                                type="dashed"
                                icon={<PlusOutlined />}
                                onClick={() =>
                                  add({
                                    mode: "allow_window",
                                    allowedDays: [0, 1, 2, 3, 4, 5, 6],
                                    timeRange: [dayjs("09:00", "HH:mm"), dayjs("18:00", "HH:mm")],
                                  })
                                }
                                block
                              >
                                Add Timing Rule
                              </Button>
                            </div>
                          )}
                        </Form.List>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Form.Item name="validFromDate" label="Valid From Date (Optional)">
                        <Input type="date" />
                      </Form.Item>
                      <Form.Item name="validUntilDate" label="Valid Until Date (Optional)">
                        <Input type="date" />
                      </Form.Item>
                    </div>
                    <Form.Item name="policyNote" label="Policy Note (Optional)">
                      <Input.TextArea rows={2} />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" loading={savingPolicy}>
                      Save Timing Policy
                    </Button>
                  </Form>
                ),
              },
              {
                key: "students",
                label: (
                  <span>
                    <TeamOutlined className="mr-1" />
                    Enrolled Students ({enrollments.length})
                  </span>
                ),
                children: (
                  <div className="space-y-3">
                    {isAdmin && (
                      <div className="flex justify-end">
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => setEnrollOpen(true)}
                        >
                          Enroll Students
                        </Button>
                      </div>
                    )}
                    {enrollments.length === 0 ? (
                      <Empty description="No students enrolled yet." />
                    ) : (
                      <div className="space-y-2">
                        {enrollments.map((enr: any) => (
                          <div
                            key={enr.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3 border border-slate-200 rounded bg-white"
                          >
                            <div className="flex items-center gap-2.5">
                              <Avatar size="small" className="bg-blue-600">
                                {enr.user?.name?.[0]?.toUpperCase() || "U"}
                              </Avatar>
                              <div>
                                <div className="font-medium text-slate-900">
                                  {enr.user?.name || "Unknown"}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {enr.user?.email}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 min-w-[220px]">
                              <Progress
                                percent={Math.round(Number(enr.progressPercent || 0))}
                                size="small"
                                className="w-36 m-0"
                              />
                              <Tag color={enr.status === "completed" ? "green" : "blue"}>
                                {enr.status}
                              </Tag>
                              {isAdmin && (
                                <Popconfirm
                                  title="Unenroll this student?"
                                  onConfirm={async () => {
                                    await removeEnrollment(enr.id);
                                    refreshAll();
                                  }}
                                >
                                  <Button size="small" danger icon={<DeleteOutlined />} />
                                </Popconfirm>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: "settings",
                label: (
                  <span>
                    <SettingOutlined className="mr-1" />
                    Course Settings
                  </span>
                ),
                children: (
                  <Form
                    form={settingsForm}
                    layout="vertical"
                    onFinish={handleSaveSettings}
                    className="max-w-3xl"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Form.Item
                        name="code"
                        label="Course Code"
                        rules={[{ required: true }]}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name="title"
                        label="Course Title"
                        rules={[{ required: true }]}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name="category"
                        label="Category"
                        rules={[{ required: true }]}
                      >
                        <Select
                          showSearch
                          optionFilterProp="label"
                          options={categories.map((c) => ({
                            label: c.name,
                            value: c.name,
                          }))}
                          dropdownRender={(menu) => (
                            <>
                              {menu}
                              <Divider style={{ margin: "8px 0" }} />
                              <Space style={{ padding: "0 8px 4px", width: "100%" }}>
                                <Input
                                  placeholder="New category"
                                  value={newCategoryName}
                                  onChange={(e) => setNewCategoryName(e.target.value)}
                                  onKeyDown={(e) => e.stopPropagation()}
                                />
                                <Button
                                  type="text"
                                  icon={<PlusOutlined />}
                                  loading={creatingCategory}
                                  onClick={handleAddCategoryInline}
                                >
                                  Add
                                </Button>
                              </Space>
                            </>
                          )}
                        />
                      </Form.Item>
                      <Form.Item name="level" label="Skill Level">
                        <Select
                          options={[
                            { value: "beginner", label: "Beginner" },
                            { value: "intermediate", label: "Intermediate" },
                            { value: "advanced", label: "Advanced" },
                          ]}
                        />
                      </Form.Item>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Form.Item label="Total Duration (Auto)">
                        <Input
                          readOnly
                          value={`${totalCourseMinutes} mins (from ${modules.length} module(s))`}
                        />
                      </Form.Item>
                      <Form.Item name="passingScore" label="Quiz Pass Score (%)">
                        <InputNumber min={0} max={100} className="w-full" />
                      </Form.Item>
                      <Form.Item name="status" label="Status">
                        <Select
                          options={[
                            { label: "Active", value: "active" },
                            { label: "Draft", value: "draft" },
                            { label: "Archived", value: "archived" },
                          ]}
                        />
                      </Form.Item>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Form.Item
                        name="allowSelfEnrollment"
                        label="Open Self-Enrollment"
                        valuePropName="checked"
                      >
                        <Switch checkedChildren="Open" unCheckedChildren="Admin Only" />
                      </Form.Item>
                      <Form.Item
                        name="strictSystemOnly"
                        label="System-Only Viewing"
                        valuePropName="checked"
                      >
                        <Switch checkedChildren="Strict" unCheckedChildren="Off" />
                      </Form.Item>
                      <Form.Item
                        name="sequentialLock"
                        label="Sequential Lesson Lock"
                        valuePropName="checked"
                      >
                        <Switch checkedChildren="Locked" unCheckedChildren="Free" />
                      </Form.Item>
                    </div>

                    <Form.Item name="description" label="Description">
                      <Input.TextArea rows={3} />
                    </Form.Item>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <Button type="primary" htmlType="submit" loading={savingSettings}>
                        Save Course Settings
                      </Button>

                      {isAdmin && (
                        <Popconfirm
                          title="Delete this course permanently?"
                          description="All modules, lessons, and enrollments will be removed."
                          onConfirm={handleDeleteCourse}
                          okText="Delete Course"
                          okButtonProps={{ danger: true }}
                        >
                          <Button danger icon={<DeleteOutlined />}>
                            Delete Course
                          </Button>
                        </Popconfirm>
                      )}
                    </div>
                  </Form>
                ),
              },
            ]}
          />
        ) : (
          /* Student Curriculum Navigation View */
          <div className="space-y-3">
            <Title level={5} style={{ margin: 0 }}>
              Course Modules & Lessons
            </Title>
            {modules.length === 0 ? (
              <Empty description="No lessons published for this course yet." />
            ) : (
              <Collapse
                defaultActiveKey={modules.map((m: any) => m.id)}
                items={modules.map((mod: any, idx: number) => ({
                  key: mod.id,
                  label: (
                    <span className="font-semibold">
                      {idx + 1}. {mod.title}{" "}
                      <Tag className="ml-2">{mod.lessons?.length || 0} lessons</Tag>
                      <Tag color="blue" className="ml-1">
                        {(mod.lessons || []).reduce(
                          (s: number, l: any) => s + Number(l.durationMinutes || 0),
                          0
                        )}{" "}
                        mins
                      </Tag>
                    </span>
                  ),
                  children: (
                    <div className="space-y-2">
                      {(mod.lessons || []).map((lesson: any) => {
                        const isDone = lesson.progress?.status === "completed";
                        const isLocked = Boolean(lesson.isLocked) || !myEnrollment;
                        return (
                          <div
                            key={lesson.id}
                            onClick={() => {
                              if (!isLocked) {
                                navigate(`/training/learn/${course.id}?lessonId=${lesson.id}`);
                              }
                            }}
                            className={`flex items-center justify-between gap-2 p-2.5 border rounded ${
                              isLocked
                                ? "bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed"
                                : "bg-white border-slate-200 hover:bg-blue-50 hover:border-blue-300 cursor-pointer"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isLocked ? (
                                <LockOutlined />
                              ) : (
                                getContentIcon(lesson.contentType)
                              )}
                              <div>
                                <div className="font-medium text-sm">{lesson.title}</div>
                                <div className="text-xs text-slate-500">
                                  {lesson.contentType.toUpperCase()} • {lesson.durationMinutes} min
                                </div>
                              </div>
                            </div>
                            {isDone ? (
                              <Tag color="green" icon={<CheckCircleOutlined />}>
                                Completed
                              </Tag>
                            ) : !isLocked ? (
                              <Button size="small" type="link" icon={<PlayCircleOutlined />}>
                                Open
                              </Button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ),
                }))}
              />
            )}
          </div>
        )}
      </Card>

      {/* Add / Edit Module Modal */}
      <Modal
        title={editingModule ? "Edit Module" : "Add Module"}
        open={moduleModalOpen}
        onCancel={() => {
          setModuleModalOpen(false);
          moduleForm.resetFields();
        }}
        onOk={() => moduleForm.submit()}
        width={520}
        destroyOnClose
      >
        <Form form={moduleForm} layout="vertical" onFinish={handleSaveModule} className="mt-3">
          <Form.Item
            name="title"
            label="Module Title"
            rules={[{ required: true, message: "Enter module title" }]}
          >
            <Input placeholder="e.g. Module 1: Fundamentals" />
          </Form.Item>
          <Form.Item name="description" label="Description (Optional)">
            <Input.TextArea rows={2} placeholder="Brief summary of this module" />
          </Form.Item>
          {editingModule && (
            <Form.Item name="sortOrder" label="Order">
              <InputNumber min={1} className="w-full" />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* Add / Edit Lesson Modal with Rich Text + Links + File Upload */}
      <Modal
        title={editingLesson ? "Edit Lesson" : "Add Lesson"}
        open={lessonModalOpen}
        onCancel={() => {
          setLessonModalOpen(false);
          lessonForm.resetFields();
          setLessonRichText("");
          setPendingLessonFile(null);
        }}
        onOk={() => lessonForm.submit()}
        confirmLoading={savingLesson}
        width={780}
        centered
        destroyOnClose
      >
        <Form form={lessonForm} layout="vertical" onFinish={handleSaveLesson} className="mt-3">
          <Form.Item
            name="title"
            label="Lesson Title"
            rules={[{ required: true, message: "Enter lesson title" }]}
          >
            <Input placeholder="e.g. Introduction to Risk Assessment" />
          </Form.Item>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Form.Item name="contentType" label="Content Type" rules={[{ required: true }]}>
              <Select
                options={[
                  { label: "Rich Text / Article (with Links)", value: "rich_text" },
                  { label: "Video (Upload or Link)", value: "video" },
                  { label: "PDF Document (Upload or Link)", value: "pdf" },
                  { label: "Document (Upload or Link)", value: "document" },
                  { label: "Quiz / Assessment", value: "quiz" },
                ]}
              />
            </Form.Item>
            <Form.Item name="durationMinutes" label="Duration (Minutes)">
              <InputNumber min={1} className="w-full" />
            </Form.Item>
            <Form.Item name="isRequired" label="Required for Completion" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          {(lessonContentType === "video" ||
            lessonContentType === "pdf" ||
            lessonContentType === "document") && (
            <div className="space-y-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg mb-4">
              <Form.Item
                name="externalUrl"
                label={
                  lessonContentType === "video"
                    ? "Video Link (Optional — YouTube, Vimeo, or Direct Video URL)"
                    : lessonContentType === "pdf"
                      ? "PDF Link (Optional — External PDF or Drive URL)"
                      : "Document Link (Optional — Google Docs, SharePoint, or File URL)"
                }
                className="mb-2"
              >
                <Input
                  allowClear
                  placeholder={
                    lessonContentType === "video"
                      ? "https://www.youtube.com/watch?v=... or https://.../video.mp4"
                      : lessonContentType === "pdf"
                        ? "https://example.com/document.pdf or https://drive.google.com/..."
                        : "https://docs.google.com/... or https://..."
                  }
                />
              </Form.Item>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  {editingLesson?.originalFileName
                    ? "Replace Uploaded File (Optional — you can also upload later)"
                    : "Upload File (Optional — you can upload now or later)"}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Upload
                    showUploadList={false}
                    accept={
                      lessonContentType === "video"
                        ? "video/*"
                        : lessonContentType === "pdf"
                          ? ".pdf,application/pdf"
                          : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
                    }
                    beforeUpload={(file) => {
                      setPendingLessonFile(file);
                      return false;
                    }}
                  >
                    <Button icon={<UploadOutlined />}>
                      {pendingLessonFile
                        ? "Change Selected File"
                        : editingLesson?.originalFileName
                          ? "Choose Replacement File"
                          : "Choose File to Upload"}
                    </Button>
                  </Upload>
                  {pendingLessonFile && (
                    <Tag
                      color="blue"
                      closable
                      onClose={() => setPendingLessonFile(null)}
                      className="m-0 py-0.5"
                    >
                      Selected: {pendingLessonFile.name}
                    </Tag>
                  )}
                  {!pendingLessonFile && editingLesson?.originalFileName && (
                    <Tag color="green" className="m-0 py-0.5">
                      Current file: {editingLesson.originalFileName}
                    </Tag>
                  )}
                </div>
              </div>
            </div>
          )}
          {lessonContentType !== "quiz" && (
            <Form.Item
              label={
                lessonContentType === "rich_text"
                  ? "Lesson Content (Use the Link icon in the toolbar to insert links)"
                  : "Additional Text / Notes (Optional — instructions, summary, or links)"
              }
            >
              <ReactQuill
                theme="snow"
                value={lessonRichText}
                onChange={setLessonRichText}
                modules={QUILL_MODULES}
                style={{ minHeight: lessonContentType === "rich_text" ? 200 : 130, marginBottom: 42 }}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* Quiz Questions Modal */}
      <Modal
        title={`Quiz Questions — ${quizLesson?.title || ""}`}
        open={Boolean(quizLesson)}
        onCancel={() => setQuizLesson(null)}
        footer={null}
        width={680}
        destroyOnClose
      >
        <Form form={quizForm} layout="vertical" onFinish={handleAddQuizQuestion}>
          <Form.Item
            name="questionText"
            label="Question"
            rules={[{ required: true, message: "Enter question text" }]}
          >
            <Input.TextArea rows={2} placeholder="Enter quiz question" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-2">
            <Form.Item name="optionA" label="Option A" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="optionB" label="Option B" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="optionC" label="Option C (Optional)">
              <Input />
            </Form.Item>
            <Form.Item name="optionD" label="Option D (Optional)">
              <Input />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Form.Item name="correct" label="Correct Answer" rules={[{ required: true }]}>
              <Select
                options={[
                  { label: "Option A", value: "a" },
                  { label: "Option B", value: "b" },
                  { label: "Option C", value: "c" },
                  { label: "Option D", value: "d" },
                ]}
              />
            </Form.Item>
            <Form.Item name="points" label="Points" initialValue={1}>
              <InputNumber min={1} className="w-full" />
            </Form.Item>
          </div>
          <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>
            Add Question
          </Button>
        </Form>

        <Divider />
        <div className="space-y-2 max-h-60 overflow-y-auto">
          {(
            modules
              .flatMap((m: any) => m.lessons || [])
              .find((l: any) => l.id === quizLesson?.id)?.quizQuestions || []
          ).map((q: any, idx: number) => (
            <div key={q.id} className="p-2 border rounded flex justify-between items-start gap-2">
              <div className="text-xs">
                <div className="font-semibold">
                  {idx + 1}. {q.questionText} ({q.points} pt)
                </div>
                <div className="text-slate-500">
                  {(q.options || []).map((o: any) => `${o.text}${o.isCorrect ? " ✓" : ""}`).join(" | ")}
                </div>
              </div>
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={async () => {
                  await deleteQuizQuestion(q.id);
                  refreshAll();
                }}
              />
            </div>
          ))}
        </div>
      </Modal>

      <CourseEnrollModal
        open={enrollOpen}
        course={course}
        onClose={() => setEnrollOpen(false)}
      />
    </div>
  );
};

export default CourseDetailPage;
