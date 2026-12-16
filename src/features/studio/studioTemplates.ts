import type { TFunction } from "i18next";
import type { BlindScreeningMode } from "@/lib/api";

export type StudioSlashBlock = {
  id: string;
  labelKey: string;
  markdownVi: string;
  markdownEn: string;
};

export const STUDIO_SLASH_BLOCKS: StudioSlashBlock[] = [
  {
    id: "mission",
    labelKey: "hiringStudio.blocks.mission",
    markdownVi: "## Mục tiêu vai trò\n- Tham gia xây dựng sản phẩm thực tế cùng đội ngũ kỹ sư / sản phẩm.\n",
    markdownEn: "## Role Mission\n- Build and ship real deliverables alongside experienced mentors.\n",
  },
  {
    id: "responsibilities",
    labelKey: "hiringStudio.blocks.responsibilities",
    markdownVi: "## Trách nhiệm công việc\n- Triển khai tính năng theo từng giai đoạn và viết kiểm thử tự động.\n- Tham gia đánh giá chất lượng và cải thiện sản phẩm hàng tuần.\n",
    markdownEn: "## What You Will Build\n- Deliver sprint features with clean automated tests.\n- Participate in weekly reviews and iterate on user feedback.\n",
  },
  {
    id: "skills",
    labelKey: "hiringStudio.blocks.skills",
    markdownVi: "## Yêu cầu năng lực cốt lõi\n- Tư duy giải quyết vấn đề rõ ràng, có ít nhất 1 sản phẩm/dự án thực tế.\n- Đánh giá công bằng theo năng lực, không phân biệt trường học hay GPA.\n",
    markdownEn: "## Core Skills We Value\n- Clear problem-solving habits and at least one real project to discuss.\n- Fair skill-first evaluation with zero university or GPA bias.\n",
  },
  {
    id: "mentorship",
    labelKey: "hiringStudio.blocks.mentorship",
    markdownVi: "## Quyền lợi & Lộ trình hướng dẫn\n- Hướng dẫn chuyên môn 1-1 hàng tuần và hỗ trợ phụ cấp thực tập.\n- Cơ hội chuyển chính thức sau kỳ thực tập.\n",
    markdownEn: "## Mentorship & Perks\n- Weekly 1:1 mentorship and monthly internship stipend.\n- Clear full-time conversion path upon completion.\n",
  },
  {
    id: "plan306090",
    labelKey: "hiringStudio.blocks.plan306090",
    markdownVi: "## Lộ trình thực tập 30 - 60 - 90 ngày\n- 30 ngày đầu: Làm quen kiến trúc và hoàn thành đầu việc đầu tiên.\n- 60 ngày: Chủ động đảm nhận một hạng mục nhỏ cùng người hướng dẫn.\n- 90 ngày: Tổng kết kết quả và đánh giá cơ hội chính thức.\n",
    markdownEn: "## 30-60-90 Day Roadmap\n- First 30 days: Onboard to the codebase and ship your first task.\n- Day 60: Own a scoped module with mentor code reviews.\n- Day 90: Present outcomes and review full-time conversion.\n",
  },
];

export const DEFAULT_FOCUS_TAG_PRESETS = [
  "API & Architecture",
  "Database & SQL",
  "Problem Solving",
  "Code Ownership",
  "Edge-Case Reasoning",
  "UI/UX & Accessibility",
  "Data & KPI Analysis",
  "Communication Clarity",
] as const;

const FOCUS_TAG_PRESET_KEY_MAP: Record<string, string> = {
  "API & Architecture": "hiringStudio.focusTagPresets.apiArchitecture",
  "Database & SQL": "hiringStudio.focusTagPresets.databaseSql",
  "Problem Solving": "hiringStudio.focusTagPresets.problemSolving",
  "Code Ownership": "hiringStudio.focusTagPresets.codeOwnership",
  "Edge-Case Reasoning": "hiringStudio.focusTagPresets.edgeCaseReasoning",
  "UI/UX & Accessibility": "hiringStudio.focusTagPresets.uiUxAccessibility",
  "Data & KPI Analysis": "hiringStudio.focusTagPresets.dataKpiAnalysis",
  "Communication Clarity": "hiringStudio.focusTagPresets.communicationClarity",
  "System Thinking": "hiringStudio.focusTagPresets.systemThinking",
  "Code & Deliverable Quality": "hiringStudio.focusTagPresets.codeDeliverableQuality",
};

export function formatFocusTagLabel(tag: string, t: TFunction): string {
  const key = FOCUS_TAG_PRESET_KEY_MAP[tag];
  return key ? t(key) : tag;
}

export const SCREENING_MODES: BlindScreeningMode[] = [
  "BLIND_CV_WITH_VIVA",
  "BLIND_CV_ONLY",
  "MICRO_TASK",
];
