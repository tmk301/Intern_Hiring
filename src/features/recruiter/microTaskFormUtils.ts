import type { MicroTaskConfig, MicroTaskFormat, MicroTaskRequest } from "@/lib/api";

export type MicroTaskFormState = {
  slaDays: number;
  blindModeEnabled: boolean;
  title: string;
  taskFormat: MicroTaskFormat;
  codeLanguage: string;
  durationMinutes: number;
  prompt: string;
  starterCode: string;
  fallbackDefenseQuestion: string;
  evaluationRubric: string;
};

export const emptyMicroTaskFormState: MicroTaskFormState = {
  slaDays: 7,
  blindModeEnabled: false,
  title: "",
  taskFormat: "TEXT_MARKDOWN",
  codeLanguage: "javascript",
  durationMinutes: 20,
  prompt: "",
  starterCode: "",
  fallbackDefenseQuestion: "",
  evaluationRubric: "",
};

export const microTaskConfigToFormState = (
  slaDays?: number | null,
  blindModeEnabled?: boolean | null,
  microTask?: MicroTaskConfig | null,
): MicroTaskFormState => ({
  slaDays: typeof slaDays === "number" && slaDays >= 3 && slaDays <= 14 ? slaDays : 7,
  blindModeEnabled: Boolean(blindModeEnabled),
  title: microTask?.title ?? "",
  taskFormat: microTask?.taskFormat === "CODE_EDITOR" ? "CODE_EDITOR" : "TEXT_MARKDOWN",
  codeLanguage: microTask?.codeLanguage ?? "javascript",
  durationMinutes:
    typeof microTask?.durationMinutes === "number" &&
    microTask.durationMinutes >= 10 &&
    microTask.durationMinutes <= 45
      ? microTask.durationMinutes
      : 20,
  prompt: microTask?.prompt ?? "",
  starterCode: microTask?.starterCode ?? "",
  fallbackDefenseQuestion: microTask?.fallbackDefenseQuestion ?? "",
  evaluationRubric: microTask?.evaluationRubric ?? "",
});

export const buildMicroTaskRequest = (state: MicroTaskFormState): MicroTaskRequest | null => {
  if (!state.blindModeEnabled) return null;
  return {
    title: state.title.trim(),
    prompt: state.prompt.trim(),
    taskFormat: state.taskFormat,
    codeLanguage: state.taskFormat === "CODE_EDITOR" ? state.codeLanguage.trim() || "javascript" : null,
    starterCode: state.starterCode.trim() ? state.starterCode : null,
    durationMinutes: state.durationMinutes,
    fallbackDefenseQuestion: state.fallbackDefenseQuestion.trim(),
    evaluationRubric: state.evaluationRubric.trim() ? state.evaluationRubric.trim() : null,
  };
};
