import React, { useState } from "react";
import {
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Progress,
  Row,
  Select,
  Spin,
  Tag,
  Tooltip,
} from "antd";
import {
  ClockCircleOutlined,
  LockOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import {
  useMyCourseEnrollments,
  useSelfEnrollCourse,
  useTrainingCategories,
  useTrainingCourses,
} from "@/hooks/training/useTraining";
import { useSession } from "@/context/SessionContext";
import { TrainingCourse } from "@/types/training";
import CreateCourseModal from "./CreateCourseModal";

interface CourseCatalogProps {
  mode?: "studio" | "student";
}

const CourseCatalog: React.FC<CourseCatalogProps> = ({ mode = "studio" }) => {
  const navigate = useNavigate();
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);

  const { profile } = useSession();
  const roleName = (profile?.role?.name || "").toLowerCase().trim();
  const isAdmin = ["superuser", "superadmin", "administrator", "admin"].includes(roleName);
  const isTeacher = isAdmin || ["manager", "projectmanager"].includes(roleName);

  const { data: courses = [], isLoading } = useTrainingCourses({
    category: categoryFilter,
    search: searchQuery,
  });
  const { data: categories = [] } = useTrainingCategories();
  const { data: myCourseEnrollments = [] } = useMyCourseEnrollments();
  const { mutate: selfEnrollCourse, isPending: isSelfEnrollingCourse } =
    useSelfEnrollCourse();

  const enrollmentByCourseId = new Map(
    myCourseEnrollments
      .filter((e: any) => e.courseId || e.course?.id)
      .map((e: any) => [e.courseId || e.course?.id, e])
  );

  const visibleCourses =
    mode === "student"
      ? courses.filter(
          (c) => enrollmentByCourseId.has(c.id) || c.allowSelfEnrollment
        )
      : courses;

  const getLevelColor = (level: string) => {
    switch (level) {
      case "beginner":
        return "green";
      case "intermediate":
        return "blue";
      case "advanced":
        return "purple";
      default:
        return "default";
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Filter & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <Input
            placeholder="Search by title, code or description..."
            prefix={<SearchOutlined className="text-slate-400" />}
            allowClear
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="sm:max-w-xs"
          />
          <Select
            value={categoryFilter}
            onChange={(v) => setCategoryFilter(v)}
            className="sm:w-52"
            options={[
              { value: "all", label: "All Categories" },
              ...categories.map((c) => ({ value: c.name, label: c.name })),
            ]}
          />
        </div>

        {mode === "studio" && isTeacher && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsCreateCourseOpen(true)}
          >
            Create Course
          </Button>
        )}
      </div>

      {/* Courses Grid */}
      {isLoading ? (
        <div className="flex flex-col items-center gap-2 py-12">
          <Spin size="large" />
          <span className="text-xs text-slate-500">Loading courses...</span>
        </div>
      ) : visibleCourses.length === 0 ? (
        <Empty
          description={
            mode === "student"
              ? "No enrolled or open courses available yet."
              : "No courses found. Create your first self-paced course!"
          }
          className="py-10"
        >
          {mode === "studio" && isTeacher && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsCreateCourseOpen(true)}
            >
              Create First Course
            </Button>
          )}
        </Empty>
      ) : (
        <Row gutter={[16, 16]}>
          {visibleCourses.map((course: TrainingCourse) => {
            const myEnrollment = enrollmentByCourseId.get(course.id);
            const moduleCount = course.modules?.length || 0;
            const enrolledUsers = (course.enrollments || [])
              .map((e) => e.user)
              .filter(Boolean) as Array<{ id: string; name: string; avatar?: string }>;

            return (
              <Col xs={24} sm={12} lg={8} key={course.id}>
                <Card
                  hoverable
                  onClick={() => navigate(`/training/courses/${course.id}`)}
                  className="h-full flex flex-col justify-between border-t-4 border-t-blue-600 rounded-lg cursor-pointer transition-shadow hover:shadow-md"
                  styles={{
                    body: {
                      display: "flex",
                      flexDirection: "column",
                      height: "100%",
                      padding: 16,
                    },
                  }}
                >
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <Tag color="cyan" className="font-semibold m-0">
                        {course.code}
                      </Tag>
                      <div className="flex items-center gap-1">
                        {course.accessPolicy && course.accessPolicy.mode !== "always" && (
                          <Tooltip title="Timed Access Policy">
                            <Tag color="geekblue" icon={<ClockCircleOutlined />} className="m-0 text-[11px]">
                              Timed
                            </Tag>
                          </Tooltip>
                        )}
                        {course.strictSystemOnly && (
                          <Tooltip title="System-Only Viewing">
                            <Tag icon={<LockOutlined />} color="default" className="m-0 text-[11px]">
                              Protected
                            </Tag>
                          </Tooltip>
                        )}
                        <Tag color={getLevelColor(course.level)} className="capitalize m-0">
                          {course.level}
                        </Tag>
                      </div>
                    </div>

                    <h3
                      className="font-semibold text-base text-slate-900 line-clamp-1 mb-0.5"
                      title={course.title}
                    >
                      {course.title}
                    </h3>

                    <div className="text-xs text-blue-600 font-medium mb-2">
                      {course.category}
                      {course.instructor?.name ? ` • ${course.instructor.name}` : ""}
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-3 min-h-[32px]">
                      {course.description || "No description provided."}
                    </p>

                    <div className="flex items-center justify-between text-xs text-slate-500 py-2 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1">
                        <ClockCircleOutlined /> {course.durationMinutes} mins
                      </span>
                      <span>
                        {moduleCount} {moduleCount === 1 ? "module" : "modules"}
                      </span>
                    </div>

                    {myEnrollment && (
                      <div className="mt-2">
                        <Progress
                          percent={Math.round(Number(myEnrollment.progressPercent || 0))}
                          size="small"
                        />
                      </div>
                    )}
                  </div>

                  {/* Clean Card Footer: Enrolled User Avatars + Preview/Action */}
                  <div
                    className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 mt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center min-h-[28px]">
                      {enrolledUsers.length > 0 ? (
                        <Avatar.Group max={{ count: 4 }} size="small">
                          {enrolledUsers.map((u) => (
                            <Tooltip key={u.id} title={u.name}>
                              <Avatar
                                size="small"
                                className="bg-blue-600 text-white text-xs"
                                src={
                                  u.avatar
                                    ? `${import.meta.env.VITE_BACKEND_URI}/document/${u.avatar}`
                                    : undefined
                                }
                              >
                                {u.name?.[0]?.toUpperCase() || "U"}
                              </Avatar>
                            </Tooltip>
                          ))}
                        </Avatar.Group>
                      ) : (
                        <span className="text-[11px] text-slate-400">No students yet</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(myEnrollment || (mode === "studio" && isTeacher)) && (
                        <Button
                          size="small"
                          type="primary"
                          icon={<PlayCircleOutlined />}
                          onClick={() => navigate(`/training/learn/${course.id}`)}
                        >
                          {myEnrollment
                            ? myEnrollment.status === "completed"
                              ? "Review"
                              : "Continue"
                            : "Preview"}
                        </Button>
                      )}
                      {!myEnrollment && !isAdmin && course.allowSelfEnrollment && (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          loading={isSelfEnrollingCourse}
                          onClick={() => selfEnrollCourse(course.id)}
                        >
                          Enroll Now
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      <CreateCourseModal
        open={isCreateCourseOpen}
        onCancel={() => setIsCreateCourseOpen(false)}
      />
    </div>
  );
};

export default CourseCatalog;
